import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scriptPath = fileURLToPath(new URL("./check-deployment.mjs", import.meta.url));
const databaseUrl = (
  user: string,
  password: string,
  query = "",
  host = "aws-1-ap-south-1.pooler.supabase.com",
  database = "postgres",
) =>
  ["postgres", "ql://", user, ":", password, `@${host}:5432/${database}`, query]
    .join("");

const validShape = {
  NODE_ENV: "production",
  DEPLOYMENT_ENV: "production",
  NOTIFICATION_WORKER_STAGE: "production",
  NOTIFICATION_WORKER_NON_DELIVERY: "false",
  NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
  NEXT_PUBLIC_SITE_URL: "https://staging.cyvora.invalid/",
  DATABASE_URL: databaseUrl("cyvora_app_login.srpbpmbnfqkpaqijycqw", "app-fixture"),
  DATABASE_SSL: "true",
  DATABASE_SSL_CA_CERT_PATH: "/etc/secrets/prod-ca-2021.crt",
  DATABASE_WORKER_URL: databaseUrl("cyvora_worker_login.srpbpmbnfqkpaqijycqw", "worker-fixture"),
  DATABASE_WORKER_SSL: "true",
  SMTP_HOST: "smtp.custom.example.test",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "custom-smtp-user",
  SMTP_PASSWORD: "custom-smtp-fixture",
  FEEDBACK_FROM_EMAIL: "no-reply@mail.cyvora.invalid",
  FEEDBACK_TO_EMAIL: "feedback@example.test",
  SECURITY_REPORT_TO_EMAIL: "security@example.test",
  UPSTASH_REDIS_REST_URL: "https://redis.example.test",
  UPSTASH_REDIS_REST_TOKEN: "upstash-fixture-token",
  TRUSTED_PROXY: "false",
  TRUSTED_PROXY_HOPS: "",
  NOTIFICATION_WORKER_SCHEDULER: "false",
  NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES: "30",
};

function runPreflight(environment: Record<string, string>) {
  const safeSystemEnvironment = Object.fromEntries(
    ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]
      .filter((name) => process.env[name])
      .map((name) => [name, process.env[name] as string]),
  );
  return spawnSync(process.execPath, [scriptPath], {
    encoding: "utf8",
    env: { ...safeSystemEnvironment, NODE_ENV: "test", ...environment },
  });
}

