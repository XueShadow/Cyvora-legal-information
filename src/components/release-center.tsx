import Link from "next/link";
import { AlertCircle, ArrowDownToLine, ExternalLink, ShieldCheck } from "lucide-react";
import {
  fetchReleaseCatalog,
  formatFileSize,
  formatReleaseDate,
} from "@/lib/github/releases";

function ReleaseStatus({ message }: { message: string }) {
  return (
    <div className="notice notice-warning" role="status">
      <AlertCircle aria-hidden="true" size={19} />
      <p>{message}</p>
    </div>
  );
}

export async function StableReleaseCard() {
  const catalog = await fetchReleaseCatalog();
  if (catalog.state !== "available" || !catalog.stableRelease) {
    const message = catalog.state === "available"
      ? "No published stable APK asset could be verified. Preview releases and local debug builds are not offered as stable downloads."
      : catalog.message;
    return <ReleaseStatus message={message} />;
  }

  const release = catalog.stableRelease;
  return (
    <article className="release-card release-card-featured">
      <div className="release-card-topline">
        <span className="status-pill status-pill-success">Verified GitHub release</span>
        <span className="release-tag">{release.tag}</span>
      </div>
      <h2>{release.name}</h2>
      <p>
        Published {formatReleaseDate(release.publishedAt)} · {release.apkAssets.length} APK asset
        {release.apkAssets.length === 1 ? "" : "s"}
      </p>
      <div className="release-integrity">
        <ShieldCheck aria-hidden="true" size={18} />
        <span>
          Download links to the repository release asset. Checksum and signing
          certificate fingerprint have not been independently published or verified.
        </span>
      </div>
      <div className="button-row">
        {release.apkAssets.map((apk, index) => (
          <a
            className={index === 0 ? "button button-primary" : "button button-secondary"}
            href={apk.browserDownloadUrl}
            key={apk.browserDownloadUrl}
            rel="noreferrer"
            target="_blank"
          >
            <ArrowDownToLine aria-hidden="true" size={18} />
            {apk.name} · {formatFileSize(apk.size)}
          </a>
        ))}
        <a className="button button-secondary" href={release.url} rel="noreferrer" target="_blank">
          Release notes <ExternalLink aria-hidden="true" size={16} />
        </a>
      </div>
    </article>
  );
}

export async function ReleaseHistory() {
  const catalog = await fetchReleaseCatalog();
  if (catalog.state !== "available") {
    return <ReleaseStatus message={catalog.message} />;
  }
  if (catalog.releases.length === 0) {
    return <ReleaseStatus message="No published GitHub releases could be verified." />;
  }

  return (
    <div className="release-list">
      {catalog.releases.map((release) => (
        <article className="release-list-item" key={release.id}>
          <div className="release-list-heading">
            <div>
              <p className="eyebrow">{release.prerelease ? "Preview release" : "Stable release"}</p>
              <h2>{release.name}</h2>
            </div>
            <span className="release-tag">{release.tag}</span>
          </div>
          <p className="muted">{formatReleaseDate(release.publishedAt)}</p>
          <p>
            {release.apkAssets.length
              ? `${release.apkAssets.length} verified APK asset${release.apkAssets.length === 1 ? "" : "s"}`
              : "No verified APK asset"}
          </p>
          <div className="button-row">
            {release.apkAssets.map((asset) => (
              <a
                className="button button-secondary button-small"
                href={asset.browserDownloadUrl}
                key={asset.browserDownloadUrl}
                rel="noreferrer"
                target="_blank"
              >
                <ArrowDownToLine aria-hidden="true" size={16} />
                {asset.name} · {formatFileSize(asset.size)}
              </a>
            ))}
            <a className="text-link" href={release.url} rel="noreferrer" target="_blank">
              View release notes <ExternalLink aria-hidden="true" size={15} />
            </a>
          </div>
        </article>
      ))}
      <p className="muted release-footnote">
        Release metadata is fetched from the{" "}
        <Link href="https://github.com/XueShadow/Cyvora/releases">Cyvora GitHub Releases page</Link>.
        Draft releases are excluded. Preview builds are labeled and are never presented as stable.
      </p>
    </div>
  );
}
