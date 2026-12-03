const repository = (process.env.GITHUB_REPOSITORY || "XueShadow/Cyvora").trim();
if (!/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.test(repository)) {
  console.error("Invalid GITHUB_REPOSITORY.");
  process.exit(2);
}

const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Cyvora-Release-Validator",
};
if (process.env.GITHUB_API_TOKEN?.trim()) {
  headers.Authorization = `Bearer ${process.env.GITHUB_API_TOKEN.trim()}`;
}

let response;
try {
  response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=30`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
} catch (error) {
  console.error(`Release lookup failed: ${error instanceof Error ? error.name : "NetworkError"}`);
  process.exit(2);
}

if (!response.ok) {
  console.error(`Release lookup failed with GitHub API status ${response.status}.`);
  process.exit(2);
}

let releases;
try {
  releases = await response.json();
} catch {
  console.error("GitHub returned invalid JSON.");
  process.exit(2);
}
if (!Array.isArray(releases)) {
  console.error("GitHub returned an unexpected release payload.");
  process.exit(2);
}

const publishedStable = releases
  .filter((release) => release && release.draft !== true && release.prerelease !== true)
  .sort((left, right) => Date.parse(right.published_at || "") - Date.parse(left.published_at || ""))
  .at(0);

if (!publishedStable) {
  console.log(JSON.stringify({ status: "no-stable-release", repository }, null, 2));
  process.exit(0);
}

const apks = (Array.isArray(publishedStable.assets) ? publishedStable.assets : []).filter((asset) =>
  typeof asset?.name === "string" &&
  asset.name.toLowerCase().endsWith(".apk") &&
  typeof asset.browser_download_url === "string" &&
  asset.browser_download_url.startsWith(`https://github.com/${repository}/releases/download/${encodeURIComponent(publishedStable.tag_name || "")}/`)
);

console.log(JSON.stringify({
  status: apks.length ? "apk-present-not-independently-verified" : "stable-release-without-apk",
  repository,
  releaseTag: publishedStable.tag_name || null,
  releaseName: publishedStable.name || null,
  publishedAt: publishedStable.published_at || null,
  apkCount: apks.length,
  apks: apks.map((asset) => ({
    name: asset.name,
    size: asset.size,
    contentType: asset.content_type || null,
    url: asset.browser_download_url,
  })),
  checksum: "UNAVAILABLE",
  signingCertificateFingerprint: "UNAVAILABLE",
}, null, 2));
