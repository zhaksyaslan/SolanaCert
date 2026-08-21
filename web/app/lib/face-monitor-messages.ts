export type FaceMonitorRequest =
  | { type: "INITIALIZE" }
  | { bitmap: ImageBitmap; timestampMs: number; type: "DETECT" };

export type FaceMonitorResponse =
  | { type: "READY" }
  | { faceDetected: boolean; headTurnRatio: number; type: "RESULT" }
  | { message: string; phase: "initialization" | "detection"; type: "ERROR" };
