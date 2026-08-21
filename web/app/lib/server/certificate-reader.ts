import "server-only";

import { address, type Address, type ReadonlyUint8Array } from "@solana/kit";

import {
  CERTIFICATE_DISCRIMINATOR,
  findCertificateAttemptPda,
  findCertificatePda,
  getCertificateDecoder,
  getCertificateSize,
} from "../../generated/solana_mvp";
import {
  bytesEqual,
  CERTIFICATE_ISSUER_ADDRESS,
  CERTIFICATE_ISSUER_NAME,
  CERTIFICATE_NETWORK,
  GOLANG_CERTIFICATION_ID,
  GOLANG_CERTIFICATION_ID_BYTES,
  GOLANG_CERTIFICATION_NAME,
  SOLANACERT_PROGRAM_ADDRESS,
  type PublicCertificate,
} from "../certificate-config";
import { assertDevnetRpc, getDevnetRpcUrl, rpcRequest } from "./devnet-rpc";

type RpcAccountInfo = {
  data: [string, "base64"];
  executable: boolean;
  owner: string;
  space: number;
};

type RpcSignatureInfo = {
  err: unknown;
  signature: string;
};

type RpcProgramAccount = {
  account: RpcAccountInfo;
  pubkey: string;
};

const BASE58_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;

export class CertificateReadError extends Error {
  constructor(message: string, readonly code: "INVALID" | "NOT_FOUND" | "UNVERIFIED") {
    super(message);
    this.name = "CertificateReadError";
  }
}

function parseAddress(value: string, label: string) {
  try {
    return address(value);
  } catch {
    throw new CertificateReadError(`${label} is not a valid Solana address.`, "INVALID");
  }
}

async function findIssueTransaction(rpcUrl: string, certificateAddress: Address) {
  const signatures = await rpcRequest<RpcSignatureInfo[]>(rpcUrl, "getSignaturesForAddress", [
    certificateAddress,
    { commitment: "confirmed", limit: 1_000 },
  ]);
  const oldestSuccessful = signatures.filter((entry) => (
    entry
    && entry.err === null
    && typeof entry.signature === "string"
    && BASE58_SIGNATURE.test(entry.signature)
  )).at(-1);
  return oldestSuccessful?.signature ?? null;
}

async function decodeCertificateAccount(
  rpcUrl: string,
  certificateAddress: Address,
  account: RpcAccountInfo,
): Promise<PublicCertificate> {
  if (
    !Array.isArray(account.data)
    || account.data.length !== 2
    || typeof account.data[0] !== "string"
    || account.data[1] !== "base64"
    || typeof account.owner !== "string"
    || typeof account.space !== "number"
    || typeof account.executable !== "boolean"
    || account.executable
    || account.owner !== SOLANACERT_PROGRAM_ADDRESS
    || account.space !== getCertificateSize()
  ) {
    throw new CertificateReadError("Account is not a SolanaCert certificate.", "UNVERIFIED");
  }

  const bytes = Uint8Array.from(Buffer.from(account.data[0], "base64"));
  if (
    bytes.length !== getCertificateSize()
    || !bytesEqual(bytes.slice(0, 8), CERTIFICATE_DISCRIMINATOR)
  ) {
    throw new CertificateReadError("Certificate account data is invalid.", "UNVERIFIED");
  }

  const decoded = getCertificateDecoder().decode(bytes);
  if (
    !bytesEqual(decoded.certificationId, GOLANG_CERTIFICATION_ID_BYTES)
    || decoded.issuerWallet !== CERTIFICATE_ISSUER_ADDRESS
    || decoded.score < 80
    || decoded.score > 100
  ) {
    throw new CertificateReadError("Certificate fields failed verification.", "UNVERIFIED");
  }

  const [[legacyAddress], [attemptAddress]] = await Promise.all([
    findCertificatePda({
      candidateWallet: decoded.candidateWallet,
      certificationId: decoded.certificationId,
    }, { programAddress: SOLANACERT_PROGRAM_ADDRESS }),
    findCertificateAttemptPda({
      candidateWallet: decoded.candidateWallet,
      certificationId: decoded.certificationId,
      examResultHash: decoded.examResultHash,
    }, { programAddress: SOLANACERT_PROGRAM_ADDRESS }),
  ]);
  if (certificateAddress !== legacyAddress && certificateAddress !== attemptAddress) {
    throw new CertificateReadError("Certificate PDA derivation does not match.", "UNVERIFIED");
  }

  const issuedAt = Number(decoded.issuedAt);
  if (!Number.isSafeInteger(issuedAt) || issuedAt < 0) {
    throw new CertificateReadError("Certificate issue timestamp is invalid.", "UNVERIFIED");
  }

  return {
    candidateWallet: decoded.candidateWallet,
    certificateAddress,
    certificationId: GOLANG_CERTIFICATION_ID,
    certificationName: GOLANG_CERTIFICATION_NAME,
    issuedAt,
    issuerName: CERTIFICATE_ISSUER_NAME,
    issuerWallet: decoded.issuerWallet,
    network: CERTIFICATE_NETWORK,
    revoked: decoded.revoked,
    score: decoded.score,
    status: decoded.revoked ? "REVOKED" : "VERIFIED",
    transactionSignature: await findIssueTransaction(rpcUrl, certificateAddress),
  };
}

