import Image from "next/image";

import { SignInWalletControl } from "./wallet-connect-button";

export function SignInScreen({ ready }: { ready: boolean }) {
  return (
    <main className="home-login home-login-soft home-login-clean">
      <div className="home-stage">
        <section className="home-brand-panel">
          <Image
            className="home-superteam-logo"
            src="/superteam-logo.svg"
            alt="Superteam KZ"
            width={252}
            height={49}
            priority
          />
          <h1>Prove your skill.</h1>
        </section>

        <section className="home-auth-card">
          <h2>Sign in to continue</h2>
          <p>Choose any compatible Solana wallet.</p>

          <SignInWalletControl ready={ready} />
        </section>
      </div>
    </main>
  );
}
