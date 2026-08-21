"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { useClient } from "@solana/react";

import { getCameraErrorMessage, requestExamCamera } from "../lib/camera";
import {
  GOLANG_EXAM_ID,
  GOLANG_EXAM_QUESTION_COUNT,
  INTEGRITY_SIGNAL_CONFIG,
  type IntegrityEvent,
  type IntegrityEventType,
  type PublicExamQuestion,
  summarizeIntegrity,
} from "../lib/exam-config";
import type {
  FaceMonitorRequest,
  FaceMonitorResponse,
} from "../lib/face-monitor-messages";
import {
  type AssessmentResult,
  loadExamSession,
  saveExamSession,
} from "../lib/exam-session";
import { formatExamTime, getRemainingExamSeconds } from "../lib/exam-timer";
import {
  EMPTY_SUSTAINED_SIGNAL_STATE,
  shouldDeduplicateBrowserExit,
  type SustainedSignalState,
  updateSustainedSignal,
} from "../lib/integrity-signals";
import type { AppClient } from "../providers";
import { CertificateIssuance } from "./certificate-issuance";
import {
  ExamPaymentPanel,
  type ExamPaymentCompletion,
} from "./exam-payment-panel";

type ExamStage = "loading" | "payment-required" | "preparation" | "starting" | "exam" | "result";

const BROWSER_WARNING_RETURN_MS = 1_000;

function currentTimestamp() {
  return Date.now();
}

function responseError(body: unknown, fallback: string) {
  return body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
    ? (body as { error: string }).error
    : fallback;
}

function initializeFaceMonitor() {
  const worker = new Worker(new URL("../workers/face-landmarker.worker.ts", import.meta.url), {
    type: "module",
  });

  return new Promise<Worker>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      worker.terminate();
      reject(new Error("Face monitoring initialization timed out."));
    }, 20_000);
    const cleanup = () => {
      window.clearTimeout(timeout);
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
    };
    const onMessage = (event: MessageEvent<FaceMonitorResponse>) => {
      if (event.data.type === "READY") {
        cleanup();
        resolve(worker);
      } else if (event.data.type === "ERROR" && event.data.phase === "initialization") {
        cleanup();
        worker.terminate();
        reject(new Error(event.data.message));
      }
    };
    const onError = () => {
      cleanup();
      worker.terminate();
      reject(new Error("Face monitoring worker could not start."));
    };

    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ type: "INITIALIZE" } satisfies FaceMonitorRequest);
  });
}

