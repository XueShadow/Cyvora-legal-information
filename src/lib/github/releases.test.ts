import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchReleaseCatalog, formatFileSize } from "@/lib/github/releases";

const releasePayload = [
  {
    id: 1,
    name: "Debug preview",
    tag_name: "v1.0.0-rc.1",
    published_at: "2026-12-01T10:00:00Z",
    html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v1.0.0-rc.1",
    draft: false,
    prerelease: true,
    body: "Preview only",
    assets: [{
      name: "cyvora-preview.apk",
      size: 1024,
      browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v1.0.0-rc.1/cyvora-preview.apk",
    }],
  },
  {
    id: 2,
    name: "Draft",
    tag_name: "v0.9.0",
    published_at: "2026-11-30T10:00:00Z",
    html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v0.9.0",
    draft: true,
    prerelease: false,
    body: "",
    assets: [],
  },
  {
    id: 3,
    name: "Stable without APK",
    tag_name: "v0.8.0",
    published_at: "2026-11-29T10:00:00Z",
    html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v0.8.0",
    draft: false,
    prerelease: false,
    body: "",
    assets: [{
      name: "notes.txt",
      size: 100,
      browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v0.8.0/notes.txt",
    }],
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.stubEnv("GITHUB_REPOSITORY", "XueShadow/Cyvora");
});

describe("fetchReleaseCatalog", () => {
  it("does not fall back from a newer stable release without APK to an older stable APK", { timeout: 15_000 }, async () => {
    const payload = [
      {
        ...releasePayload[2],
        id: 10,
        name: "Newest stable",
        tag_name: "v2.0.0",
        published_at: "2026-12-03T10:00:00Z",
        html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v2.0.0",
        assets: [{ name: "SHA256SUMS.txt", size: 100, browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v2.0.0/SHA256SUMS.txt" }],
      },
      {
        ...releasePayload[2],
        id: 11,
        name: "Older stable",
        tag_name: "v1.9.0",
        published_at: "2026-12-02T10:00:00Z",
        html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v1.9.0",
        assets: [{ name: "cyvora.apk", size: 100, browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v1.9.0/cyvora.apk" }],
      },
    ];
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.stableRelease).toBeNull();
    expect(result.releases.find((release) => release.tag === "v1.9.0")?.apkAssets).toHaveLength(1);
  });

  it("keeps prereleases separate and rejects APK assets with the wrong release tag", async () => {
    const payload = [
      {
        ...releasePayload[0],
        id: 12,
        name: "Preview",
        tag_name: "v2.0.0-rc.1",
        assets: [{
          name: "cyvora-preview.apk",
          size: 100,
          browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v1.9.0/cyvora-preview.apk",
        }],
      },
      {
        ...releasePayload[2],
        id: 13,
        name: "Stable",
        tag_name: "v1.9.0",
        published_at: "2026-12-01T10:00:00Z",
        assets: [{
          name: "cyvora.apk",
          size: 100,
          browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v1.9.0/cyvora.apk",
        }],
      },
    ];
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    const preview = result.releases.find((release) => release.tag === "v2.0.0-rc.1");
    expect(preview?.prerelease).toBe(true);
    expect(preview?.apkAssets).toHaveLength(0);
    expect(result.stableRelease?.tag).toBe("v1.9.0");
  });

  it("excludes drafts and prereleases from the stable APK card", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(releasePayload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.releases).toHaveLength(2);
    expect(result.stableRelease).toBeNull();
  });

  it("rejects APK assets whose URL is not the repository release download path", async () => {
    const payload = [{
      ...releasePayload[2],
      id: 4,
      name: "Unsafe asset",
      tag_name: "v1.0.0",
      published_at: "2026-12-02T10:00:00Z",
      draft: false,
      prerelease: false,
      assets: [{
        name: "cyvora.apk",
        size: 100,
        browser_download_url: "https://evil.example/cyvora.apk",
      }],
    }];
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.stableRelease).toBeNull();
  });

  it("selects a published stable release only when its repository APK is verified", async () => {
    const payload = [{
      ...releasePayload[2],
      id: 5,
      name: "Stable release",
      tag_name: "v1.0.0",
      published_at: "2026-12-02T10:00:00Z",
      html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v1.0.0",
      draft: false,
      prerelease: false,
      assets: [{
        name: "cyvora.apk",
        size: 2_097_152,
        browser_download_url: "https://github.com/XueShadow/Cyvora/releases/download/v1.0.0/cyvora.apk",
      }],
    }];
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.stableRelease?.tag).toBe("v1.0.0");
    expect(result.stableRelease?.apkAssets[0]?.browserDownloadUrl).toContain(
      "/XueShadow/Cyvora/releases/download/v1.0.0/cyvora.apk",
    );
  });

  it("fails closed when the GitHub API rate-limits the lookup", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("", { status: 403 }));

    const result = await fetchReleaseCatalog(fetcher);

    expect(result.state).toBe("unavailable");
    expect(result.stableRelease).toBeNull();
  });

  it("fails closed for 404, 429, and 5xx API responses", async () => {
    for (const status of [404, 429, 500, 503]) {
      const fetcher = vi.fn().mockResolvedValue(new Response("", { status }));
      const result = await fetchReleaseCatalog(fetcher);
      expect(result.state).toBe("unavailable");
      expect(result.releases).toEqual([]);
      expect(result.stableRelease).toBeNull();
    }
  });

  it("fails closed for invalid JSON and a non-array API payload", async () => {
    const invalidJson = vi.fn().mockResolvedValue(
      new Response("{invalid", { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    expect((await fetchReleaseCatalog(invalidJson)).state).toBe("unavailable");

    const invalidShape = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ releases: [] }), { status: 200 }),
    );
    expect((await fetchReleaseCatalog(invalidShape)).state).toBe("unavailable");
  });

  it("rejects an APK asset from an unrelated repository", async () => {
    const payload = [{
      ...releasePayload[2],
      id: 14,
      name: "Stable",
      tag_name: "v1.9.0",
      published_at: "2026-12-02T10:00:00Z",
      html_url: "https://github.com/XueShadow/Cyvora/releases/tag/v1.9.0",
      assets: [{
        name: "cyvora.apk",
        size: 100,
        browser_download_url: "https://github.com/OtherOwner/Cyvora/releases/download/v1.9.0/cyvora.apk",
      }],
    }];
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const result = await fetchReleaseCatalog(fetcher);
    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.stableRelease).toBeNull();
  });

  it("does not format missing file sizes as verified", () => {
    expect(formatFileSize(0)).toBe("Not verified");
    expect(formatFileSize(1024 * 1024)).toBe("1.00 MB");
  });
});
