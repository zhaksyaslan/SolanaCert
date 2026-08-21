/// <reference lib="webworker" />

import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

import type {
  FaceMonitorRequest,
  FaceMonitorResponse,
} from "../lib/face-monitor-messages";
import { getHeadTurnRatio } from "../lib/integrity-signals";

const workerScope = self as unknown as DedicatedWorkerGlobalScope;
let landmarker: FaceLandmarker | null = null;

function respond(message: FaceMonitorResponse) {
  workerScope.postMessage(message);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Face monitoring failed.";
}

async function initialize() {
  try {
    const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        delegate: "CPU",
        modelAssetPath: "/mediapipe/face_landmarker.task",
      },
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      numFaces: 1,
      runningMode: "VIDEO",
    });
    respond({ type: "READY" });
  } catch (error) {
    respond({ message: errorMessage(error), phase: "initialization", type: "ERROR" });
  }
}

function detect(bitmap: ImageBitmap, timestampMs: number) {
  try {
    if (!landmarker) throw new Error("Face monitoring is not initialized.");
    const landmarks = landmarker.detectForVideo(bitmap, timestampMs).faceLandmarks[0];
    respond({
      faceDetected: Boolean(landmarks),
      headTurnRatio: landmarks ? getHeadTurnRatio(landmarks) : 0,
      type: "RESULT",
    });
  } catch (error) {
    respond({ message: errorMessage(error), phase: "detection", type: "ERROR" });
  } finally {
    bitmap.close();
  }
}

workerScope.addEventListener("message", (event: MessageEvent<FaceMonitorRequest>) => {
  const message = event.data;
  if (message.type === "INITIALIZE") {
    void initialize();
    return;
  }
  if (message.type === "DETECT") {
    detect(message.bitmap, message.timestampMs);
  }
});
