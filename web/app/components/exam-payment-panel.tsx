"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { getTransferSolInstruction } from "@solana-program/system";
import { address, sol, solToLamports } from "@solana/kit";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { useAction, useClient } from "@solana/react";

import { EXAM_FEE_SOL } from "../lib/exam-config";
import { saveExamSession } from "../lib/exam-session";
import { getPaymentErrorMessage } from "../lib/payment-errors";
import type { AppClient } from "../providers";

function truncate(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-6)}`;
}

export type ExamPaymentCompletion = {
  signature: string;
  verifiedAt: number;
  walletAddress: string;
};

export function ExamPaymentPanel({
  actionLabel = "Pay 0.01 SOL & Start",
  onPaymentComplete,
}: {
  actionLabel?: string;
  onPaymentComplete?: (completion: ExamPaymentCompletion) => void;
}) {
  const client = useClient<AppClient>();
  const connected = useConnectedWallet(client);
  const router = useRouter();
  const completedSignatureRef = useRef<string | null>(null);
  const receiverValue = process.env.NEXT_PUBLIC_EXAM_FEE_RECEIVER;
  const receiver = useMemo(() => {
    if (!receiverValue) return null;
    try {
      return address(receiverValue);
    } catch {
      return null;
    }
  }, [receiverValue]);

  const payment = useAction(async (signal: AbortSignal) => {
    if (!connected) throw new Error("Connect a wallet before paying.");
    if (!receiver) throw new Error("Payment receiver is not configured.");

    const instruction = getTransferSolInstruction({
      amount: solToLamports(sol(EXAM_FEE_SOL)),
      destination: receiver,
      source: client.payer,
    });
    const result = await client.sendTransaction([instruction], { abortSignal: signal });
    const signature = String(result.context.signature);
    const walletAddress = String(connected.account.address);
    const verification = await fetch("/api/payment/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signature, walletAddress }),
      signal,
    });
    const body = await verification.json() as { error?: string };
    if (!verification.ok) throw new Error(body.error ?? "Payment verification failed.");

    return { signature, walletAddress };
  });

  useEffect(() => {
    if (!payment.data || completedSignatureRef.current === payment.data.signature) return;

    completedSignatureRef.current = payment.data.signature;
    const completion = {
      ...payment.data,
      verifiedAt: Date.now(),
    };

    saveExamSession({
      answers: {},
      currentQuestion: 0,
      integrityEvents: [],
      paymentTransaction: completion.signature,
      verifiedAt: completion.verifiedAt,
      walletAddress: completion.walletAddress,
    });

    if (onPaymentComplete) {
      onPaymentComplete(completion);
      return;
    }

    router.push("/exam/golang");
  }, [onPaymentComplete, payment.data, router]);

  const walletAddress = connected ? String(connected.account.address) : "";

  return (
    <div className="exam-payment-panel">
      <dl className="payment-summary">
        <div><dt>Amount</dt><dd className="mono">0.01 SOL</dd></div>
        <div><dt>Network</dt><dd>Solana Devnet</dd></div>
        <div><dt>From</dt><dd className="mono">{walletAddress ? truncate(walletAddress) : "Not connected"}</dd></div>
        <div><dt>Receiver</dt><dd className="mono">{receiver ? truncate(String(receiver)) : "Not configured"}</dd></div>
      </dl>

      <button
        className="primary-button primary-button-wide payment-button"
        type="button"
        disabled={!connected || !receiver || payment.isRunning}
        onClick={() => payment.dispatch()}
      >
        {payment.isRunning ? "Confirming payment…" : actionLabel}
      </button>

      <p className="payment-note">The transaction is simulated, confirmed, and verified on Devnet.</p>
      {payment.error ? <p className="payment-error" role="alert">{getPaymentErrorMessage(payment.error)}</p> : null}
    </div>
  );
}
