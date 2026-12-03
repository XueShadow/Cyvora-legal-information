import { ReleaseHistory } from "@/components/release-center";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/releases",
  "Release history",
  "Published Cyvora Android release information from GitHub.",
);
export const revalidate = 900;

export default function ReleasesPage() {
  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">RELEASE HISTORY</p>
          <h1>Published versions.</h1>
          <p className="page-intro">
            Draft releases are excluded. Preview builds are clearly labeled and
            are not represented as stable downloads.
          </p>
        </header>
        <ReleaseHistory />
      </div>
    </main>
  );
}
