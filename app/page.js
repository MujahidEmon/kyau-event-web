import Link from "next/link";
import { Suspense } from "react";
import { PublicEventsTeaser } from "@/components/public/event-teaser";
import { VerifyLookup } from "@/components/public/verify-lookup";
import { Magnetic, FadeIn, Stagger, StaggerItem } from "@/components/ui/motion";
import { Aurora } from "@/components/ui/aurora";
import { Crest, Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";

const FEATURES = [
  {
    icon: "approve",
    title: "Approvals with an audit trail",
    body: "Events move from draft to submitted, approved and published. Every transition records who acted, when, and why.",
  },
  {
    icon: "wallet",
    title: "Manual payments, human verified",
    body: "Participants submit an MFS or bank reference. A staff verifier reviews the proof and approves it — nothing is auto-confirmed.",
  },
  {
    icon: "scan",
    title: "QR check-in that stays valid",
    body: "Each ticket carries a rotating opaque token. Scanners check participants in atomically at the door.",
  },
  {
    icon: "registrations",
    title: "Registrations and waitlists",
    body: "Approve, reject or waitlist registrations while the server enforces capacity and registration windows.",
  },
  {
    icon: "pin",
    title: "Venue requests and allocations",
    body: "Departments request rooms; administrators approve them with overlap checks against the venue schedule.",
  },
  {
    icon: "certificate",
    title: "Certificates anyone can verify",
    body: "Issue PDF certificates after attendance, then let employers confirm authenticity from a public code lookup.",
  },
];

export default function Home() {
  return (
    <div className="landing">
      <Aurora className="landing-aurora" />
      <div className="landing-wrap">
        <header className="landing-head">
          <Link className="landing-brand" href="/" aria-label="KYAU Events home">
            <span className="crest">
              <Crest size={21} />
            </span>
            <span>
              <b>KYAU Events</b>
              <span className="t-cap muted">University console</span>
            </span>
          </Link>
          <div className="row g8">
            <Link className="btn ghost" href="/login">
              Sign in
            </Link>
            <Link className="btn primary" href="/discover">
              Browse events
            </Link>
          </div>
        </header>

        <main className="landing-main">
        <section className="landing-hero">
          <FadeIn>
            <span className="badge brand">Khwaja Yunus Ali University</span>
            <h1 className="landing-title">Every university event, one accountable record.</h1>
            <p className="lede landing-lede">
              Browse what is happening on campus, register in a few steps, and keep your ticket,
              payment status and certificate in one place. Staff run the same events from the
              console.
            </p>
            <div className="landing-actions">
              <Magnetic>
                <Link className="btn primary" href="/discover">
                  <Icon name="arrowr" size={16} />
                  Browse events
                </Link>
              </Magnetic>
              <Magnetic strength={6}>
                <Link className="btn secondary" href="/login">
                  <Icon name="user" size={15} />
                  Sign in to register
                </Link>
              </Magnetic>
            </div>
            <p className="t-cap muted landing-note">
              Accounts are issued by the university. Use the same account here and in the mobile
              app.
            </p>
          </FadeIn>

          <FadeIn className="landing-facts" delay={0.12} y={18}>
            <div className="landing-fact">
              <span className="landing-fact-ic">
                <Icon name="lock" size={16} />
              </span>
              <div>
                <b>Permission-gated by the server</b>
                <span>What you can see and do is decided by the API, not by a hidden button.</span>
              </div>
            </div>
            <div className="landing-fact">
              <span className="landing-fact-ic">
                <Icon name="clock" size={16} />
              </span>
              <div>
                <b>Dates in Asia/Dhaka</b>
                <span>Timestamps are stored in UTC and shown in each event&apos;s own timezone.</span>
              </div>
            </div>
            <div className="landing-fact">
              <span className="landing-fact-ic">
                <Icon name="file" size={16} />
              </span>
              <div>
                <b>Private files stay private</b>
                <span>Payment proofs and documents are fetched through authorized endpoints only.</span>
              </div>
            </div>
          </FadeIn>
        </section>

        <section className="landing-section">
          <h2 className="landing-h2">What the console covers</h2>
          <Stagger className="landing-grid" step={0.07} inView>
            {FEATURES.map((feature) => (
              <StaggerItem className="card landing-card" tilt key={feature.title}>
                <span className="landing-card-ic">
                  <Icon name={feature.icon} size={18} />
                </span>
                <div className="t-card">{feature.title}</div>
                <p className="sub">{feature.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <section className="landing-section landing-split">
          <FadeIn inView>
            <h2 className="landing-h2">Public calendar</h2>
            <p className="lede">
              Published, public events are listed straight from the API. Draft and private events
              never appear here.
            </p>
            <div className="landing-actions">
              <Link className="btn secondary" href="/login">
                Sign in for the full list
              </Link>
            </div>
          </FadeIn>
          <Suspense
            fallback={
              <div className="card">
                <SkeletonText lines={4} />
              </div>
            }
          >
            <PublicEventsTeaser />
          </Suspense>
        </section>

        <section className="landing-section" id="verify">
          <FadeIn className="card landing-verify-card" inView>
            <div>
              <h2 className="landing-h2">Verify a certificate</h2>
              <p className="lede">
                Enter the code printed on a KYAU Events certificate to confirm it is authentic.
                Verification discloses only the holder, event, issue date and status.
              </p>
            </div>
            <VerifyLookup />
          </FadeIn>
        </section>
        </main>

        <footer className="landing-foot">
          <span className="row g10">
            <span className="crest" style={{ width: 30, height: 30, borderRadius: 9 }}>
              <Crest size={15} />
            </span>
            <span className="t-cap muted">
              KYAU Events · Admin and faculty console · Khwaja Yunus Ali University
            </span>
          </span>
          <div className="row g10">
            <Link className="t-cap" href="/certifications/verify">
              Certificate verification
            </Link>
            <Link className="t-cap" href="/login">
              Sign in
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
