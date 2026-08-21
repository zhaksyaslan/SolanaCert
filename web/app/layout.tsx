import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ApplicationShell } from "./components/application-shell";
import Providers from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SolanaCert — Verifiable professional credentials",
    template: "%s — SolanaCert",
  },
  description:
    "Professional skill assessments and wallet-linked credentials verified on Solana.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Providers>
          <ApplicationShell>{children}</ApplicationShell>
        </Providers>
      </body>
    </html>
  );
}
