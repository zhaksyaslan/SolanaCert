import type { Metadata } from "next";
import Link from "next/link";

import { GolangAssessment } from "../../components/golang-assessment";

export const metadata: Metadata = { title: "Golang assessment" };

export default function GolangExamPage() {
  return (
    <div className="page-shell inner-page exam-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Catalog</Link><span aria-hidden="true">/</span>
        <Link href="/certifications/golang">Golang Developer</Link><span aria-hidden="true">/</span>
        <span>Exam</span>
      </nav>

      <GolangAssessment />
    </div>
  );
}
