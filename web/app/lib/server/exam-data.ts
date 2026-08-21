import "server-only";

import { GOLANG_EXAM_ID, type PublicExamQuestion } from "../exam-config";

type ServerExamQuestion = PublicExamQuestion & {
  correctOptionId: string;
};

export const GOLANG_EXAM_QUESTIONS: readonly ServerExamQuestion[] = [
  {
    id: "go-01",
    question: "What happens to running goroutines when the main function returns?",
    options: [
      { id: "a", label: "The runtime waits for every goroutine" },
      { id: "b", label: "The process exits and they are stopped" },
      { id: "c", label: "They continue in a background process" },
      { id: "d", label: "Only blocked goroutines are stopped" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-02",
    question: "When does a send on an unbuffered channel complete?",
    options: [
      { id: "a", label: "As soon as the value is copied into the channel" },
      { id: "b", label: "When a receiver is ready to receive the value" },
      { id: "c", label: "Only after the channel is closed" },
      { id: "d", label: "After the current goroutine yields" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-03",
    question: "What happens to a context derived with context.WithCancel when its parent is canceled?",
    options: [
      { id: "a", label: "It remains active until its own cancel function runs" },
      { id: "b", label: "It is canceled as well" },
      { id: "c", label: "Its deadline is extended" },
      { id: "d", label: "Only its values are cleared" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-04",
    question: "Why can an interface containing a typed nil pointer compare unequal to nil?",
    options: [
      { id: "a", label: "Interfaces compare pointer addresses only" },
      { id: "b", label: "The interface still contains a dynamic type" },
      { id: "c", label: "Nil pointers are converted to zero values" },
      { id: "d", label: "Interface comparisons are undefined" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-05",
    question: "Which wrapping form allows errors.Is to match the original error?",
    options: [
      { id: "a", label: "fmt.Errorf(\"request failed: %v\", err)" },
      { id: "b", label: "fmt.Sprintf(\"request failed: %s\", err)" },
      { id: "c", label: "fmt.Errorf(\"request failed: %w\", err)" },
      { id: "d", label: "errors.New(err.Error())" },
    ],
    correctOptionId: "c",
  },
  {
    id: "go-06",
    question: "Which http.Server setting directly limits how long a client may take to send request headers?",
    options: [
      { id: "a", label: "IdleTimeout" },
      { id: "b", label: "WriteTimeout" },
      { id: "c", label: "ReadHeaderTimeout" },
      { id: "d", label: "MaxHeaderBytes" },
    ],
    correctOptionId: "c",
  },
  {
    id: "go-07",
    question: "What is the correct way to protect ordinary map access shared by multiple goroutines?",
    options: [
      { id: "a", label: "Maps are safe when there is only one writer" },
      { id: "b", label: "Use a mutex or another synchronization strategy" },
      { id: "c", label: "Call runtime.Gosched before every access" },
      { id: "d", label: "Use defer around each map operation" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-08",
    question: "Why should a struct containing a used sync.Mutex generally not be copied?",
    options: [
      { id: "a", label: "Copying resets the protected data" },
      { id: "b", label: "The copy has independent lock state and breaks synchronization" },
      { id: "c", label: "Mutex values can only live on the heap" },
      { id: "d", label: "The compiler rejects every mutex copy" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-09",
    question: "When are arguments to a deferred function call evaluated?",
    options: [
      { id: "a", label: "When the surrounding function returns" },
      { id: "b", label: "When the defer statement executes" },
      { id: "c", label: "When the deferred function starts" },
      { id: "d", label: "After named return values are assigned" },
    ],
    correctOptionId: "b",
  },
  {
    id: "go-10",
    question: "Why can keeping a small subslice retain a much larger allocation?",
    options: [
      { id: "a", label: "Slices always reserve the source capacity twice" },
      { id: "b", label: "The subslice still references the original backing array" },
      { id: "c", label: "The garbage collector cannot inspect slices" },
      { id: "d", label: "Maps and slices share the same allocator bucket" },
    ],
    correctOptionId: "b",
  },
] as const;

export const PUBLIC_GOLANG_EXAM_QUESTIONS: readonly PublicExamQuestion[] = GOLANG_EXAM_QUESTIONS.map(
  ({ id, options, question }) => ({ id, options, question }),
);

export function gradeGolangExam(examId: string, answers: Readonly<Record<string, string>>) {
  if (examId !== GOLANG_EXAM_ID) throw new Error("Unknown exam.");

  const correctAnswers = GOLANG_EXAM_QUESTIONS.reduce(
    (total, question) => total + (answers[question.id] === question.correctOptionId ? 1 : 0),
    0,
  );

  return {
    correctAnswers,
    score: Math.round((correctAnswers / GOLANG_EXAM_QUESTIONS.length) * 100),
    totalQuestions: GOLANG_EXAM_QUESTIONS.length,
  };
}
