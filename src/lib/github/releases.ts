export type GitHubReleaseAsset = {
  name: string;
  size: number;
  browserDownloadUrl: string;
  contentType: string | null;
};

export type PublishedRelease = {
  id: number;
  name: string;
  tag: string;
  publishedAt: string;
  url: string;
  prerelease: boolean;
  notes: string;
  apkAssets: GitHubReleaseAsset[];
};

export type ReleaseCatalog =
  | {
      state: "available";
      releases: PublishedRelease[];
      stableRelease: PublishedRelease | null;
      checkedAt: string;
    }
  | {
      state: "no-releases" | "unavailable";
      releases: [];
      stableRelease: null;
      checkedAt: string | null;
      message: string;
    };

type GitHubAssetResponse = {
  name?: unknown;
  size?: unknown;
  browser_download_url?: unknown;
  content_type?: unknown;
};

type GitHubReleaseResponse = {
  id?: unknown;
  name?: unknown;
  tag_name?: unknown;
  published_at?: unknown;
  html_url?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  body?: unknown;
  assets?: unknown;
};

const REPOSITORY_FALLBACK = "XueShadow/Cyvora";
const RELEASES_API = "https://api.github.com/repos";

function getRepository(): string | null {
  const value = process.env.GITHUB_REPOSITORY?.trim() || REPOSITORY_FALLBACK;
  const [owner, name, ...rest] = value.split("/");
  return rest.length === 0 &&
      !!owner &&
      !!name &&
      owner !== "." &&
      owner !== ".." &&
      name !== "." &&
      name !== ".." &&
      /^[A-Za-z0-9_.-]+$/.test(owner) &&
      /^[A-Za-z0-9_.-]+$/.test(name)
    ? value
    : null;
}

function asHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.username ||
      url.password ||
      url.port
    ) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function parseAsset(
  asset: GitHubAssetResponse,
  repository: string,
  tag: string,
): GitHubReleaseAsset | null {
  if (
    typeof asset.name !== "string" ||
    !asset.name.toLowerCase().endsWith(".apk") ||
    typeof asset.size !== "number" ||
    !Number.isSafeInteger(asset.size) ||
    asset.size <= 0
  ) {
    return null;
  }

  const downloadUrl = asHttpsUrl(asset.browser_download_url);
  if (!downloadUrl) return null;

  const parsedUrl = new URL(downloadUrl);
  const expectedPrefix = `/${repository}/releases/download/${encodeURIComponent(tag)}/`;
  if (!parsedUrl.pathname.startsWith(expectedPrefix)) return null;

  return {
    name: asset.name,
    size: asset.size,
    browserDownloadUrl: downloadUrl,
    contentType:
      typeof asset.content_type === "string" && asset.content_type.trim()
        ? asset.content_type.trim()
        : null,
  };
}

function parseRelease(
  release: GitHubReleaseResponse,
  repository: string,
): PublishedRelease | null {
  if (
    typeof release.id !== "number" ||
    !Number.isSafeInteger(release.id) ||
    typeof release.tag_name !== "string" ||
    typeof release.published_at !== "string" ||
    !Number.isFinite(Date.parse(release.published_at)) ||
    typeof release.draft !== "boolean" ||
    typeof release.prerelease !== "boolean" ||
    release.draft
  ) {
    return null;
  }

  const pageUrl = asHttpsUrl(release.html_url);
  if (!pageUrl || !new URL(pageUrl).pathname.startsWith(`/${repository}/releases/`)) return null;
  const tag = release.tag_name;

  const rawAssets = Array.isArray(release.assets) ? release.assets : [];
  const apkAssets = rawAssets
    .filter((asset): asset is GitHubAssetResponse => typeof asset === "object" && asset !== null)
    .map((asset) => parseAsset(asset, repository, tag))
    .filter((asset): asset is GitHubReleaseAsset => asset !== null);

  return {
    id: release.id,
    name: typeof release.name === "string" && release.name.trim()
      ? release.name.trim()
      : release.tag_name,
    tag: release.tag_name,
    publishedAt: release.published_at,
    url: pageUrl,
    prerelease: release.prerelease,
    notes: typeof release.body === "string" ? release.body : "",
    apkAssets,
  };
}

export async function fetchReleaseCatalog(
  fetcher: typeof fetch = fetch,
): Promise<ReleaseCatalog> {
  const repository = getRepository();
  if (!repository) {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "Release information could not be verified because the repository setting is invalid.",
    };
  }

  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Cyvora-Official-Website",
  });
  const token = process.env.GITHUB_API_TOKEN?.trim();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetcher(`${RELEASES_API}/${repository}/releases?per_page=30`, {
      headers,
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 900 },
    } as RequestInit);
  } catch {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "GitHub release information is temporarily unavailable. No APK download is offered until it can be verified.",
    };
  }

  if (response.status === 403 || response.status === 429) {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "GitHub limited the release lookup. No APK download is offered until release information can be verified.",
    };
  }
  if (response.status === 404) {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "The release repository could not be verified. No APK download is offered.",
    };
  }
  if (!response.ok) {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "GitHub release information could not be verified. No APK download is offered.",
    };
  }

  let rawReleases: unknown;
  try {
    rawReleases = await response.json();
  } catch {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "GitHub returned invalid release data. No APK download is offered.",
    };
  }
  if (!Array.isArray(rawReleases)) {
    return {
      state: "unavailable",
      releases: [],
      stableRelease: null,
      checkedAt: null,
      message: "GitHub returned an unexpected release response. No APK download is offered.",
    };
  }

  const releases = rawReleases
    .filter((release): release is GitHubReleaseResponse => typeof release === "object" && release !== null)
    .map((release) => parseRelease(release, repository))
    .filter((release): release is PublishedRelease => release !== null)
    .sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt));

  if (releases.length === 0) {
    return {
      state: "no-releases",
      releases: [],
      stableRelease: null,
      checkedAt: new Date().toISOString(),
      message: "No published GitHub releases could be verified.",
    };
  }

  const newestStableRelease = releases.find((release) => !release.prerelease) ?? null;
  const stableRelease =
    newestStableRelease && newestStableRelease.apkAssets.length > 0
      ? newestStableRelease
      : null;

  return {
    state: "available",
    releases,
    stableRelease,
    checkedAt: new Date().toISOString(),
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Not verified";
  const megabytes = bytes / 1024 / 1024;
  return `${megabytes.toFixed(megabytes >= 10 ? 1 : 2)} MB`;
}

export function formatReleaseDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not verified";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
