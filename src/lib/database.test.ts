import { afterEach, describe, expect, it, vi } from "vitest";
import { getDatabaseConfig } from "@/lib/database";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database configuration", () => {
  it("requires a server-only PostgreSQL URL", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(getDatabaseConfig()).toEqual({ state: "missing" });

    vi.stubEnv("DATABASE_URL", "https://example.test/database");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({
      state: "configured",
      url: "postgresql://user:password@localhost/cyvora",
    });

    vi.stubEnv("DATABASE_URL", "postgresql://postgres:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });

    vi.stubEnv("DATABASE_URL", "postgresql://service_role:password@localhost/cyvora");
    expect(getDatabaseConfig()).toEqual({ state: "invalid" });
  });
});
