import type { Metadata } from "next";
import Link from "next/link";

import { ExamPaymentPanel } from "../../components/exam-payment-panel";

export const metadata: Metadata = {
  title: "Golang Developer certification",
};

const examFacts = [
  ["Questions", "10"],
  ["Time limit", "10 minutes"],
  ["Passing score", "80%"],
  ["Supervision", "Proctored"],
] as const;

export default function GolangCertificationPage() {
  return (
    <div className="page-shell inner-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Catalog</Link><span aria-hidden="true">/</span><span>Golang Developer</span>
      </nav>

      <div className="detail-layout">
        <article className="detail-main">
          <p className="eyebrow">SC-01 · Professional track</p>
          <h1>Golang Developer</h1>
          <p className="detail-lede">
            A concise, supervised assessment of practical Go knowledge,
            language fundamentals, concurrency, interfaces, and production
            engineering judgment.
          </p>

          <dl className="exam-facts">
            {examFacts.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>

          <section className="detail-section">
            <div className="section-number mono">01</div>
            <div>
              <h2>What this assessment covers</h2>
              <ul className="coverage-list">
                <li>Core language semantics and type system</li>
                <li>Goroutines, channels, and concurrency control</li>
                <li>Error handling and API design</li>
                <li>Testing, tooling, and production diagnostics</li>
              </ul>
            </div>
          </section>

          <section className="detail-section">
            <div className="section-number mono">02</div>
            <div>
              <h2>Credential outcome</h2>
              <p>
                Candidates who pass with valid integrity signals receive a
                public certificate verified on Solana Devnet.
              </p>
            </div>
          </section>
        </article>

        <aside className="enrollment-panel">
          <div className="enrollment-issuer">
            <span className="issuer-mark" aria-hidden="true">ST</span>
            <div><span>Issued by</span><strong>Superteam Demo</strong></div>
          </div>
          <ExamPaymentPanel />
          <p className="phase-note">Payment and certificate issuance use Solana Devnet.</p>
        </aside>
      </div>
    </div>
  );
}
