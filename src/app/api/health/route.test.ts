import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getDatabaseConfig = vi.hoisted(() => vi.fn());
const checkDatabaseHealth = vi.hoisted(() => vi.fn());
const checkRedisConnectivity = vi.hoisted(() => vi.fn());
const getFeedbackMailConfig = vi.hoisted(() => vi.fn());

vi.mock("@/lib/database", () => ({ getDatabaseConfig, checkDatabaseHealth }));
vi.mock("@/lib/feedback/rate-limit", () => ({ checkRedisConnectivity }));
vi.mock("@/lib/feedback/mail", () => ({ getFeedbackMailConfig }));

import { GET } from "@/app/api/health/route";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  getDatabaseConfig.mockReturnValue({ state: "missing" });
  checkRedisConnectivity.mockResolvedValue(false);
  getFeedbackMailConfig.mockImplementation((channel: "feedback" | "security") =>
    channel === "feedback"
      ? { state: "missing" }
      : { state: "missing" },
  );
});

describe("GET /api/health", () => {
  it("returns safe unavailable status when database configuration is missing", async () => {
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      checks: {
        website: "ready",
        database: "missing",
      },
    });
  });

  it("returns degraded when database is ready but external services are missing", async () => {
    getDatabaseConfig.mockReturnValue({
      state: "configured",
      url: "postgresql://cyvora_website_runtime:secret@localhost/cyvora",
    });
    checkDatabaseHealth.mockResolvedValue(true);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "degraded" });
  });
});
