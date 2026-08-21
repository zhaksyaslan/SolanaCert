# SolanaCert

SolanaCert is a platform for certifying any skill on Solana.

Trusted communities, educational organizations, companies, and professional groups can assess candidates and issue certificates linked to their wallets. Anyone can independently verify who issued a certificate, who received it, when it was issued, and which result it represents.

The certificate's value comes from the issuer's reputation. Solana does not decide whether a person has a skill; it proves that a known issuer authorized the certificate and that the recorded data has not been silently replaced in a private database.

## Why Solana

- **Verifiable issuer:** issuance requires the configured authority's signature.
- **Public verification:** employers and applications can read the certificate without access to a private database.
- **Wallet identity:** a certificate is permanently linked to the candidate's public wallet address.
- **Portable credentials:** any Solana-compatible application can verify the same account.
- **Transparent history:** the issuing transaction and certificate account are independently inspectable.
- **Deterministic accounts:** PDA derivation makes duplicate issuance rules enforceable by the program.

The on-chain model is skill-agnostic: a certificate stores a generic certification identifier, score, issue date, and result hash. The current MVP uses a Golang exam as its first certification template.

## Installation

### Prerequisites

- Node.js `20.18+`
- npm
- Rust `1.89.0` via the repository toolchain file
- Solana CLI
- Anchor CLI `1.1.2`
- A funded Devnet issuer wallet matching the configured issuer authority
- A camera and a browser supporting `getUserMedia`, Web Workers, and WebAssembly

### Setup

```bash
git clone git@github.com:zhaksyaslan/SolanaCert.git
cd SolanaCert
npm --prefix web install
cp web/.env.example web/.env.local
```

Configure `web/.env.local`:

```dotenv
NEXT_PUBLIC_EXAM_FEE_RECEIVER=<DEVNET_FEE_RECEIVER_ADDRESS>
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_SOLANACERT_PROGRAM_ID=dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG

# Absolute path to the server-only issuer keypair file.
ISSUER_KEYPAIR_PATH=/absolute/path/to/issuer-keypair.json

# Optional server-only RPC override.
SOLANA_DEVNET_RPC_URL=
```

Start the application:

```bash
npm --prefix web run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Camera and MediaPipe

No separate MediaPipe installation is required. `npm --prefix web install` installs `@mediapipe/tasks-vision`, while the face landmark model and WASM runtime are included under `web/public/mediapipe`.

The assessment cannot start until camera initialization succeeds:

1. Open the application on `localhost` or over HTTPS.
2. Allow camera access when the browser requests it.
3. Keep the camera available for the entire assessment.

If permission is denied, no camera exists, or MediaPipe cannot initialize, the application returns to the preparation screen and displays the error.

### Environment variables

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_EXAM_FEE_RECEIVER` | Browser and server | Yes | Public wallet address receiving the exam fee |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Browser | Yes | Public RPC endpoint used by the frontend |
| `NEXT_PUBLIC_SOLANACERT_PROGRAM_ID` | Browser and server | Yes | Public deployed program address |
| `ISSUER_KEYPAIR_PATH` | Server only | Yes for issuance | Absolute path to the issuer's secret keypair file |
| `SOLANA_DEVNET_RPC_URL` | Server only | No | Private or rate-limited RPC override |

Wallet addresses, RPC URLs without credentials, and the Program ID are public. The issuer keypair is secret. Never place a private key in a `NEXT_PUBLIC_*` variable or commit it to Git.

## How it works

```mermaid
flowchart LR
    W["Candidate wallet"] --> UI["Assessment application"]
    C["Camera"] -->|"Local integrity analysis"| UI
    UI --> API["Assessment server"]
    API -->|"Verify payment"| RPC["Solana RPC"]
    API --> E["Grade and validate attempt"]
    E -->|"Valid passing result"| S["Authorized issuer"]
    S -->|"Issue transaction"| P["SolanaCert program"]
    P --> A["Certificate PDA"]
    V["Employer or verifier"] -->|"Read without wallet connection"| A
```

### Candidate flow

1. The candidate connects a Solana wallet.
2. The candidate pays the certification fee.
3. The server confirms the payment on Solana and opens the assessment.
4. The candidate completes the exam while the client records integrity events.
5. The server grades the answers and validates the attempt.
6. A valid passing result is sent for on-chain issuance.
7. The candidate receives a public certificate URL.

### Issuance flow

1. The server creates a deterministic hash of the exam result.
2. The certificate PDA is derived from the certification, candidate wallet, and result hash.
3. The configured issuer signs the issuance transaction.
4. The Solana program verifies the issuer, minimum score, and PDA seeds.
5. The program creates the certificate account and records the Solana clock timestamp.

### Verification flow

1. A verifier opens `/certificate/<CERTIFICATE_ACCOUNT_ADDRESS>` or Solana Explorer.
2. The application fetches the account directly from Solana.
3. It verifies the account owner and decodes the certificate fields.
4. The verifier sees the candidate, issuer, certification, score, issue date, result hash, and revocation state.

No wallet connection or approval from SolanaCert is required to verify an issued certificate.

## Current MVP

The platform model supports arbitrary skills and issuers. The included implementation currently provides:

| Property | Current value |
| --- | --- |
| Network | Solana Devnet |
| Certification template | Golang assessment |
| Questions | `10` |
| Duration | `10 minutes` |
| Passing score | `80%` |
| Exam fee | `0.01 SOL` on Devnet |
| Issuer model | One configured authority |

Camera video is processed locally with MediaPipe and is not uploaded. Only derived integrity events are submitted with the exam attempt.

