import { beforeAll, describe, expect, it, vi } from "vitest";

import { GOLANG_EXAM_ID } from "../exam-config";

vi.mock("server-only", () => ({}));

let gradeGolangExam: typeof import("./exam-data")["gradeGolangExam"];
let publicQuestions: typeof import("./exam-data")["PUBLIC_GOLANG_EXAM_QUESTIONS"];

beforeAll(async () => {
  const exam = await import("./exam-data");
  gradeGolangExam = exam.gradeGolangExam;
  publicQuestions = exam.PUBLIC_GOLANG_EXAM_QUESTIONS;
});

const correctAnswers = {
  "go-01": "b",
  "go-02": "b",
  "go-03": "b",
  "go-04": "b",
  "go-05": "c",
  "go-06": "c",
  "go-07": "b",
  "go-08": "b",
  "go-09": "b",
  "go-10": "b",
};

describe("server-side Golang grading", () => {
  it("does not expose the answer key in public questions", () => {
    expect(publicQuestions).toHaveLength(10);
    expect(publicQuestions.every((question) => !("correctOptionId" in question))).toBe(true);
  });

  it("calculates passing and failing scores on the server", () => {
    expect(gradeGolangExam(GOLANG_EXAM_ID, correctAnswers).score).toBe(100);
    expect(gradeGolangExam(GOLANG_EXAM_ID, { ...correctAnswers, "go-01": "a", "go-02": "a" }).score).toBe(80);
    expect(gradeGolangExam(GOLANG_EXAM_ID, { ...correctAnswers, "go-01": "a", "go-02": "a", "go-03": "a" }).score).toBe(70);
  });
});
