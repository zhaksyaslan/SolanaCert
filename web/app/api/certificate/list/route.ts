import { NextRequest, NextResponse } from "next/server";

import {
  CertificateReadError,
  findGolangCertificates,
} from "../../../lib/server/certificate-reader";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const candidateWallet = request.nextUrl.searchParams.get("candidateWallet");
  if (!candidateWallet) {
    return NextResponse.json({ error: "Candidate wallet is required." }, { status: 400 });
  }

  try {
    return NextResponse.json({ certificates: await findGolangCertificates(candidateWallet) });
  } catch (error) {
    const status = error instanceof CertificateReadError && error.code === "INVALID" ? 400 : 500;
    const message = error instanceof Error ? error.message : "Certificates could not be loaded.";
    return NextResponse.json({ error: message }, { status });
  }
}
