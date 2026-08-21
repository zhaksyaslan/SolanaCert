"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { WalletConnectButton } from "./wallet-connect-button";

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="site-header-inner page-shell">
        <Link className="portal-brand" href="/" aria-label="SolanaCert home">
          <Image
            className="brand-logo brand-logo-header"
            src="/superteam-logo.svg"
            alt="Superteam KZ"
            width={252}
            height={49}
            priority
          />
          <span className="brand-divider" aria-hidden="true" />
          <span>SolanaCert</span>
        </Link>

        <nav className="primary-nav" aria-label="Primary navigation">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>Tests</Link>
          <Link href="/certificates" aria-current={pathname === "/certificates" ? "page" : undefined}>
            Certificates
          </Link>
        </nav>

        <WalletConnectButton />
      </div>
    </header>
  );
}
