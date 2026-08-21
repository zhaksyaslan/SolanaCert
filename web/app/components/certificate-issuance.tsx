"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { GOLANG_CERTIFICATION_ID } from "../lib/certificate-config";

type IssueResponse = {
  certificateAddress: string;
  transactionSignature: string | null;
};

function responseError(body: unknown) {
  return body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
    ? (body as { error: string }).error
    : "Certificate issuance failed.";
}

async function requestCertificate(
  input: { candidateWallet: string; examResultId: string },
  signal: AbortSignal,
) {
  const response = await fetch("/api/certificate/issue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...input,
      certificationId: GOLANG_CERTIFICATION_ID,
    }),
    signal,
  });
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(responseError(body));
  if (
    !body
    || typeof body !== "object"
    || typeof (body as { certificateAddress?: unknown }).certificateAddress !== "string"
  ) {
    throw new Error("Certificate response is invalid.");
  }
  return body as IssueResponse;
}

export function CertificateIssuance({
  candidateWallet,
  examResultId,
}: {
  candidateWallet: string;
  examResultId: string;
}) {
  const [issued, setIssued] = useState<IssueResponse | null>(null);
  const [error, setError] = useState("");
  const [isIssuing, setIsIssuing] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void requestCertificate({ candidateWallet, examResultId }, controller.signal)
      .then(setIssued)
      .catch((issueError: unknown) => {
        if ((issueError as { name?: string }).name !== "AbortError") {
          setError(issueError instanceof Error ? issueError.message : "Certificate issuance failed.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsIssuing(false);
      });
    return () => controller.abort();
  }, [attempt, candidateWallet, examResultId]);

  const retry = () => {
    setIsIssuing(true);
    setError("");
    setAttempt((value) => value + 1);
  };

  if (issued) {
    return (
      <div className="certificate-issuance certificate-issuance-complete">
        <p>Certificate verified on Solana Devnet.</p>
        <Link className="primary-button" href={`/certificate/${issued.certificateAddress}`}>
          View
        </Link>
      </div>
    );
  }

  return (
    <div className="certificate-issuance" aria-live="polite">
      <p>{isIssuing ? "Issuing certificate on Solana Devnet…" : error}</p>
      {!isIssuing && error ? (
        <button className="secondary-button" type="button" onClick={retry}>
          Retry issuance
        </button>
      ) : null}
    </div>
  );
}