export function GolangAssessment() {
  const client = useClient<AppClient>();
  const connected = useConnectedWallet(client);
  const walletAddress = connected ? String(connected.account.address) : "";
  const [stage, setStage] = useState<ExamStage>("loading");
  const [questions, setQuestions] = useState<readonly PublicExamQuestion[]>([]);
  const [paymentTransaction, setPaymentTransaction] = useState("");
  const [verifiedAt, setVerifiedAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [integrityEvents, setIntegrityEvents] = useState<IntegrityEvent[]>([]);
  const [startedAt, setStartedAt] = useState<number | undefined>();
  const [remainingSeconds, setRemainingSeconds] = useState(10 * 60);
  const [result, setResult] = useState<AssessmentResult | undefined>();
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [pageError, setPageError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [browserIntegrityDetected, setBrowserIntegrityDetected] = useState(false);
  const [faceMissingDetected, setFaceMissingDetected] = useState(false);
  const [headTurnDetected, setHeadTurnDetected] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceMonitorRef = useRef<Worker | null>(null);
  const videoFrameCallbackRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef(-1);
  const lastBrowserExitAtRef = useRef<number | null>(null);
  const browserWarningTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const integrityEventsRef = useRef<IntegrityEvent[]>([]);
  const submittingRef = useRef(false);
  const faceMissingStateRef = useRef<SustainedSignalState>({ ...EMPTY_SUSTAINED_SIGNAL_STATE });
  const headTurnStateRef = useRef<SustainedSignalState>({ ...EMPTY_SUSTAINED_SIGNAL_STATE });

  const stopMonitoring = useCallback(() => {
    if (videoFrameCallbackRef.current !== null) {
      videoRef.current?.cancelVideoFrameCallback(videoFrameCallbackRef.current);
    }
    videoFrameCallbackRef.current = null;
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    faceMonitorRef.current?.terminate();
    faceMonitorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (browserWarningTimeoutRef.current) clearTimeout(browserWarningTimeoutRef.current);
    browserWarningTimeoutRef.current = null;
    setCameraStream(null);
    setBrowserIntegrityDetected(false);
    setFaceMissingDetected(false);
    setHeadTurnDetected(false);
  }, []);

  useEffect(() => stopMonitoring, [stopMonitoring]);

  useEffect(() => {
    if (!walletAddress) return;
    let canceled = false;

    async function loadAssessment() {
      const stored = loadExamSession(walletAddress);
      if (!stored || stored.walletAddress !== walletAddress) {
        if (!canceled) setStage("payment-required");
        return;
      }

      try {
        const [verificationResponse, questionsResponse] = await Promise.all([
          fetch("/api/payment/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              signature: stored.paymentTransaction,
              walletAddress,
            }),
          }),
          fetch("/api/exam/questions", { cache: "no-store" }),
        ]);
        const verificationBody: unknown = await verificationResponse.json();
        const questionsBody: unknown = await questionsResponse.json();

        if (!verificationResponse.ok) {
          throw new Error(responseError(verificationBody, "Payment verification failed."));
        }
        if (
          !questionsResponse.ok
          || !questionsBody
          || typeof questionsBody !== "object"
          || !Array.isArray((questionsBody as { questions?: unknown }).questions)
        ) {
          throw new Error("Assessment questions could not be loaded.");
        }
        if (canceled) return;

        setPaymentTransaction(stored.paymentTransaction);
        setVerifiedAt(stored.verifiedAt);
        setAnswers(stored.answers);
        setCurrentQuestion(stored.currentQuestion);
        setIntegrityEvents(stored.integrityEvents);
        integrityEventsRef.current = stored.integrityEvents;
        setStartedAt(stored.startedAt);
        setRemainingSeconds(stored.startedAt ? getRemainingExamSeconds(stored.startedAt) : 10 * 60);
        setResult(stored.result);
        setQuestions((questionsBody as { questions: PublicExamQuestion[] }).questions);
        setStage(stored.result ? "result" : "preparation");
      } catch (error) {
        if (!canceled) {
          setPageError(error instanceof Error ? error.message : "Assessment could not be loaded.");
          setStage("payment-required");
        }
      }
    }

    void loadAssessment();
    return () => {
      canceled = true;
    };
  }, [walletAddress]);

  useEffect(() => {
    if (!walletAddress || !paymentTransaction || !verifiedAt) return;

    saveExamSession({
      answers,
      currentQuestion,
      integrityEvents,
      paymentTransaction,
      result,
      startedAt,
      verifiedAt,
      walletAddress,
    });
  }, [answers, currentQuestion, integrityEvents, paymentTransaction, result, startedAt, verifiedAt, walletAddress]);

  const recordIntegrityEvent = useCallback((type: IntegrityEventType) => {
    const event = { timestamp: Date.now(), type };
    const next = [...integrityEventsRef.current, event].slice(-200);
    integrityEventsRef.current = next;
    setIntegrityEvents(next);
  }, []);

  useEffect(() => {
    if (stage !== "exam") return;

    const showBrowserWarning = () => {
      if (browserWarningTimeoutRef.current) clearTimeout(browserWarningTimeoutRef.current);
      browserWarningTimeoutRef.current = null;
      setBrowserIntegrityDetected(true);
    };
    const hideBrowserWarningAfterReturn = () => {
      if (browserWarningTimeoutRef.current) clearTimeout(browserWarningTimeoutRef.current);
      browserWarningTimeoutRef.current = setTimeout(() => {
        browserWarningTimeoutRef.current = null;
        setBrowserIntegrityDetected(false);
      }, BROWSER_WARNING_RETURN_MS);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        hideBrowserWarningAfterReturn();
        return;
      }
      showBrowserWarning();
      const now = Date.now();
      lastBrowserExitAtRef.current = now;
      recordIntegrityEvent("TAB_HIDDEN");
    };
    const onBlur = () => {
      const now = Date.now();
      if (document.hidden || shouldDeduplicateBrowserExit(lastBrowserExitAtRef.current, now)) return;
      lastBrowserExitAtRef.current = now;
      showBrowserWarning();
      recordIntegrityEvent("WINDOW_BLUR");
    };
    const onFocus = () => {
      hideBrowserWarningAfterReturn();
      recordIntegrityEvent("WINDOW_FOCUS");
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      if (browserWarningTimeoutRef.current) clearTimeout(browserWarningTimeoutRef.current);
      browserWarningTimeoutRef.current = null;
    };
  }, [recordIntegrityEvent, stage]);

  useEffect(() => {
    if (stage !== "exam" || !cameraStream || !videoRef.current || !faceMonitorRef.current) return;

    const video = videoRef.current;
    const worker = faceMonitorRef.current;
    let active = true;
    let inferenceInFlight = false;
    let lastTimestampMs = -1;
    video.srcObject = cameraStream;

    const processSignal = (faceDetected: boolean, headTurnRatio: number) => {
      const signalTime = Date.now();
      setFaceMissingDetected(!faceDetected);
      const missingUpdate = updateSustainedSignal(
        faceMissingStateRef.current,
        !faceDetected,
        signalTime,
        INTEGRITY_SIGNAL_CONFIG.faceMissingSustainMs,
        0,
      );
      faceMissingStateRef.current = missingUpdate.state;
      if (missingUpdate.emit) recordIntegrityEvent("FACE_MISSING");

      const headTurnActive = faceDetected
        && headTurnRatio >= INTEGRITY_SIGNAL_CONFIG.headTurnRatioThreshold;
      setHeadTurnDetected(headTurnActive);
      const headTurnUpdate = updateSustainedSignal(
        headTurnStateRef.current,
        headTurnActive,
        signalTime,
        INTEGRITY_SIGNAL_CONFIG.headTurnSustainMs,
        0,
      );
      headTurnStateRef.current = headTurnUpdate.state;
      if (headTurnUpdate.emit) recordIntegrityEvent("HEAD_TURN");
    };

    const processFrame = async (frameTimestampMs: number) => {
      if (!active || inferenceInFlight) return;
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        scheduleNextFrame();
        return;
      }

      inferenceInFlight = true;
      try {
        const bitmap = await createImageBitmap(video);
        if (!active) {
          bitmap.close();
          return;
        }
        const timestampMs = Math.max(frameTimestampMs, lastTimestampMs + 1);
        lastTimestampMs = timestampMs;
        worker.postMessage(
          { bitmap, timestampMs, type: "DETECT" } satisfies FaceMonitorRequest,
          [bitmap],
        );
      } catch {
        inferenceInFlight = false;
        if (active) scheduleNextFrame();
      }
    };

    const scheduleNextFrame = () => {
      if (!active || inferenceInFlight) return;
      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrameCallbackRef.current = video.requestVideoFrameCallback((_now, metadata) => {
          videoFrameCallbackRef.current = null;
          void processFrame(metadata.mediaTime * 1_000);
        });
        return;
      }

      animationFrameRef.current = requestAnimationFrame((timestamp) => {
        animationFrameRef.current = null;
        if (video.currentTime === lastVideoTimeRef.current) {
          scheduleNextFrame();
          return;
        }
        lastVideoTimeRef.current = video.currentTime;
        void processFrame(timestamp);
      });
    };

    const onWorkerMessage = (event: MessageEvent<FaceMonitorResponse>) => {
      if (event.data.type === "RESULT") {
        processSignal(event.data.faceDetected, event.data.headTurnRatio);
      }
      if (event.data.type === "RESULT" || (event.data.type === "ERROR" && event.data.phase === "detection")) {
        inferenceInFlight = false;
        scheduleNextFrame();
      }
    };

    worker.addEventListener("message", onWorkerMessage);
    void video.play().then(scheduleNextFrame).catch(() => {
      if (active) scheduleNextFrame();
    });
    return () => {
      active = false;
      worker.removeEventListener("message", onWorkerMessage);
      if (videoFrameCallbackRef.current !== null) {
        video.cancelVideoFrameCallback(videoFrameCallbackRef.current);
      }
      videoFrameCallbackRef.current = null;
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    };
  }, [cameraStream, recordIntegrityEvent, stage]);

  const beginAssessment = async () => {
    if (startedAt && getRemainingExamSeconds(startedAt) === 0) {
      await submitAssessment();
      return;
    }

    setCameraError("");
    setStage("starting");
    try {
      const stream = await requestExamCamera();
      try {
        const faceMonitor = await initializeFaceMonitor();

        streamRef.current = stream;
        faceMonitorRef.current = faceMonitor;
        setCameraStream(stream);
        const startTime = startedAt ?? currentTimestamp();
        setStartedAt(startTime);
        setRemainingSeconds(getRemainingExamSeconds(startTime));
        setStage("exam");
      } catch (error) {
        stream.getTracks().forEach((track) => track.stop());
        throw error;
      }
    } catch (error) {
      setCameraError(getCameraErrorMessage(error));
      setStage("preparation");
    }
  };

  const submitAssessment = useCallback(async () => {
    if (submittingRef.current || !walletAddress || !paymentTransaction) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const summary = summarizeIntegrity(integrityEventsRef.current);
      const response = await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers,
          examId: GOLANG_EXAM_ID,
          integrityReport: {
            ...summary,
            events: integrityEventsRef.current,
          },
          paymentTransaction,
          walletAddress,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseError(body, "Assessment submission failed."));

      const assessmentResult = body as AssessmentResult;
      setResult(assessmentResult);
      setStage("result");
      stopMonitoring();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Assessment submission failed.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [answers, paymentTransaction, stopMonitoring, walletAddress]);

  useEffect(() => {
    if (stage !== "exam" || !startedAt) return;

    const updateTimer = () => {
      const remaining = getRemainingExamSeconds(startedAt);
      setRemainingSeconds(remaining);
      if (remaining === 0) void submitAssessment();
    };

    updateTimer();
    const interval = window.setInterval(updateTimer, 1_000);
    return () => window.clearInterval(interval);
  }, [stage, startedAt, submitAssessment]);

  const restartAfterPayment = useCallback((completion: ExamPaymentCompletion) => {
    stopMonitoring();
    setPaymentTransaction(completion.signature);
    setVerifiedAt(completion.verifiedAt);
    setAnswers({});
    setCurrentQuestion(0);
    setIntegrityEvents([]);
    integrityEventsRef.current = [];
    setStartedAt(undefined);
    setRemainingSeconds(10 * 60);
    setResult(undefined);
    setCameraError("");
    setPageError("");
    setSubmitError("");
    setIsSubmitting(false);
    submittingRef.current = false;
    faceMissingStateRef.current = { ...EMPTY_SUSTAINED_SIGNAL_STATE };
    headTurnStateRef.current = { ...EMPTY_SUSTAINED_SIGNAL_STATE };
    setStage("preparation");
  }, [stopMonitoring]);

  if (stage === "loading") {
    return <section className="assessment-state-card"><p>Loading assessment…</p></section>;
  }

  if (stage === "payment-required") {
    return (
      <section className="assessment-state-card assessment-gate">
        <span className="assessment-state-mark" aria-hidden="true">GO</span>
        <h1>Payment required</h1>
        <p>{pageError || "Pay the assessment fee before opening the exam."}</p>
        <Link className="primary-button" href="/certifications/golang">Return to assessment</Link>
      </section>
    );
  }

  if (stage === "preparation" || stage === "starting") {
    const expired = Boolean(startedAt && getRemainingExamSeconds(startedAt) === 0);
    return (
      <section className="assessment-preparation">
        <div className="assessment-preparation-copy">
          <span className="assessment-state-mark" aria-hidden="true">GO</span>
          <h1>Golang Developer</h1>
          <p>Camera and integrity signals are required for this assessment.</p>
        </div>

        <dl className="assessment-preparation-facts">
          <div><dt>Questions</dt><dd>10</dd></div>
          <div><dt>Time</dt><dd>{startedAt ? formatExamTime(getRemainingExamSeconds(startedAt)) : "10:00"}</dd></div>
          <div><dt>Pass</dt><dd>80%</dd></div>
        </dl>

        <div className="assessment-requirements">
          <div><span className="status-dot" />Camera required</div>
          <div><span className="status-dot" />Browser activity monitored</div>
        </div>

        <p className="assessment-privacy">Video stays on this device. It is never recorded or uploaded.</p>
        <button
          className="primary-button assessment-start-button"
          type="button"
          disabled={stage === "starting"}
          onClick={() => void beginAssessment()}
        >
          {stage === "starting"
            ? "Starting camera…"
            : expired
              ? "Submit saved assessment"
              : startedAt
                ? "Resume assessment"
                : "Start Assessment"}
        </button>
        {cameraError ? <p className="assessment-error" role="alert">{cameraError}</p> : null}
      </section>
    );
  }

  if (stage === "result" && result) {
    return (
      <AssessmentResultView
        examResultId={paymentTransaction}
        onRetryPayment={restartAfterPayment}
        result={result}
        walletAddress={walletAddress}
      />
    );
  }

  const question = questions[currentQuestion];
  if (!question) {
    return <section className="assessment-state-card"><p>Assessment question is unavailable.</p></section>;
  }

  return (
    <section className="live-assessment" aria-label="Golang assessment">
      <header className="live-assessment-header">
        <div>
          <span>Question {String(currentQuestion + 1).padStart(2, "0")} / {GOLANG_EXAM_QUESTION_COUNT}</span>
          <strong className="mono">{formatExamTime(remainingSeconds)}</strong>
        </div>
        <div className="assessment-progress" aria-hidden="true">
          <span style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="live-assessment-layout">
        <aside className="assessment-monitor-panel">
          <div className="camera-preview">
            <video ref={videoRef} autoPlay muted playsInline />
            <span>Live</span>
          </div>
          <dl className="monitor-status-list">
            <div><dt>Camera</dt><dd><span className="status-dot" />ACTIVE</dd></div>
            <div><dt>Integrity</dt><dd><span className="status-dot" />ACTIVE</dd></div>
          </dl>
          <p>Integrity signals assist review. They do not guarantee cheating detection.</p>
        </aside>

        <div className="assessment-question-panel">
          {faceMissingDetected
            ? <p className="integrity-warning" role="status">Face not detected.</p>
            : headTurnDetected
              ? <p className="integrity-warning" role="status">Head turn detected.</p>
              : browserIntegrityDetected
                ? <p className="integrity-warning" role="status">Integrity event detected.</p>
                : null}
          <p className="question-label">Question</p>
          <h1>{question.question}</h1>

          <div className="answer-options" role="radiogroup" aria-label="Answer choices">
            {question.options.map((option, index) => {
              const selected = answers[question.id] === option.id;
              return (
                <button
                  className={selected ? "answer-option answer-option-selected" : "answer-option"}
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))}
                >
                  <span className="mono">{String.fromCharCode(65 + index)}</span>
                  <strong>{option.label}</strong>
                </button>
              );
            })}
          </div>

          <footer className="assessment-navigation">
            <button
              className="secondary-button"
              type="button"
              disabled={currentQuestion === 0 || isSubmitting}
              onClick={() => setCurrentQuestion((value) => Math.max(0, value - 1))}
            >
              Previous
            </button>
            {currentQuestion === questions.length - 1 ? (
              <button
                className="primary-button"
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitAssessment()}
              >
                {isSubmitting ? "Submitting…" : "Submit Assessment"}
              </button>
            ) : (
              <button
                className="primary-button"
                type="button"
                disabled={isSubmitting}
                onClick={() => setCurrentQuestion((value) => Math.min(questions.length - 1, value + 1))}
              >
                Next
              </button>
            )}
          </footer>
          {submitError ? <p className="assessment-error" role="alert">{submitError}</p> : null}
        </div>
      </div>
    </section>
  );
}

