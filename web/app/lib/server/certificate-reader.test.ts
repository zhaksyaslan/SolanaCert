import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  findCertificateAttemptPda,
  findCertificatePda,
  getCertificateEncoder,
  getCertificateSize,
} from "../../generated/solana_mvp";
import {
  CERTIFICATE_ISSUER_ADDRESS,
  GOLANG_CERTIFICATION_ID_BYTES,
  SOLANACERT_PROGRAM_ADDRESS,
} from "../certificate-config";
vi.mock("server-only", () => ({}));

let readCertificate: typeof import("./certificate-reader")["readCertificate"];
let findGolangCertificates: typeof import("./certificate-reader")["findGolangCertificates"];

beforeAll(async () => {
  const reader = await import("./certificate-reader");
  readCertificate = reader.readCertificate;
  findGolangCertificates = reader.findGolangCertificates;
});

const candidateWallet = CERTIFICATE_ISSUER_ADDRESS;
const transactionSignature = "4".repeat(64);

async function certificateFixture({
  attempt = false,
  examResultHash = new Uint8Array(32).fill(9),
  issuedAt = 1_777_000_000,
  score = 90,
}: {
  attempt?: boolean;
  examResultHash?: Uint8Array;
  issuedAt?: number;
  score?: number;
} = {}) {
  const [certificateAddress] = attempt
    ? await findCertificateAttemptPda({
      candidateWallet,
      certificationId: GOLANG_CERTIFICATION_ID_BYTES,
      examResultHash,
    }, { programAddress: SOLANACERT_PROGRAM_ADDRESS })
    : await findCertificatePda({
      candidateWallet,
      certificationId: GOLANG_CERTIFICATION_ID_BYTES,
    }, { programAddress: SOLANACERT_PROGRAM_ADDRESS });
  const data = getCertificateEncoder().encode({
    candidateWallet,
    certificationId: GOLANG_CERTIFICATION_ID_BYTES,
    examResultHash,
    issuedAt: BigInt(issuedAt),
    issuerWallet: CERTIFICATE_ISSUER_ADDRESS,
    revoked: false,
    score,
  });
  return { certificateAddress, data };
}

function mockRpc(data: ArrayLike<number>, owner = String(SOLANACERT_PROGRAM_ADDRESS)) {
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const request = JSON.parse(String(init?.body)) as { method: string };
    if (request.method === "getAccountInfo") {
      return Response.json({
        jsonrpc: "2.0",
        result: {
          context: { slot: 1 },
          value: {
            data: [Buffer.from(Uint8Array.from(data)).toString("base64"), "base64"],
            executable: false,
            owner,
            space: getCertificateSize(),
          },
        },
      });
    }
    if (request.method === "getSignaturesForAddress") {
      return Response.json({
        jsonrpc: "2.0",
        result: [{ err: null, signature: transactionSignature }],
      });
    }
    throw new Error(`Unexpected RPC method: ${request.method}`);
  }));
}

function mockProgramAccounts(fixtures: Awaited<ReturnType<typeof certificateFixture>>[]) {
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const request = JSON.parse(String(init?.body)) as { method: string };
    if (request.method === "getProgramAccounts") {
      return Response.json({
        jsonrpc: "2.0",
        result: fixtures.map((fixture) => ({
          account: {
            data: [Buffer.from(fixture.data).toString("base64"), "base64"],
            executable: false,
            owner: String(SOLANACERT_PROGRAM_ADDRESS),
            space: getCertificateSize(),
          },
          pubkey: fixture.certificateAddress,
        })),
      });
    }
    if (request.method === "getSignaturesForAddress") {
      return Response.json({
        jsonrpc: "2.0",
        result: [{ err: null, signature: transactionSignature }],
      });
    }
    throw new Error(`Unexpected RPC method: ${request.method}`);
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("public certificate reader", () => {
  it("reads and validates a certificate without a wallet", async () => {
    const fixture = await certificateFixture();
    mockRpc(fixture.data);

    const certificate = await readCertificate(fixture.certificateAddress);
    expect(certificate.candidateWallet).toBe(candidateWallet);
    expect(certificate.score).toBe(90);
    expect(certificate.status).toBe("VERIFIED");
    expect(certificate.transactionSignature).toBe(transactionSignature);
  });

  it("rejects an account owned by another program", async () => {
    const fixture = await certificateFixture();
    mockRpc(fixture.data, "11111111111111111111111111111111");

    await expect(readCertificate(fixture.certificateAddress)).rejects.toMatchObject({
      code: "UNVERIFIED",
    });
  });

  it("lists legacy and attempt certificates newest first", async () => {
    const legacy = await certificateFixture({ issuedAt: 1_777_000_000, score: 80 });
    const second = await certificateFixture({
      attempt: true,
      examResultHash: new Uint8Array(32).fill(10),
      issuedAt: 1_778_000_000,
      score: 90,
    });
    const third = await certificateFixture({
      attempt: true,
      examResultHash: new Uint8Array(32).fill(11),
      issuedAt: 1_779_000_000,
      score: 100,
    });
    mockProgramAccounts([legacy, second, third]);

    const certificates = await findGolangCertificates(candidateWallet);
    expect(certificates.map((certificate) => certificate.certificateAddress)).toEqual([
      third.certificateAddress,
      second.certificateAddress,
      legacy.certificateAddress,
    ]);
    expect(certificates.map((certificate) => certificate.score)).toEqual([100, 90, 80]);
  });
});
