import { afterEach, describe, expect, it, vi } from "vitest";
import { getDatabaseConfig, getDatabasePool } from "@/lib/database";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database configuration", () => {
  it("requires a server-only PostgreSQL URL", () => {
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
});
