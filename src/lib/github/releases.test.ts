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

  it("does not format missing file sizes as verified", () => {
    expect(formatFileSize(0)).toBe("Not verified");
    expect(formatFileSize(1024 * 1024)).toBe("1.00 MB");
  });
});
