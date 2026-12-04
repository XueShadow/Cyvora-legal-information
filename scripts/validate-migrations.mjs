import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const canonicalOrder = [
  "20261203183328_public_website_submissions.sql",
  "202612040002_website_submission_privileges.sql",
  "202612040003_notification_terminal_and_worker_role.sql",
  "202612040004_worker_role_inheritance.sql",
  "202612040005_worker_observability.sql",
  "202612040006_reconcile_database_login_roles.sql",
];

const websiteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const localDirectory = resolve(websiteRoot, "supabase", "migrations");
const rootDirectory = resolve(websiteRoot, "..", "supabase", "migrations");
const usesRootMigrations = existsSync(rootDirectory);
const directory = usesRootMigrations ? rootDirectory : localDirectory;
const files = (await readdir(directory))
  .filter((file) => /^\d{12,}_.*\.sql$/.test(file))
  .sort();

if (canonicalOrder.some((file) => !files.includes(file))) {
  console.error("Migration validation failed: one or more canonical migrations are missing.");
  process.exit(1);
}
const canonicalIndices = canonicalOrder.map((file) => files.indexOf(file));
if (canonicalIndices.some((index, position) =>
  position > 0 && index <= canonicalIndices[position - 1])) {
  console.error("Canonical website migrations are out of order in the Supabase migration history.");
  process.exit(1);
}

for (let index = 1; index < files.length; index++) {
  const previousVersion = files[index - 1].split("_", 1)[0];
  const currentVersion = files[index].split("_", 1)[0];
  if (currentVersion <= previousVersion) {
    console.error(`Migration versions are not strictly increasing: ${files[index]}.`);
    process.exit(1);
  }
}

const stages = [
  {
    file: canonicalOrder[0],
    prerequisites: [
      "CREATE TABLE IF NOT EXISTS public.website_feedback_submissions",
      "CREATE TABLE IF NOT EXISTS public.website_security_reports",
      "CREATE TABLE IF NOT EXISTS public.website_submission_notifications",
      "ENABLE ROW LEVEL SECURITY",
    ],
  },
  {
    file: canonicalOrder[1],
    prerequisites: [
      "cyvora_website_runtime",
      "SECURITY DEFINER",
      "SET search_path = pg_catalog, public",
      "GRANT EXECUTE ON FUNCTION public.cyvora_persist_feedback",
    ],
  },
  {
    file: canonicalOrder[2],
    prerequisites: [
      "cyvora_website_notification_worker",
      "cyvora_claim_notifications",
      "FOR UPDATE SKIP LOCKED",
      "terminal_failure",
    ],
  },
  {
    file: canonicalOrder[3],
    prerequisites: [
      "cyvora_website_app_login",
      "cyvora_website_worker_login",
      "ALTER ROLE cyvora_website_app_login INHERIT",
      "ALTER ROLE cyvora_website_worker_login INHERIT",
    ],
  },
  {
    file: canonicalOrder[4],
    prerequisites: [
      "website_worker_heartbeat",
      "cyvora_record_worker_heartbeat",
      "cyvora_get_worker_health",
      "REVOKE ALL ON FUNCTION public.cyvora_get_worker_health",
    ],
  },
  {
    file: canonicalOrder[5],
    prerequisites: [
      "CREATE ROLE cyvora_app_login",
      "CREATE ROLE cyvora_worker_login",
      "ALTER ROLE cyvora_website_app_login",
      "ALTER ROLE cyvora_website_worker_login",
      "REVOKE ALL ON TABLE",
      "TO cyvora_website_notification_worker",
    ],
  },
];

for (const stage of stages) {
  const sql = await readFile(`${directory}/${stage.file}`, "utf8");
  const missing = stage.prerequisites.filter((fragment) => !sql.includes(fragment));
  if (missing.length) {
    console.error(`Migration prerequisites missing in ${stage.file}:`);
    for (const fragment of missing) console.error(`- ${fragment}`);
    process.exit(1);
  }
}

if (usesRootMigrations && existsSync(localDirectory)) {
  for (const file of canonicalOrder) {
    const rootSql = await readFile(resolve(rootDirectory, file), "utf8");
    const localSql = await readFile(resolve(localDirectory, file), "utf8");
    if (rootSql !== localSql) {
      console.error(`Website migration mirror differs from the canonical Supabase migration: ${file}.`);
      process.exit(1);
    }
  }
}

console.log(
  `Migration validation passed: ${files.length} canonical Supabase migrations are ordered and website prerequisites are present.`,
);
console.log(`Validated ${relative(websiteRoot, directory) || "."}.`);
console.log("PostgreSQL execution and replay are validated separately by CI.");
