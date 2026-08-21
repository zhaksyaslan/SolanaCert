export async function requestExamCamera(
  mediaDevices: Pick<MediaDevices, "getUserMedia"> = navigator.mediaDevices,
) {
  if (!mediaDevices?.getUserMedia) throw new Error("Camera access is not supported by this browser.");

  return mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: "user",
      height: { ideal: 720 },
      width: { ideal: 1280 },
    },
  });
}

export function getCameraErrorMessage(error: unknown) {
  if (error instanceof DOMException && ["NotAllowedError", "PermissionDeniedError"].includes(error.name)) {
    return "Camera permission was denied. Allow camera access to start the assessment.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "No camera was found on this device.";
  }
  return error instanceof Error ? error.message : "Camera could not be started.";
}
