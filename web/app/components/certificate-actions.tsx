"use client";

import { useState } from "react";

import {
  getCertificateExplorerUrl,
  getTransactionExplorerUrl,
} from "../lib/certificate-config";

export function CertificateActions({
  certificateAddress,
  transactionSignature,
}: {
  certificateAddress: string;
  transactionSignature: string | null;
}) {
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="onchain-certificate-actions">
      <button type="button" onClick={() => void copyLink()}>
        {copied ? "Link copied" : "Copy Certificate Link"}
      </button>
      <a
        href={getCertificateExplorerUrl(certificateAddress)}
        target="_blank"
        rel="noreferrer"
        aria-label="View certificate on Solana Explorer"
      >
        Certificate Account <span aria-hidden="true">Explorer ↗</span>
      </a>
      {transactionSignature ? (
        <a
          href={getTransactionExplorerUrl(transactionSignature)}
          target="_blank"
          rel="noreferrer"
          aria-label="View transaction on Solana Explorer"
        >
          Issuing Transaction <span aria-hidden="true">Explorer ↗</span>
        </a>
      ) : null}
    </div>
  );
}
