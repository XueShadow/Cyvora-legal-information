import { readSmtpConfiguration } from "./smtp-config.mjs";
import { loadLocalEnvironment } from "./load-local-environment.mjs";
import {
  APP_DATABASE_LOGIN_ROLE,
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  isPrivilegedDatabaseIdentity,
  normalizePostgresUrlForVerifiedTls,
  sameDatabaseLoginIdentity,
} from "../src/lib/database-identity.mjs";

loadLocalEnvironment();
const missing = [];
const invalid = [];

function read(name) {
  const value = process.env[name]?.trim();
  if (!value) missing.push(name);
  return value;
}

function looksLikePlaceholder(value) {
  return /YOUR_|CHANGE_ME|PLACEHOLDER|<[^>]+>/i.test(value);
}

function isAbsoluteFilePath(value) {
  return value.startsWith("/") || /^[A-Za-z]:[\\/]/.test(value);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseDatabaseUrl(name, value, expectedRole) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["postgres:", "postgresql:"].includes(url.protocol) ||
        !url.hostname || !url.username || !url.password || !url.pathname.slice(1)) {
      invalid.push(`${name} must be a PostgreSQL URL with a host, database, and dedicated credentials.`);
      return null;
    }
    let username;
    let password;
    try {
      username = decodeURIComponent(url.username);
      password = decodeURIComponent(url.password);
    } catch {
      invalid.push(`${name} contains malformed URL-encoded credentials.`);
      return url;
    }
    if (isPrivilegedDatabaseIdentity(url.username)) {
      invalid.push(`${name} must not use a privileged database identity.`);
    } else if (!isExpectedDatabaseLoginRole(url.username, expectedRole)) {
      invalid.push(`${name} must use the ${expectedRole} login role.`);
    }
    if (normalizePostgresUrlForVerifiedTls(value) === null) {
      invalid.push(`${name} must not use insecure or unsupported PostgreSQL TLS URL options.`);
    }
    if (looksLikePlaceholder(username) || looksLikePlaceholder(password)) {
      invalid.push(`${name} still contains placeholder credentials.`);
    }
    return url;
  } catch {
    invalid.push(`${name} is not a valid PostgreSQL URL.`);
    return null;
  }
}

function requireTrue(name) {
  const value = read(name);
  if (value && value !== "true") invalid.push(`${name} must be true for a production deployment.`);
}

const nodeEnv = process.env.NODE_ENV?.trim();
if (nodeEnv && nodeEnv !== "production") {
  invalid.push("NODE_ENV must be production for a production deployment.");
}

const siteUrl = read("NEXT_PUBLIC_SITE_URL");
if (siteUrl) {
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== "https:" || parsed.pathname !== "/" || parsed.search ||
        parsed.hash || parsed.username || parsed.password || parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" || looksLikePlaceholder(siteUrl)) {
      invalid.push("NEXT_PUBLIC_SITE_URL must be a real canonical HTTPS origin.");
    }
  } catch {
    invalid.push("NEXT_PUBLIC_SITE_URL must be a valid canonical HTTPS origin.");
  }
}

const appUrl = parseDatabaseUrl(
  "DATABASE_URL",
  read("DATABASE_URL"),
  APP_DATABASE_LOGIN_ROLE,
);
const workerUrl = parseDatabaseUrl(
  "DATABASE_WORKER_URL",
  read("DATABASE_WORKER_URL"),
  WORKER_DATABASE_LOGIN_ROLE,
);
requireTrue("DATABASE_SSL");
requireTrue("DATABASE_WORKER_SSL");
const databaseCaPath = read("DATABASE_SSL_CA_CERT_PATH");
if (databaseCaPath &&
    (!isAbsoluteFilePath(databaseCaPath) || looksLikePlaceholder(databaseCaPath))) {
  invalid.push("DATABASE_SSL_CA_CERT_PATH must be an absolute path to the Supabase CA certificate.");
}
if (appUrl && workerUrl &&
    sameDatabaseLoginIdentity(appUrl.username, workerUrl.username)) {
  invalid.push("DATABASE_URL and DATABASE_WORKER_URL must use separate login identities.");
}