export async function readCertificate(certificateAddressValue: string): Promise<PublicCertificate> {
  const certificateAddress = parseAddress(certificateAddressValue, "Certificate address");
  const rpcUrl = getDevnetRpcUrl();
  await assertDevnetRpc(rpcUrl);

  const account = await rpcRequest<{ value: RpcAccountInfo | null }>(rpcUrl, "getAccountInfo", [
    certificateAddress,
    { commitment: "confirmed", encoding: "base64" },
  ]);

  if (!account.value) {
    throw new CertificateReadError("Certificate account was not found on Solana Devnet.", "NOT_FOUND");
  }
  return decodeCertificateAccount(rpcUrl, certificateAddress, account.value);
}

export async function findGolangCertificate(candidateWalletValue: string) {
  const candidateWallet = parseAddress(candidateWalletValue, "Candidate wallet");
  const [certificateAddress] = await findCertificatePda({
    candidateWallet,
    certificationId: GOLANG_CERTIFICATION_ID_BYTES,
  }, { programAddress: SOLANACERT_PROGRAM_ADDRESS });

  try {
    return await readCertificate(certificateAddress);
  } catch (error) {
    if (error instanceof CertificateReadError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

export async function findGolangCertificateAttempt(
  candidateWalletValue: string,
  examResultHash: ReadonlyUint8Array,
) {
  const candidateWallet = parseAddress(candidateWalletValue, "Candidate wallet");
  const [certificateAddress] = await findCertificateAttemptPda({
    candidateWallet,
    certificationId: GOLANG_CERTIFICATION_ID_BYTES,
    examResultHash,
  }, { programAddress: SOLANACERT_PROGRAM_ADDRESS });

  try {
    return await readCertificate(certificateAddress);
  } catch (error) {
    if (error instanceof CertificateReadError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

export async function findGolangCertificates(candidateWalletValue: string) {
  const candidateWallet = parseAddress(candidateWalletValue, "Candidate wallet");
  const rpcUrl = getDevnetRpcUrl();
  await assertDevnetRpc(rpcUrl);

  const accounts = await rpcRequest<RpcProgramAccount[]>(rpcUrl, "getProgramAccounts", [
    SOLANACERT_PROGRAM_ADDRESS,
    {
      commitment: "confirmed",
      encoding: "base64",
      filters: [
        { dataSize: getCertificateSize() },
        { memcmp: { bytes: candidateWallet, offset: 8 } },
      ],
    },
  ]);
  const decoded = await Promise.allSettled(accounts.map((entry) => (
    decodeCertificateAccount(
      rpcUrl,
      parseAddress(entry.pubkey, "Certificate address"),
      entry.account,
    )
  )));

  return decoded
    .filter((entry): entry is PromiseFulfilledResult<PublicCertificate> => entry.status === "fulfilled")
    .map((entry) => entry.value)
    .sort((left, right) => right.issuedAt - left.issuedAt
      || right.certificateAddress.localeCompare(left.certificateAddress));
}
