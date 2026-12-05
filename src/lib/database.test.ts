import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getDatabaseConfig,
  getDatabasePool,
  updateSubmissionNotification,
} from "@/lib/database";
import { matchesDatabaseEndpoint } from "@/lib/database-identity.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database configuration", () => {
  it("matches complete approved endpoints and rejects malformed endpoint variants", () => {
    const production = {
      host: "aws-1-ap-south-1.pooler.supabase.com",
      projectRef: "srpbpmbnfqkpaqijycqw",
      port: 5432,
      database: "postgres",
    };
    expect(matchesDatabaseEndpoint(
      new URL("postgresql://cyvora_app_login.srpbpmbnfqkpaqijycqw:password@aws-1-ap-south-1.pooler.supabase.com:5432/postgres"),
      production,
    )).toBe(true);
    expect(matchesDatabaseEndpoint(
      new URL("postgresql://cyvora_app_login.srpbpmbnfqkpaqijycqw:password@aws-1-ap-south-1.pooler.supabase.com:5433/postgres"),
      production,
    )).toBe(false);
    expect(matchesDatabaseEndpoint(
      new URL("postgresql://cyvora_app_login.srpbpmbnfqkpaqijycqw:password@aws-1-ap-south-1.pooler.supabase.com:5432/wrong_database"),
      production,
    )).toBe(false);
    expect(matchesDatabaseEndpoint(
      new URL("postgresql://cyvora_app_login.otherref:password@aws-1-ap-south-1.pooler.supabase.com:5432/postgres"),
      production,
    )).toBe(false);
  });

  it("requires a server-only PostgreSQL URL", () => {
    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_URL", "");
    expect(getDatabaseConfig()).toEqual({ state: "missing" });

    vi.stubEnv("DATABASE_URL", "https://example.test/database");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({
      state: "configured",
      url: "postgresql://cyvora_app_login:password@localhost/cyvora",
    });

    vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://postgres:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://service_role:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://postgres.projectref:password@pooler.supabase.com/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://service_role.projectref:password@pooler.supabase.com/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login.projectref:password@pooler.supabase.com/cyvora?sslmode=require");
    expect(getDatabaseConfig()).toEqual({
      state: "configured",
      url: "postgresql://cyvora_app_login.projectref:password@pooler.supabase.com/cyvora",
    });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_website_app_login.projectref:password@pooler.supabase.com/cyvora?sslmode=require");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login.projectref.extra:password@pooler.supabase.com/cyvora?sslmode=require");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?sslmode=disable");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?sslmode=no-verify");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?ssl=0");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?sslmode=require&uselibpqcompat=true");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?sslmode=require&sslmode=no-verify");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_SSL", "false");
    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora?sslmode=require");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });
  });

  it("does not create a production pool when TLS is disabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_SSL", "false");
    vi.stubEnv("DATABASE_URL", "postgresql://cyvora_app_login:password@localhost/cyvora");

    expect(getDatabasePool()).toBeNull();
  });

  it("fails closed in production when the CA certificate path is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_SSL_CA_CERT_PATH", "");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://cyvora_app_login:password@db.example.test/cyvora",
    );

    expect(getDatabaseConfig()).toEqual({ state: "invalid" });
    expect(getDatabasePool()).toBeNull();
  });

  it("pins the production application endpoint to the Supabase pooler project", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEPLOYMENT_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "production");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_SSL_CA_CERT_PATH", "/etc/secrets/prod-ca-2021.crt");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://cyvora_app_login.wrongref:password@wrong.example.test:5432/postgres",
    );

    expect(getDatabaseConfig()).toEqual({ state: "invalid" });
  });

  it("rejects missing staging endpoint values and production endpoints in staging", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEPLOYMENT_ENV", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "true");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_SSL_CA_CERT_PATH", "/etc/secrets/staging-ca.crt");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://cyvora_app_login.productionref:password@aws-1-ap-south-1.pooler.supabase.com:5432/postgres",
    );

    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_EXPECTED_HOST", "stage-db.example.test");
    vi.stubEnv("DATABASE_EXPECTED_PROJECT_REF", "stagingref");
    vi.stubEnv("DATABASE_EXPECTED_DATABASE", "postgres");
    vi.stubEnv("DATABASE_EXPECTED_PORT", "5432");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://cyvora_app_login.productionref:password@aws-1-ap-south-1.pooler.supabase.com:5432/postgres",
    );
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });
  });

  it("surfaces notification status updates when database configuration is unavailable", async () => {
    vi.stubEnv("DATABASE_SSL", "true");
    vi.stubEnv("DATABASE_URL", "");

    await expect(updateSubmissionNotification("CVR-REFERENCE", "accepted"))
      .rejects.toThrow("Database configuration is unavailable.");
  });
});