const smtpConfiguration = readSmtpConfiguration(process.env);
missing.push(...smtpConfiguration.missing);
invalid.push(...smtpConfiguration.invalid);

for (const name of ["FEEDBACK_TO_EMAIL", "SECURITY_REPORT_TO_EMAIL"]) {
  const value = read(name);
  if (value && (!isEmail(value) || looksLikePlaceholder(value))) {
    invalid.push(`${name} must be a real email address, not a placeholder.`);
  }
}

const redisUrl = read("UPSTASH_REDIS_REST_URL");
if (redisUrl) {
  try {
    const parsed = new URL(redisUrl);
    if (parsed.protocol !== "https:" || !parsed.hostname ||
        parsed.username || parsed.password || looksLikePlaceholder(redisUrl)) {
      invalid.push("UPSTASH_REDIS_REST_URL must be a valid HTTPS REST endpoint without embedded credentials.");
    }
  } catch {
    invalid.push("UPSTASH_REDIS_REST_URL must be a valid HTTPS URL.");
  }
}
const redisToken = read("UPSTASH_REDIS_REST_TOKEN");
if (redisToken && looksLikePlaceholder(redisToken)) {
  invalid.push("UPSTASH_REDIS_REST_TOKEN still contains a placeholder.");
}

const trustedProxy = read("TRUSTED_PROXY");
if (trustedProxy && !["true", "false"].includes(trustedProxy)) {
  invalid.push("TRUSTED_PROXY must be true or false.");
}
const trustedProxyHops = process.env.TRUSTED_PROXY_HOPS?.trim();
if (trustedProxy === "true" && !trustedProxyHops) {
  missing.push("TRUSTED_PROXY_HOPS");
}
if (trustedProxyHops && (!/^\d+$/.test(trustedProxyHops) ||
    Number(trustedProxyHops) < 1 || Number(trustedProxyHops) > 10)) {
  invalid.push("TRUSTED_PROXY_HOPS must be an integer from 1 to 10, established by staging verification.");
}

const scheduler = read("NOTIFICATION_WORKER_SCHEDULER");
if (scheduler && !["true", "false"].includes(scheduler)) {
  invalid.push("NOTIFICATION_WORKER_SCHEDULER must be true or false.");
}
const heartbeatAge = process.env.NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES?.trim();
if (!heartbeatAge) missing.push("NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES");
if (heartbeatAge && (!/^\d+$/.test(heartbeatAge) ||
    Number(heartbeatAge) < 1 || Number(heartbeatAge) > 1440)) {
  invalid.push("NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES must be an integer from 1 to 1440.");
}

for (const name of [
  "NEXT_PUBLIC_SUPPORT_EMAIL",
  "NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL",
  "NEXT_PUBLIC_SECURITY_EMAIL",
]) {
  const value = process.env[name]?.trim();
  if (value && !isEmail(value)) invalid.push(`${name} must be a valid email address when set.`);
}
for (const name of ["CSP_ENFORCE", "HSTS_ENABLED"]) {
  const value = process.env[name]?.trim();
  if (value && !["true", "false"].includes(value)) {
    invalid.push(`${name} must be true or false when set.`);
  }
}
const repository = process.env.GITHUB_REPOSITORY?.trim();
if (repository && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
  invalid.push("GITHUB_REPOSITORY must use owner/repository format.");
}

if (missing.length || invalid.length) {
  console.error("Deployment configuration validation failed.");
  if (missing.length) {
    console.error("Missing required configuration:");
    for (const name of new Set(missing)) console.error(`- ${name}`);
  }
  if (invalid.length) {
    console.error("Invalid configuration:");
    for (const message of invalid) console.error(`- ${message}`);
  }
  process.exitCode = 1;
} else {
  console.log("Deployment configuration format checks passed; this does not verify external services.");
  if (trustedProxy !== "true") {
    console.log("Pending: TRUSTED_PROXY is false; feedback rate limiting will fail closed until Render's forwarding chain is verified.");
  }
  if (scheduler !== "true") {
    console.log("Pending: scheduler is not operator-configured; health readiness remains degraded.");
  }
  console.log("External verification still required: database login and grants, Render proxy chain,");
  console.log("Cron execution, SMTP sender authorization and delivery, and Upstash connectivity.");
}
