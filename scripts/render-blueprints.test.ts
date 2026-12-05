import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type BlueprintName = "render.yaml" | "render.staging.yaml";

function serviceBlock(file: BlueprintName, name: string) {
  const contents = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const serviceStarts = [...contents.matchAll(/^  - type: [^\r\n]+/gm)]
    .map((match) => match.index ?? -1)
    .filter((index) => index >= 0);
  const nameIndex = contents.indexOf(`    name: ${name}`);
  if (nameIndex < 0) throw new Error(`Missing service ${name} in ${file}.`);

  const start = serviceStarts.filter((index) => index <= nameIndex).pop();
  if (start === undefined) throw new Error(`Missing service block for ${name} in ${file}.`);
  const end = serviceStarts.find((index) => index > nameIndex) ?? contents.length;
  return contents.slice(start, end);
}

function environmentEntry(block: string, key: string) {
  const marker = `      - key: ${key}`;
  const start = block.indexOf(marker);
  if (start < 0) return null;
  const next = block.indexOf("\n      - key:", start + marker.length);
  return block.slice(start, next < 0 ? undefined : next);
}

function expectEnvironmentValue(block: string, key: string, value: string) {
  const entry = environmentEntry(block, key);
  expect(entry, `Expected ${key} to be configured`).not.toBeNull();
  expect(entry).toMatch(new RegExp(`^        value: "?${value}"?\\s*$`, "m"));
}

describe("Render blueprint branch and worker boundaries", () => {
  it("sets NODE_ENV to production in all four services", () => {
    const services: Array<[BlueprintName, string]> = [
      ["render.yaml", "cyvora-public-website"],
      ["render.yaml", "cyvora-notification-worker"],
      ["render.staging.yaml", "cyvora-website-staging"],
      ["render.staging.yaml", "cyvora-notification-worker-staging"],
    ];

    for (const [file, name] of services) {
      expectEnvironmentValue(serviceBlock(file, name), "NODE_ENV", "production");
    }
  });

  it("keeps all production services on main and staging services on the staging branch", () => {
    for (const name of ["cyvora-public-website", "cyvora-notification-worker"]) {
      expect(serviceBlock("render.yaml", name)).toMatch(/^\s+branch:\s+main\s*$/m);
    }

    for (const name of ["cyvora-website-staging", "cyvora-notification-worker-staging"]) {
      expect(serviceBlock("render.staging.yaml", name))
        .toMatch(/^\s+branch:\s+work\/website-readiness-staging\s*$/m);
    }
  });

  it("keeps the production Cron on delivery mode with a dedicated worker URL", () => {
    const cron = serviceBlock("render.yaml", "cyvora-notification-worker");
    expectEnvironmentValue(cron, "NODE_ENV", "production");
    expectEnvironmentValue(cron, "DEPLOYMENT_ENV", "production");
    expectEnvironmentValue(cron, "NOTIFICATION_WORKER_STAGE", "production");
    expectEnvironmentValue(cron, "NOTIFICATION_WORKER_NON_DELIVERY", "false");
    expectEnvironmentValue(cron, "NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    expect(environmentEntry(cron, "DATABASE_WORKER_URL")).not.toBeNull();
    expect(environmentEntry(cron, "DATABASE_URL")).toBeNull();
  });

  it("keeps production database identities separate and TLS enabled", () => {
    const web = serviceBlock("render.yaml", "cyvora-public-website");
    const cron = serviceBlock("render.yaml", "cyvora-notification-worker");

    expect(environmentEntry(web, "DATABASE_URL")).not.toBeNull();
    expectEnvironmentValue(web, "DATABASE_SSL", "true");
    expect(environmentEntry(web, "DATABASE_WORKER_URL")).not.toBeNull();
    expectEnvironmentValue(web, "DATABASE_WORKER_SSL", "true");
    expect(environmentEntry(cron, "DATABASE_WORKER_URL")).not.toBeNull();
    expect(environmentEntry(cron, "DATABASE_URL")).toBeNull();
    expectEnvironmentValue(cron, "DATABASE_WORKER_SSL", "true");
  });

  it("keeps staging Cron non-delivery-only and isolated from app and SMTP credentials", () => {
    const cron = serviceBlock("render.staging.yaml", "cyvora-notification-worker-staging");
    expectEnvironmentValue(cron, "NODE_ENV", "production");
    expectEnvironmentValue(cron, "DEPLOYMENT_ENV", "staging");
    expectEnvironmentValue(cron, "NOTIFICATION_WORKER_STAGE", "staging");
    expectEnvironmentValue(cron, "NOTIFICATION_WORKER_NON_DELIVERY", "true");
    expect(environmentEntry(cron, "DATABASE_WORKER_URL")).not.toBeNull();
    expect(environmentEntry(cron, "DATABASE_URL")).toBeNull();
    expect(cron).not.toMatch(/^\s+- key: SMTP_/m);
    expect(cron).not.toMatch(/^\s+- key: (?:FEEDBACK_|SECURITY_REPORT_)/m);
    expect(environmentEntry(cron, "NOTIFICATION_WORKER_STAGING_DATABASE_HOST")).not.toBeNull();
    expect(environmentEntry(cron, "NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF")).not.toBeNull();
    expectEnvironmentValue(cron, "DATABASE_WORKER_SSL", "true");
  });

  it("keeps staging Web non-delivery and removes outbound SMTP variables", () => {
    const web = serviceBlock("render.staging.yaml", "cyvora-website-staging");
    expectEnvironmentValue(web, "NODE_ENV", "production");
    expectEnvironmentValue(web, "DEPLOYMENT_ENV", "staging");
    expectEnvironmentValue(web, "NOTIFICATION_WORKER_STAGE", "staging");
    expectEnvironmentValue(web, "NOTIFICATION_WORKER_NON_DELIVERY", "true");
    expectEnvironmentValue(web, "NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    expect(environmentEntry(web, "SMTP_HOST")).toBeNull();
    expect(environmentEntry(web, "SMTP_PASSWORD")).toBeNull();
    expect(environmentEntry(web, "FEEDBACK_TO_EMAIL")).toBeNull();
    expect(environmentEntry(web, "SECURITY_REPORT_TO_EMAIL")).toBeNull();
    expect(environmentEntry(web, "DATABASE_URL")).not.toBeNull();
    expect(environmentEntry(web, "DATABASE_WORKER_URL")).not.toBeNull();
    expect(environmentEntry(web, "DATABASE_EXPECTED_HOST")).not.toBeNull();
    expect(environmentEntry(web, "DATABASE_EXPECTED_PROJECT_REF")).not.toBeNull();
    expectEnvironmentValue(web, "DATABASE_EXPECTED_PORT", "5432");
    expectEnvironmentValue(web, "DATABASE_EXPECTED_DATABASE", "postgres");
    expectEnvironmentValue(web, "DATABASE_SSL", "true");
    expectEnvironmentValue(web, "DATABASE_WORKER_SSL", "true");
  });
});
