import { describe, expect, it, vi } from "vitest";

import { getCameraErrorMessage, requestExamCamera } from "./camera";

describe("camera permission", () => {
  it("returns the local media stream when permission is accepted", async () => {
    const stream = { getTracks: () => [] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);

    await expect(requestExamCamera({ getUserMedia })).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }));
  });

  it("surfaces a clear message when permission is denied", async () => {
    const denied = new DOMException("Denied", "NotAllowedError");
    const getUserMedia = vi.fn().mockRejectedValue(denied);

    await expect(requestExamCamera({ getUserMedia })).rejects.toBe(denied);
    expect(getCameraErrorMessage(denied)).toContain("permission was denied");
  });
});
