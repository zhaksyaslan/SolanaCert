"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { useClient } from "@solana/react";
import { usePathname } from "next/navigation";

import type { AppClient } from "../providers";
import { SignInScreen } from "./sign-in-screen";
import { SiteHeader } from "./site-header";

const subscribeToHydration = () => () => undefined;

export function ApplicationShell({ children }: { children: ReactNode }) {
  const client = useClient<AppClient>();
  const connected = useConnectedWallet(client);
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );

  if (pathname.startsWith("/certificate/")) {
    return <>{children}</>;
  }

  if (!hydrated || !connected) {
    return <SignInScreen ready={hydrated} />;
  }

  return (
    <div className="portal-shell">
      <SiteHeader />
      <main className="portal-main">{children}</main>
      <footer className="site-footer page-shell">
        <p>© {new Date().getFullYear()} SolanaCert</p>
        <p>Superteam Demo</p>
      </footer>
    </div>
  );
}
