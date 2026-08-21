"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { useClient } from "@solana/react";

import type { PublicCertificate } from "../lib/certificate-config";
import type { AppClient } from "../providers";

function truncate(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-6)}`;
}

function formatIssueDate(timestamp: number) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(timestamp * 1_000));
}

function responseError(body: unknown) {
  return body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
    ? (body as { error: string }).error
    : "Certificates could not be loaded.";
}

export default function CertificatesPage() {
  const client = useClient<AppClient>();
  const connected = useConnectedWallet(client);
  const walletAddress = connected ? String(connected.account.address) : "";
  const [certificates, setCertificates] = useState<PublicCertificate[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!walletAddress) return;
    const controller = new AbortController();

    async function loadCertificates() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          `/api/certificate/list?candidateWallet=${encodeURIComponent(walletAddress)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(responseError(body));
        if (!body || typeof body !== "object" || !Array.isArray((body as { certificates?: unknown }).certificates)) {
          throw new Error("Certificate response is invalid.");
        }
        setCertificates((body as { certificates: PublicCertificate[] }).certificates);
      } catch (loadError) {
        if ((loadError as { name?: string }).name !== "AbortError") {
          setError(loadError instanceof Error ? loadError.message : "Certificates could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCertificates();
    return () => controller.abort();
  }, [walletAddress]);

  return (
    <div className="wallet-certificates-page page-shell">
      <header className="soft-page-header wallet-certificates-header">
        <div>
          <h1>Your certificates</h1>
          <p>Credentials issued to this wallet.</p>
        </div>
        {walletAddress ? <span className="wallet-certificates-address mono">{truncate(walletAddress)}</span> : null}
      </header>

      {loading ? <section className="certificates-status">Reading Solana Devnet…</section> : null}
      {!loading && error ? <section className="certificates-status certificates-status-error">{error}</section> : null}
      {!loading && !error && certificates.length === 0 ? (
        <section className="certificates-empty" aria-label="No certificates">
          <div className="certificates-empty-content">
            <span className="certificates-empty-mark" aria-hidden="true">SC</span>
            <h2>No certificates yet</h2>
            <p>Pass your first test to add a verified credential to this wallet.</p>
            <Link href="/">Browse tests <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      ) : null}
      {!loading && !error && certificates.length > 0 ? (
        <section className="wallet-certificate-list" aria-label="Issued certificates">
          {certificates.map((certificate) => (
            <article className="wallet-certificate-card" key={certificate.certificateAddress}>
              <div className="wallet-certificate-mark" aria-hidden="true">GO</div>
              <div className="wallet-certificate-copy">
                <span className={certificate.revoked ? "is-revoked" : ""}>{certificate.status}</span>
                <h2>{certificate.certificationName}</h2>
                <dl>
                  <div><dt>Score</dt><dd>{certificate.score}%</dd></div>
                  <div><dt>Issued</dt><dd>{formatIssueDate(certificate.issuedAt)}</dd></div>
                </dl>
              </div>
              <Link
                href={`/certificate/${certificate.certificateAddress}`}
                aria-label={`View ${certificate.certificationName} certificate`}
              >
                View
              </Link>
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}
