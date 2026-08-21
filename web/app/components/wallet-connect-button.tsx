"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { UiWallet } from "@wallet-standard/ui-core";
import {
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useWallets,
  useWalletStatus,
} from "@solana/kit-plugin-wallet/react";
import { address, formatDecimalFixedPoint, lamportsToSol } from "@solana/kit";
import { useClient, useRequest } from "@solana/react";

import type { AppClient } from "../providers";

const solFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
  minimumFractionDigits: 0,
});

function truncate(value: string) {
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function WalletOptionIcon({ wallet, fallback }: { wallet?: UiWallet; fallback: string }) {
  if (wallet) {
    return (
      <Image
        className="wallet-option-icon"
        src={wallet.icon}
        alt=""
        width={32}
        height={32}
        unoptimized
      />
    );
  }

  return <span className="wallet-option-icon wallet-option-fallback">{fallback}</span>;
}

export function SignInWalletControl({ ready }: { ready: boolean }) {
  const client = useClient<AppClient>();
  const wallets = useWallets(client);
  const status = useWalletStatus(client);
  const connect = useConnect(client);
  const [open, setOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const phantomWallet = wallets.find((wallet) => wallet.name.toLowerCase().includes("phantom"));
  const metaMaskWallet = wallets.find((wallet) => wallet.name.toLowerCase().replaceAll(" ", "").includes("metamask"));
  const otherWallets = wallets.filter((wallet) => wallet !== phantomWallet && wallet !== metaMaskWallet);

  const isConnecting = connect.isRunning || status === "connecting";

  const connectWallet = (wallet: UiWallet | undefined) => {
    if (wallet) connect.dispatch(wallet);
  };

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className="sign-in-wallet-control">
      <button
        className="sign-in-wallet-button"
        type="button"
        disabled={!ready || connect.isRunning}
        aria-expanded={open}
        aria-controls="wallet-selection-modal"
        onClick={() => setOpen((value) => !value)}
      >
        <span>{connect.isRunning ? "Connecting…" : "Connect wallet"}</span>
        <span aria-hidden="true">→</span>
      </button>

      {open ? createPortal(
        <div
          className="wallet-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="wallet-modal"
            id="wallet-selection-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
          >
            <header className="wallet-modal-header">
              <h2 id="wallet-modal-title">Choose wallet</h2>
              <button
                type="button"
                aria-label="Close wallet selection"
                onClick={() => setOpen(false)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                >
                  <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </button>
            </header>

            <div className="preferred-wallets">
              <button
                type="button"
                disabled={!phantomWallet || isConnecting}
                onClick={() => connectWallet(phantomWallet)}
              >
                <span className="wallet-option-main">
                  <WalletOptionIcon wallet={phantomWallet} fallback="P" />
                  <span><strong>Phantom</strong>{phantomWallet ? null : <small>Not detected</small>}</span>
                </span>
                <span aria-hidden="true">→</span>
              </button>

              <button
                type="button"
                disabled={!metaMaskWallet || isConnecting}
                onClick={() => connectWallet(metaMaskWallet)}
              >
                <span className="wallet-option-main">
                  <WalletOptionIcon wallet={metaMaskWallet} fallback="M" />
                  <span><strong>MetaMask</strong>{metaMaskWallet ? null : <small>Not detected</small>}</span>
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <button
              className="other-wallets-toggle"
              type="button"
              aria-expanded={otherOpen}
              aria-controls="other-wallet-list"
              onClick={() => setOtherOpen((value) => !value)}
            >
              <span>Other wallets</span>
              <span aria-hidden="true">{otherOpen ? "−" : "+"}</span>
            </button>

            {otherOpen ? (
              <div className="wallet-modal-list" id="other-wallet-list">
                {otherWallets.length === 0 ? (
                  <p className="wallet-empty">No other wallets detected.</p>
                ) : otherWallets.map((wallet) => (
                <button
                  key={wallet.name}
                  type="button"
                  disabled={isConnecting}
                  onClick={() => connectWallet(wallet)}
                >
                  <span className="wallet-option-main">
                    <WalletOptionIcon wallet={wallet} fallback={wallet.name.slice(0, 1)} />
                    <strong>{wallet.name}</strong>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
                ))}
              </div>
            ) : null}

            {connect.error ? (
              <p className="wallet-error" role="alert">
                {connect.error instanceof Error ? connect.error.message : String(connect.error)}
              </p>
            ) : null}
          </section>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export function WalletConnectButton() {
  const client = useClient<AppClient>();
  const connected = useConnectedWallet(client);
  const disconnect = useDisconnect(client);
  const [open, setOpen] = useState(false);
  const walletAddress = connected?.account.address ?? null;
  const balanceSource = useMemo(
    () => walletAddress
      ? client.rpc.getBalance(address(walletAddress), { commitment: "confirmed" })
      : null,
    [client.rpc, walletAddress],
  );
  const balance = useRequest(balanceSource, {
    getAbortSignal: () => AbortSignal.timeout(8_000),
  });
  const balanceLabel = balance.data
    ? `${formatDecimalFixedPoint(solFormatter, lamportsToSol(balance.data.value))} SOL`
    : balance.status === "error"
      ? "Balance unavailable"
      : "Loading balance";

  if (!connected || !walletAddress) {
    return null;
  }

  return (
    <div className="wallet-control">
      <button
        type="button"
        className="wallet-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="network-dot" aria-hidden="true" />
        <span className="mono">{truncate(String(walletAddress))}</span>
        <span className="wallet-balance mono">{balanceLabel}</span>
      </button>

      {open ? (
        <div className="wallet-menu" role="menu">
          <p className="wallet-menu-label">Wallet address</p>
          <p className="wallet-address mono">{String(walletAddress)}</p>
          <dl className="wallet-detail-list">
            <div><dt>Balance</dt><dd className="mono">{balanceLabel}</dd></div>
            <div><dt>Network</dt><dd>Devnet</dd></div>
          </dl>
          {balance.status === "error" ? (
            <button className="inline-action" type="button" onClick={() => balance.refresh()}>
              Retry balance
            </button>
          ) : null}
          <button
            type="button"
            className="disconnect-button"
            disabled={disconnect.isRunning}
            onClick={() => disconnect.dispatch()}
          >
            {disconnect.isRunning ? "Disconnecting…" : "Disconnect"}
          </button>
          {disconnect.error ? (
            <p className="wallet-error" role="alert">
              {disconnect.error instanceof Error ? disconnect.error.message : String(disconnect.error)}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