function AssessmentResultView({
  examResultId,
  onRetryPayment,
  result,
  walletAddress,
}: {
  examResultId: string;
  onRetryPayment: (completion: ExamPaymentCompletion) => void;
  result: AssessmentResult;
  walletAddress: string;
}) {
  const retryPayment = (
    <div className="assessment-retry-payment">
      <h2>Try again</h2>
      <p>A new attempt requires a new 0.01 SOL payment.</p>
      <ExamPaymentPanel
        actionLabel="Pay 0.01 SOL & Try Again"
        onPaymentComplete={onRetryPayment}
      />
    </div>
  );

  if (result.status === "INVALID") {
    return (
      <section className="assessment-result assessment-result-invalid">
        <span className="result-label">ASSESSMENT INVALID</span>
        <h1>Integrity requirements were not met.</h1>
        <p>The assessment could not be certified. No certificate is issued.</p>
        {retryPayment}
      </section>
    );
  }

  if (result.status === "NOT_PASSED") {
    return (
      <section className="assessment-result assessment-result-failed">
        <span className="result-label">ASSESSMENT NOT PASSED</span>
        <h1>Golang Developer</h1>
        <dl className="assessment-result-facts">
          <div><dt>Score</dt><dd>{result.score}%</dd></div>
          <div><dt>Required</dt><dd>{result.requiredScore}%</dd></div>
        </dl>
        <p>No certificate is issued.</p>
        {retryPayment}
      </section>
    );
  }

  return (
    <section className="assessment-result assessment-result-passed">
      <span className="result-label">ASSESSMENT PASSED</span>
      <h1>Golang Developer</h1>
      <dl className="assessment-result-facts">
        <div><dt>Score</dt><dd>{result.score}%</dd></div>
        <div><dt>Integrity</dt><dd>PASSED</dd></div>
        <div><dt>Candidate</dt><dd className="mono">{walletAddress}</dd></div>
      </dl>
      <CertificateIssuance candidateWallet={walletAddress} examResultId={examResultId} />
    </section>
  );
}