describe("deployment preflight", () => {
  it("allows staging non-delivery without SMTP and requires endpoint pinning", () => {
    const staging = {
      ...validShape,
      NEXT_PUBLIC_SITE_URL: "https://staging.cyvora.example/",
      DEPLOYMENT_ENV: "staging",
      NOTIFICATION_WORKER_STAGE: "staging",
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
      DATABASE_EXPECTED_HOST: "stage-db.example.test",
      DATABASE_EXPECTED_PROJECT_REF: "stagingref",
      DATABASE_EXPECTED_DATABASE: "postgres",
      DATABASE_EXPECTED_PORT: "5432",
      DATABASE_URL: databaseUrl(
        "cyvora_app_login.stagingref",
        "app-fixture",
        "",
        "stage-db.example.test",
      ),
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.stagingref",
        "worker-fixture",
        "",
        "stage-db.example.test",
      ),
    };
    delete (staging as Partial<typeof staging>).SMTP_HOST;
    delete (staging as Partial<typeof staging>).SMTP_PORT;
    delete (staging as Partial<typeof staging>).SMTP_SECURE;
    delete (staging as Partial<typeof staging>).SMTP_USER;
    delete (staging as Partial<typeof staging>).SMTP_PASSWORD;
    delete (staging as Partial<typeof staging>).FEEDBACK_FROM_EMAIL;
    delete (staging as Partial<typeof staging>).FEEDBACK_TO_EMAIL;
    delete (staging as Partial<typeof staging>).SECURITY_REPORT_TO_EMAIL;

    expect(runPreflight(staging).status).toBe(0);

    const wrongPort = runPreflight({ ...staging, DATABASE_EXPECTED_PORT: "5433" });
    expect(wrongPort.status).toBe(1);
    expect(wrongPort.stderr).toContain("Staging database endpoint");

    const deliveryOverride = runPreflight({
      ...staging,
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "true",
    });
    expect(deliveryOverride.status).toBe(1);
    expect(deliveryOverride.stderr).toContain(
      "NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY",
    );

    const productionEndpoint = runPreflight({
      ...staging,
      DATABASE_URL: databaseUrl(
        "cyvora_app_login.srpbpmbnfqkpaqijycqw",
        "app-fixture",
      ),
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.srpbpmbnfqkpaqijycqw",
        "worker-fixture",
      ),
    });
    expect(productionEndpoint.status).toBe(1);
    expect(productionEndpoint.stderr).toContain("approved staging");

    const wrongHost = runPreflight({
      ...staging,
      DATABASE_EXPECTED_HOST: "wrong-db.example.test",
    });
    expect(wrongHost.status).toBe(1);

    const wrongDatabase = runPreflight({
      ...staging,
      DATABASE_EXPECTED_DATABASE: "wrong_database",
    });
    expect(wrongDatabase.status).toBe(1);
    expect(wrongDatabase.stderr).toContain("Staging database endpoint");
  });

  it("rejects staging endpoints and staging markers in production preflight", () => {
    const stagingUrl = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl(
        "cyvora_app_login.stagingref",
        "app-fixture",
        "",
        "stage-db.example.test",
      ),
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.stagingref",
        "worker-fixture",
        "",
        "stage-db.example.test",
      ),
    });
    expect(stagingUrl.status).toBe(1);
    expect(stagingUrl.stderr).toContain("approved production");

    const stagingMarkers = runPreflight({
      ...validShape,
      NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
    });
    expect(stagingMarkers.status).toBe(1);
    expect(stagingMarkers.stderr).toContain("staging database fingerprint");
  });

  it("requires production NODE_ENV and rejects contradictory or missing values", () => {
    const contradictory = runPreflight({
      ...validShape,
      NODE_ENV: "development",
    });
    expect(contradictory.status).toBe(1);
    expect(contradictory.stderr).toContain(
      "NODE_ENV must be production for a deployed environment.",
    );

    const missing = { ...validShape };
    delete (missing as Partial<typeof missing>).NODE_ENV;
    const missingNodeEnv = runPreflight(missing);
    expect(missingNodeEnv.status).toBe(1);
    expect(missingNodeEnv.stderr).toContain(
      "NODE_ENV must be production for a deployed environment.",
    );
  });

  it("passes format checks while clearly reporting unverified staging dependencies", () => {
    const result = runPreflight(validShape);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("format checks passed");
    expect(result.stdout).toContain("TRUSTED_PROXY is false");
    expect(result.stdout).toContain("scheduler is not operator-configured");
    expect(result.stdout).toContain("External verification still required");
    expect(`${result.stdout}${result.stderr}`).not.toContain("app-fixture");
    expect(`${result.stdout}${result.stderr}`).not.toContain("custom-smtp-fixture");
  });

  it("accepts a custom SMTP provider and rejects malformed connection settings", () => {
    const accepted = runPreflight(validShape);
    expect(accepted.status).toBe(0);

    const rejected = runPreflight({
      ...validShape,
      SMTP_HOST: "smtp.custom.example.test/path",
      SMTP_PORT: "70000",
      SMTP_SECURE: "maybe",
    });
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toContain("SMTP_HOST");
    expect(rejected.stderr).toContain("SMTP_PORT");
    expect(rejected.stderr).toContain("SMTP_SECURE");
    expect(rejected.stderr).not.toContain("custom-smtp-fixture");
  });

  it("rejects non-canonical application and worker login identities without printing URL values", () => {
    const result = runPreflight({
      ...validShape,
      DATABASE_WORKER_URL: databaseUrl("cyvora_website_worker_login", "secret-fixture"),
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_WORKER_URL must use the cyvora_worker_login login role.");
    expect(result.stderr).not.toContain("secret-fixture");
  });

  it("rejects privileged Supabase pooler identities and recognizes the role suffix", () => {
    const privileged = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl("postgres.projectref", "app-fixture"),
    });
    expect(privileged.status).toBe(1);
    expect(privileged.stderr).toContain("DATABASE_URL must not use a privileged database identity.");
    expect(privileged.stderr).not.toContain("app-fixture");

    const shellRoles = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl("cyvora_website_app_login.projectref", "app-fixture"),
      DATABASE_WORKER_URL: databaseUrl("cyvora_website_worker_login", "worker-fixture"),
    });
    expect(shellRoles.status).toBe(1);
    expect(shellRoles.stderr).toContain("DATABASE_URL must use the cyvora_app_login login role.");
  });

  it("rejects wrong project references, ports, and database names", () => {
    const wrongProject = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl(
        "cyvora_app_login.otherref",
        "app-fixture",
      ),
    });
    expect(wrongProject.status).toBe(1);
    expect(wrongProject.stderr).toContain("approved production");

    const wrongPort = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl(
        "cyvora_app_login.srpbpmbnfqkpaqijycqw",
        "app-fixture",
        "",
        "aws-1-ap-south-1.pooler.supabase.com",
        "postgres",
      ).replace(":5432/", ":5433/"),
    });
    expect(wrongPort.status).toBe(1);

    const wrongDatabase = runPreflight({
      ...validShape,
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.srpbpmbnfqkpaqijycqw",
        "worker-fixture",
        "",
        "aws-1-ap-south-1.pooler.supabase.com",
        "wrong_database",
      ),
    });
    expect(wrongDatabase.status).toBe(1);
  });

  it("rejects URL-encoded database credential placeholders without printing them", () => {
    const placeholderPassword = encodeURIComponent("<existing-app-role-password>");
    const result = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl("cyvora_app_login.projectref", placeholderPassword),
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_URL still contains placeholder credentials.");
    expect(result.stderr).not.toContain("existing-app-role-password");
  });

  it("accepts verified TLS URL modes and rejects options that can weaken verification", () => {
    const verifiedModes = runPreflight({
      ...validShape,
      DATABASE_URL: databaseUrl("cyvora_app_login.srpbpmbnfqkpaqijycqw", "app-fixture", "?sslmode=require"),
      DATABASE_WORKER_URL: databaseUrl("cyvora_worker_login.srpbpmbnfqkpaqijycqw", "worker-fixture", "?sslmode=verify-full"),
    });
    expect(verifiedModes.status).toBe(0);

    for (const tlsQuery of [
      "?sslmode=no-verify",
      "?ssl=0",
      "?sslmode=require&uselibpqcompat=true",
      "?sslmode=require&sslmode=no-verify",
    ]) {
      const rejected = runPreflight({
        ...validShape,
        DATABASE_URL: databaseUrl("cyvora_app_login.srpbpmbnfqkpaqijycqw", "app-fixture", tlsQuery),
      });
      expect(rejected.status).toBe(1);
      expect(rejected.stderr).toContain(
        "DATABASE_URL must not use insecure or unsupported PostgreSQL TLS URL options.",
      );
      expect(rejected.stderr).not.toContain("app-fixture");
    }
  });

  it("reports missing configuration by name only", () => {
    const result = runPreflight({});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_WORKER_URL");
    expect(result.stderr).toContain("SMTP_PASSWORD");
    expect(result.stderr).not.toContain("postgresql:");
  });

  it("requires an absolute CA certificate path without exposing its value", () => {
    const missing = runPreflight({
      ...validShape,
      DATABASE_SSL_CA_CERT_PATH: "",
    });
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("DATABASE_SSL_CA_CERT_PATH");
    expect(missing.stderr).not.toContain("prod-ca-2021.crt");

    const relative = runPreflight({
      ...validShape,
      DATABASE_SSL_CA_CERT_PATH: "certs/root.crt",
    });
    expect(relative.status).toBe(1);
    expect(relative.stderr).toContain(
      "DATABASE_SSL_CA_CERT_PATH must be an absolute path to the Supabase CA certificate.",
    );
    expect(relative.stderr).not.toContain("certs/root.crt");
  });
});
