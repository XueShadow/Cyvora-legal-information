import { readdir, readFile } from "node:fs/promises";

const directory = "supabase/migrations";
const files = (await readdir(directory)).filter((file) => /^\d{12,}_.*\.sql$/.test(file)).sort();
if (files.length === 0) {
  console.error("No migration SQL files found.");
  process.exit(1);
}

const required = [
  "CREATE TABLE IF NOT EXISTS public.website_feedback_submissions",
  "CREATE TABLE IF NOT EXISTS public.website_security_reports",
  "CREATE TABLE IF NOT EXISTS public.website_submission_notifications",
  "cyvora_website_notification_worker",
  "cyvora_record_worker_heartbeat",
];

const combined = (await Promise.all(files.map((file) => readFile(`${directory}/${file}`, "utf8")))).join("\n");
const missing = required.filter((statement) => !combined.includes(statement));
if (missing.length) {
  for (const statement of missing) console.error(`Migration validation missing: ${statement}`);
  process.exit(1);
}
console.log(`Migration validation passed: ${files.length} migration file(s).`);
