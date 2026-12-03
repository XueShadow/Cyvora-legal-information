import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowRight,
  BellRing,
  Fingerprint,
  Link2,
  ScanLine,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { MotionReveal } from "@/components/motion-reveal";
import { StableReleaseCard } from "@/components/release-center";
import { Card } from "@/components/ui/card";
import { faqItems } from "@/content/faq";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/",
  "Cyvora — Pause before you tap",
  "An evidence-based guide to the Cyvora Android security app, product status, privacy, and support.",
);

export const revalidate = 900;

const highlights = [
  {
    icon: ScanLine,
    title: "Quick Scan",
    text: "Review message text or a URL. Optional AI analysis is off by default in the current Android screen.",
    href: "/features/quick-scan",
  },
  {
    icon: Link2,
    title: "URL reputation",
    text: "URL scans request a reputation check; provider configuration and live service behavior are not verified.",
    href: "/features/scam-intelligence",
  },
  {
    icon: UsersRound,
    title: "Family tools",
    text: "Family management screens exist in the Android source. Invitations are not sent by email.",
    href: "/features/family-protection",
  },
  {
    icon: BellRing,
    title: "In-app alerts",
    text: "The app includes an alerts screen. Push notification enrollment is not enabled.",
    href: "/features/security-alerts",
  },
];

export default function HomePage() {
  return (
    <main id="main-content">
      <section className="hero-section">
        <div className="hero-backdrop" aria-hidden="true" />
        <div className="hero-grid">
          <MotionReveal className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> CYVORA FOR ANDROID</p>
            <h1>Pause before<br />you <span className="text-accent">tap.</span></h1>
            <p className="hero-description">
              A clearer way to review suspicious message text and URLs—with
              careful notes about what the app can and cannot verify.
            </p>
            <div className="button-row hero-actions">
              <Link className="button button-primary" href="/download">
                <ArrowDownToLine aria-hidden="true" size={18} />
                Check download status
              </Link>
              <Link className="button button-secondary" href="/application">
                Explore the app <ArrowRight aria-hidden="true" size={17} />
              </Link>
            </div>
            <div className="hero-trust-note">
              <ShieldCheck aria-hidden="true" size={17} />
              <span>Scan results are guidance, never a guarantee.</span>
            </div>
          </MotionReveal>

          <MotionReveal className="hero-art">
            <div aria-label="Illustrative security motif, not an app screenshot" className="security-orbit" role="img">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="orbit-center">
                <span className="orbit-glow" />
                <ShieldCheck aria-hidden="true" size={88} strokeWidth={1.2} />
              </div>
              <div className="orbit-chip orbit-chip-top"><Fingerprint size={16} /> User reviewed</div>
              <div className="orbit-chip orbit-chip-bottom"><Link2 size={16} /> Text + URLs</div>
            </div>
            <p className="art-caption">Illustrative security motif · not an app screenshot</p>
          </MotionReveal>
        </div>
        <div aria-label="Project facts" className="hero-facts">
          <div><span className="fact-indicator" /> Native Android client</div>
          <div><span className="fact-indicator" /> Source-grounded feature details</div>
          <div><span className="fact-indicator fact-indicator-muted" /> Public release not verified</div>
        </div>
      </section>

      <section aria-labelledby="release-heading" className="section section-release">
        <div className="section-heading section-heading-inline">
          <div>
            <p className="eyebrow">DOWNLOAD CENTER</p>
            <h2 id="release-heading">Release status, without guesswork.</h2>
            <p>Downloads are offered only when a published stable GitHub APK asset can be verified.</p>
          </div>
          <Link className="text-link" href="/releases">Release history <ArrowRight size={15} /></Link>
        </div>
        <StableReleaseCard />
      </section>

      <section aria-labelledby="features-heading" className="section section-soft">
        <div className="section-heading">
          <p className="eyebrow">A PRACTICAL TOOLKIT</p>
          <h2 id="features-heading">Built to help you look closer.</h2>
          <p>Product pages distinguish implemented source from services that still need hosted verification.</p>
        </div>
        <div className="feature-grid">
          {highlights.map(({ icon: Icon, title, text, href }, index) => (
            <Card className="feature-card" key={href}>
              <span className="feature-icon"><Icon aria-hidden="true" size={21} /></span>
              <p className="eyebrow">0{index + 1} / FEATURE</p>
              <h3>{title}</h3>
              <p>{text}</p>
              <Link className="text-link" href={href}>Explore feature <ArrowRight size={15} /></Link>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-heading" className="section how-section">
        <div className="how-copy">
          <p className="eyebrow">A SIMPLE FLOW</p>
          <h2 id="how-heading">Take a moment.<br />Then make your call.</h2>
          <p>
            Cyvora offers an additional signal when a message or URL feels
            unusual. Keep control of what you submit, read the result in
            context, and verify important requests through a separate trusted
            channel.
          </p>
          <Link className="button button-secondary" href="/how-it-works">
            How it works <ArrowRight size={16} />
          </Link>
        </div>
        <div className="steps-list">
          {[
            ["01", "Choose what to review", "Enter suspicious message text or a URL in the Android scanner."],
            ["02", "Review the analysis", "Check the explanation and remember that automated results can be wrong."],
            ["03", "Verify independently", "Use a known contact method or official site for urgent requests."],
          ].map(([number, title, body]) => (
            <div className="step-item" key={number}>
              <span className="step-number">{number}</span>
              <div><h3>{title}</h3><p>{body}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="privacy-heading" className="section privacy-section">
        <div className="privacy-mark"><ShieldCheck aria-hidden="true" size={56} strokeWidth={1.4} /></div>
        <div>
          <p className="eyebrow">TRANSPARENCY FIRST</p>
          <h2 id="privacy-heading">Know what is verified—and what is not.</h2>
          <p>
            This website documents repository evidence and calls out unknowns:
            provider settings, hosted behavior, public release signatures, and
            policy approval are not assumed.
          </p>
          <div className="button-row">
            <Link className="button button-primary" href="/security">Security overview</Link>
            <Link className="button button-secondary" href="/legal">Legal Center</Link>
          </div>
        </div>
        <div className="privacy-list">
          <p><span className="check-mark">✓</span> Permissions documented</p>
          <p><span className="check-mark">✓</span> Provider limits stated</p>
          <p><span className="check-mark">!</span> Legal pages remain drafts</p>
          <p><span className="check-mark">!</span> Hosted behavior unverified</p>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="section faq-preview-section">
        <div className="section-heading section-heading-inline">
          <div>
            <p className="eyebrow">COMMON QUESTIONS</p>
            <h2 id="faq-heading">Good questions deserve clear answers.</h2>
          </div>
          <Link className="text-link" href="/faq">Browse all FAQs <ArrowRight size={15} /></Link>
        </div>
        <div className="faq-preview-grid">
          {faqItems.slice(0, 3).map((item) => (
            <Link className="faq-preview-card" href="/faq" key={item.question}>
              <span>{item.category}</span>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
              <span className="text-link">Read answer <ArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="contact-banner">
        <div>
          <p className="eyebrow">NEED A HAND?</p>
          <h2>Questions, feedback, or a bug to report?</h2>
          <p>Feedback delivery is available only after the required mail and rate-limit services are configured.</p>
        </div>
        <div className="button-row">
          <Link className="button button-inverse" href="/support">Visit support</Link>
          <Link className="button button-outline-light" href="/feedback">Open feedback center</Link>
        </div>
      </section>
    </main>
  );
}