## On-chain program

| Property | Value |
| --- | --- |
| Network | Solana Devnet |
| Program ID | [`dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG`](https://explorer.solana.com/address/dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG?cluster=devnet) |
| Issuer authority | `738Q2sRD2Tf7cVFfhFRueoPCsLF7wTGcbivdgpVEYVmK` |
| Framework | Anchor `1.1.2` |
| Minimum score | `80` |

The current `issue_certificate_attempt` instruction derives each certificate PDA from:

```text
"certificate_attempt"
+ certification_id
+ candidate_wallet
+ exam_result_hash
```

Including `exam_result_hash` allows separate exam attempts to produce separate certificate addresses while preventing the same result from being issued twice.

Each certificate account stores:

| Field | Type | Meaning |
| --- | --- | --- |
| `candidate_wallet` | `Pubkey` | Certificate owner |
| `issuer_wallet` | `Pubkey` | Authority that issued it |
| `certification_id` | `[u8; 32]` | Certification identifier |
| `score` | `u8` | Original exam score |
| `issued_at` | `i64` | Solana clock timestamp |
| `exam_result_hash` | `[u8; 32]` | Hash binding the certificate to the result |
| `revoked` | `bool` | Revocation state; initialized to `false` |

The program still exposes the legacy `issue_certificate` instruction for the earlier one-certificate-per-candidate derivation.

## Exam integrity policy

Integrity events do not reduce the exam score. The certificate always contains the original server-calculated score. An invalid attempt simply cannot receive a certificate.

### Browser presence

Alt+Tab, tab switching, and window blur are combined into `AWAY_FROM_EXAM`:

- First and second exits consume warnings.
- The third exit invalidates the attempt.
- `15` cumulative seconds away also invalidates the attempt.

### Camera

- Head turns are recorded immediately.
- A missing face is recorded after `3` seconds.
- The third serious camera event invalidates the attempt.
- `15` cumulative seconds without a detected face also invalidates the attempt.

The UI shows the rules and separate browser/camera life meters before and during the exam.

## Repository layout

```text
.
├── Anchor.toml                         # Anchor workspace and Devnet configuration
├── Cargo.toml                          # Rust workspace
├── programs/solana-mvp/               # Anchor program and LiteSVM tests
└── web/
    ├── app/api/                        # Server-side payment, exam, and issuance routes
    ├── app/components/                 # Assessment and wallet UI
    ├── app/generated/solana_mvp/       # Generated Codama client
    ├── app/lib/                        # Exam, integrity, Solana, and server modules
    ├── codama.json                     # Client generation configuration
    └── .env.example                    # Environment template
```

## Development commands

Run Rust tests:

```bash
cargo test
```

Build the Anchor program without replacing the configured Program ID:

```bash
NO_DNA=1 anchor build --ignore-keys
```

Run web tests, linting, and the production build:

```bash
npm --prefix web test
npm --prefix web run lint
npm --prefix web run build
```

Regenerate the TypeScript client after changing the program interface:

```bash
cd web
npx codama run js --config codama.json
```

Commit generated client changes together with the Rust interface change.

## Devnet program operations

Inspect the deployed program without changing network state:

```bash
NO_DNA=1 solana program show \
  dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG \
  --url devnet
```

Build before an upgrade:

```bash
NO_DNA=1 anchor build --ignore-keys
```

Upgrade the existing Devnet program only after reviewing and testing the binary:

```bash
NO_DNA=1 solana program deploy \
  target/deploy/solana_mvp.so \
  --program-id dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG \
  --upgrade-authority "$ISSUER_KEYPAIR_PATH" \
  --keypair "$ISSUER_KEYPAIR_PATH" \
  --url devnet \
  --commitment confirmed
```

This command sends a transaction and changes the deployed program. The supplied keypair must control the program's upgrade authority.

Do not use `target/deploy/solana_mvp-keypair.json` to replace the existing Program ID. The repository source and Devnet deployment intentionally use the fixed address shown above.

## Certificate verification

After a successful issuance, the application redirects to:

```text
/certificate/<CERTIFICATE_ACCOUNT_ADDRESS>
```

The page reads and decodes the certificate account directly from Devnet. The same account can be inspected independently in Solana Explorer:

```text
https://explorer.solana.com/address/<CERTIFICATE_ACCOUNT_ADDRESS>?cluster=devnet
```

The issuing transaction is separate from the certificate account:

- The transaction is the immutable execution record that created the certificate.
- The certificate account is the current on-chain data created by that transaction.
- The Program ID identifies the executable code that validated the issuance.

## Security notes

- Keep the issuer keypair outside the repository and restrict its filesystem permissions.
- Use a dedicated Devnet issuer; do not reuse a personal or Mainnet wallet.
- Keep authenticated RPC URLs in `SOLANA_DEVNET_RPC_URL`, never in a public variable.
- Treat browser integrity signals as evidence, not as tamper-proof remote proctoring.
- Validate all certificate data from the account owner and expected Program ID.
- Review and test every Rust change before upgrading the deployed program.

## MVP limitations

- Devnet only; payments have no real-world value.
- Payment state is stored on the local filesystem under `web/.data`.
- Filesystem payment state is unsuitable for multi-instance or serverless production deployments.
- Integrity events originate in the browser and can be manipulated by a hostile client.
- The issuer uses a file-based server keypair rather than a managed signer or HSM.
- The current program initializes `revoked`, but does not expose a revocation instruction.
- The assessment currently targets a single Golang certification.

No license has been declared for this repository.
