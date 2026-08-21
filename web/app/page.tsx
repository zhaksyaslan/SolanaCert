import Link from "next/link";

import { certifications } from "./data/certifications";

const golangMetadata = ["10 questions", "10 min", "80% pass", "0.01 SOL"];

export default function Home() {
  return (
    <div className="test-catalog-page page-shell">
      <header className="soft-page-header">
        <h1>Choose a test</h1>
        <p>Pass the assessment. Earn the certificate.</p>
      </header>

      <section className="test-card-grid" aria-label="Available certification tests">
        {certifications.map((certification) => (
          <article
            className={`test-card${certification.available ? " test-card-available" : ""}`}
            key={certification.slug}
          >
            <div className="test-card-top">
              <span className="test-mark mono">{certification.mark}</span>
              <span className={`test-status${certification.available ? " test-status-open" : ""}`}>
                {certification.available ? "Available" : "Coming soon"}
              </span>
            </div>

            <div className="test-card-copy">
              <h2>{certification.title}</h2>
              <p>{certification.issuer}</p>
            </div>

            <footer className="test-card-footer">
              {certification.available ? (
                <>
                  <ul aria-label="Assessment details">
                    {golangMetadata.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                  <Link className="test-card-link" href="/certifications/golang">
                    View
                  </Link>
                </>
              ) : (
                <span className="test-card-pending">In preparation</span>
              )}
            </footer>
          </article>
        ))}
      </section>
    </div>
  );
}
