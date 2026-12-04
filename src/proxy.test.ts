import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("content security policy", () => {
  it("omits upgrade-insecure-requests from report-only policy", () => {
    vi.stubEnv("CSP_ENFORCE", "false");
    const request = new NextRequest("https://cyvora.example/support");

    const response = proxy(request);
    const policy = response.headers.get("Content-Security-Policy-Report-Only");

    expect(policy).toContain("'strict-dynamic'");
    expect(policy).not.toContain("upgrade-insecure-requests");
    expect(response.headers.has("Content-Security-Policy")).toBe(false);
  });

  it("keeps upgrade-insecure-requests when policy enforcement is enabled", () => {
    vi.stubEnv("CSP_ENFORCE", "true");
    const request = new NextRequest("https://cyvora.example/support");

    const response = proxy(request);

    expect(response.headers.get("Content-Security-Policy")).toContain(
      "upgrade-insecure-requests",
    );
    expect(response.headers.has("Content-Security-Policy-Report-Only")).toBe(false);
  });
});
