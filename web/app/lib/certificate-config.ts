import { address } from "@solana/kit";

import { SOLANA_MVP_PROGRAM_ADDRESS } from "../generated/solana_mvp";

export const GOLANG_CERTIFICATION_ID = "golang-developer-v1";
export const GOLANG_CERTIFICATION_NAME = "Golang Developer";
export const CERTIFICATE_ISSUER_NAME = "Superteam Demo";
export const CERTIFICATE_NETWORK = "Solana Devnet";
export const CERTIFICATE_ISSUER_ADDRESS = address(
  "738Q2sRD2Tf7cVFfhFRueoPCsLF7wTGcbivdgpVEYVmK",
);
export const SOLANACERT_PROGRAM_ADDRESS = address(
  process.env.NEXT_PUBLIC_SOLANACERT_PROGRAM_ID ?? SOLANA_MVP_PROGRAM_ADDRESS,
);

export const GOLANG_CERTIFICATION_ID_BYTES = new Uint8Array([
  185, 87, 167, 9, 222, 53, 169, 55,
  191, 14, 204, 122, 141, 138, 51, 17,
  105, 68, 88, 212, 123, 53, 124, 71,
  151, 91, 148, 55, 242, 83, 55, 12,
]);

export type PublicCertificate = {
  candidateWallet: string;
  certificateAddress: string;
  certificationId: typeof GOLANG_CERTIFICATION_ID;
  certificationName: typeof GOLANG_CERTIFICATION_NAME;
  issuedAt: number;
  issuerName: typeof CERTIFICATE_ISSUER_NAME;
  issuerWallet: string;
  network: typeof CERTIFICATE_NETWORK;
  revoked: boolean;
  score: number;
  status: "VERIFIED" | "REVOKED";
  transactionSignature: string | null;
};

export function bytesEqual(left: ArrayLike<number>, right: ArrayLike<number>) {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

export function getCertificateExplorerUrl(certificateAddress: string) {
  return `https://explorer.solana.com/address/${certificateAddress}?cluster=devnet`;
}

export function getTransactionExplorerUrl(transactionSignature: string) {
  return `https://explorer.solana.com/tx/${transactionSignature}?cluster=devnet`;
}
