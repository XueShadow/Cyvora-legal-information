const required = [
  "NEXT_PUBLIC_SITE_URL",
  "DATABASE_URL",
  "DATABASE_SSL",
  "DATABASE_WORKER_URL",
  "DATABASE_WORKER_SSL",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "FEEDBACK_FROM_EMAIL",
  "FEEDBACK_TO_EMAIL",
  "SECURITY_REPORT_TO_EMAIL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "TRUSTED_PROXY",
  "TRUSTED_PROXY_HOPS",
  "NOTIFICATION_WORKER_SCHEDULER",
];

const missing = required.filter((name) => !process.env[name]?.trim());
const failures = [];

if (missing.length) failures.push(`missing: ${missing.join(", ")}`);

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
if (siteUrl) {
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== "https:" || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      failures.push("NEXT_PUBLIC_SITE_URL must be a canonical HTTPS origin");
    }
  } catch {
    failures.push("NEXT_PUBLIC_SITE_URL is invalid");
  }
}

for (const [name, value, privileged] of [
  ["DATABASE_URL", process.env.DATABASE_URL, ["postgres", "supabase_admin", "service_role"]],
  ["DATABASE_WORKER_URL", process.env.DATABASE_WORKER_URL, ["postgres", "supabase_admin", "service_role"]],
]) {
  if (!value) continue;
  try {
    const parsed = new URL(value);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
      failures.push(`${name} must use PostgreSQL protocol`);
    } else if (!parsed.username || !parsed.password) {
      failures.push(`${name} must include a dedicated login and password`);
    } else if (privileged.includes(parsed.username)) {
      failures.push(`${name} uses a privileged database identity`);
    }
  } catch {
    failures.push(`${name} is invalid`);
  }
}

for (const name of ["DATABASE_SSL", "DATABASE_WORKER_SSL", "NOTIFICATION_WORKER_SCHEDULER"]) {
  if (process.env[name] && process.env[name] !== "true") {
    failures.push(`${name} must be true for deployment`);
  }
}

if (process.env.TRUSTED_PROXY === "true") {
  const hops = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!/^\d+$/.test(hops || "") || Number(hops) < 1 || Number(hops) > 10) {
    failures.push("TRUSTED_PROXY_HOPS must be an integer from 1 to 10");
  }
}

const port = process.env.SMTP_PORT?.trim();
if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
  failures.push("SMTP_PORT is invalid");
}

if (process.env.SMTP_SECURE !== "true" && process.env.SMTP_SECURE !== "false") {
  failures.push("SMTP_SECURE must be true or false");
}

if (failures.length) {
  console.error("Deployment preflight failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Deployment preflight passed: required variable names and safe formats are configured.");
