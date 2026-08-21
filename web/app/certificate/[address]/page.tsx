import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CertificateActions } from "../../components/certificate-actions";
import type { PublicCertificate } from "../../lib/certificate-config";
import { CertificateReadError, readCertificate } from "../../lib/server/certificate-reader";

export const metadata: Metadata = {
  title: "Verified certificate",
  description: "A professional skill certificate verified directly on Solana Devnet.",
};

function truncate(value: string) {
  return `${value.slice(0, 8)}…${value.slice(-8)}`;
}

function formatIssueDate(timestamp: number) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(timestamp * 1_000));
}

function CertificateDocument({ certificate }: { certificate: PublicCertificate }) {
  const issuedDate = formatIssueDate(certificate.issuedAt);
  return (
    <article className={`onchain-certificate${certificate.revoked ? " onchain-certificate-revoked" : ""}`}>
      <div className="onchain-certificate-inner">
        <header className="onchain-certificate-brand">
          <div>
            <Image src="/superteam-logo.svg" alt="Superteam KZ" width={252} height={49} priority />
            <span>SOLANACERT</span>
          </div>
          <span className="certificate-verified-badge">{certificate.status}</span>
        </header>

        <div className="onchain-certificate-body">
          <p>Certificate of Skill</p>
          <h1>Golang<br />Developer</h1>
          <div className="onchain-certificate-award">
            <span>Awarded to</span>
            <strong className="mono">{truncate(certificate.candidateWallet)}</strong>
          </div>
          <dl>
            <div><dt>Assessment Score</dt><dd>{certificate.score}%</dd></div>
            <div><dt>Issued by</dt><dd>{certificate.issuerName}</dd></div>
            <div><dt>Issued</dt><dd>{issuedDate}</dd></div>
          </dl>
        </div>

        <footer className="onchain-certificate-footer">
          <span className="onchain-seal" aria-hidden="true">SC</span>
          <div><strong>{certificate.status} ON SOLANA</strong><span>Solana Devnet</span></div>
          <span className="mono">{truncate(certificate.certificateAddress)}</span>
        </footer>
      </div>
    </article>
  );
}

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  let certificate: PublicCertificate;

  try {
    certificate = await readCertificate(address);
  } catch (error) {
    const message = error instanceof CertificateReadError
      ? error.message
      : "Certificate verification is temporarily unavailable.";
    return (
      <main className="public-certificate-page certificate-unavailable">
        <Link className="public-certificate-wordmark" href="/">SolanaCert</Link>
        <section>
          <span>NOT VERIFIED</span>
          <h1>Certificate unavailable</h1>
          <p>{message}</p>
        </section>
      </main>
    );
  }

  const rows = [
    ["Candidate wallet", certificate.candidateWallet],
    ["Issuer wallet", certificate.issuerWallet],
    ["Certification", certificate.certificationName],
    ["Score", `${certificate.score}%`],
    ["Issued date", formatIssueDate(certificate.issuedAt)],
    ["Status", certificate.status],
    ["Certificate PDA", certificate.certificateAddress],
    ["Network", certificate.network],
    ["Transaction signature", certificate.transactionSignature ?? "Unavailable"],
  ] as const;

  return (
    <div className="public-certificate-page">
      <header className="public-certificate-header">
        <Link className="public-certificate-wordmark" href="/">SolanaCert</Link>
        <span>Public verification</span>
      </header>
      <main className="public-certificate-main">
        <CertificateDocument certificate={certificate} />
        <section className="certificate-verification-panel" aria-labelledby="verification-title">
          <div className="certificate-verification-heading">
            <div>
              <span className={`verification-status ${certificate.revoked ? "is-revoked" : ""}`}>
                {certificate.status}
              </span>
              <h2 id="verification-title">On-chain verification</h2>
            </div>
            <p>Read directly from Solana Devnet.</p>
          </div>
          <dl className="certificate-verification-details">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={label.includes("wallet") || label.includes("PDA") || label.includes("signature") ? "mono" : undefined}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <CertificateActions
            certificateAddress={certificate.certificateAddress}
            transactionSignature={certificate.transactionSignature}
          />
        </section>
      </main>
    </div>
  );
}
