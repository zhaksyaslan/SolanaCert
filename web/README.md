# SolanaCert MVP

## Environment

Copy `.env.example` to `.env.local` and configure:

```dotenv
NEXT_PUBLIC_EXAM_FEE_RECEIVER=<DEVNET_FEE_RECEIVER>
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_SOLANACERT_PROGRAM_ID=dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG
SOLANA_DEVNET_RPC_URL=https://api.devnet.solana.com
ISSUER_KEYPAIR_PATH=/absolute/path/to/issuer-keypair.json
```

The issuer keypair must have public key `738Q2sRD2Tf7cVFfhFRueoPCsLF7wTGcbivdgpVEYVmK`.
Never place a keypair in the repository or expose it through a `NEXT_PUBLIC_` variable.

## Local run

```bash
cd /Users/aslan/_dev/_solana/solana-mvp/web
npm install
npm run dev
```

## Program build and tests

```bash
cd /Users/aslan/_dev/_solana/solana-mvp
NO_DNA=1 anchor build --ignore-keys
NO_DNA=1 anchor test --skip-build --skip-deploy
cd web && npx codama run js --config codama.json
```

`anchor build` may create `target/deploy/solana_mvp-keypair.json`; it is not used for this existing program upgrade and must not be committed.

## Devnet deployment

Review the program ID, upgrade authority, cluster, and fee payer before running:

```bash
solana program deploy \
  /Users/aslan/_dev/_solana/solana-mvp/target/deploy/solana_mvp.so \
  --program-id dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG \
  --upgrade-authority "$ISSUER_KEYPAIR_PATH" \
  --keypair "$ISSUER_KEYPAIR_PATH" \
  --url devnet \
  --commitment confirmed
```

## Demo flow

Connect wallet → Golang Developer → pay 0.01 Devnet SOL → complete assessment → PASS → backend verifies stored result → issuer creates Certificate PDA → open `/certificate/<PDA>` without a wallet.
