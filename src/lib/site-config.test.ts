import { afterEach, describe, expect, it, vi } from "vitest";
import { createPageMetadata, getCanonicalUrl, getSiteOrigin } from "@/lib/site-config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("site metadata configuration", () => {
  it("omits indexing configuration while the site origin is unset", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");

    const metadata = createPageMetadata("/security", "Security", "Security details.");

    expect(metadata.alternates).toBeUndefined();
    expect(metadata.robots).toBeUndefined();
    expect(getCanonicalUrl("/security")).toBeUndefined();
  });

  it("creates canonical URLs from a clean HTTPS origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://cyvora.example/");

    expect(getSiteOrigin()).toBe("https://cyvora.example");
    expect(getCanonicalUrl("/features/quick-scan")).toBe(
      "https://cyvora.example/features/quick-scan",
    );
  });

  it("rejects a site URL that contains a path", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://cyvora.example/site");

    expect(() => getSiteOrigin()).toThrow("NEXT_PUBLIC_SITE_URL is invalid");
  });
});
