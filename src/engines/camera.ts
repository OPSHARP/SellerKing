export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export interface CameraOpenResult {
  ok: boolean;
  stream: MediaStream | null;
  devices: CameraDeviceInfo[];
  activeDeviceId: string;
  error: string;
  code: "ok" | "insecure" | "unsupported" | "denied" | "not_found" | "busy" | "error";
}

export function isCameraContextSupported(): { ok: boolean; reason?: string; code?: CameraOpenResult["code"] } {
  if (typeof window === "undefined") {
    return { ok: false, code: "unsupported", reason: "Camera is only available in a browser window." };
  }
  if (!window.isSecureContext) {
    return {
      ok: false,
      code: "insecure",
      reason: "Browser blocked camera because this page is not HTTPS. Open https://sellerking.free.je (HTTPS) or localhost.",
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      code: "unsupported",
      reason: "This browser does not expose MediaDevices.getUserMedia(). Try latest Chrome or Edge.",
    };
  }
  return { ok: true };
}

export async function listConnectedCameras(): Promise<CameraDeviceInfo[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const cams = all.filter((d) => d.kind === "videoinput");
    return cams.map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label?.trim() || `Camera ${idx + 1}`,
    }));
  } catch {
    return [];
  }
}

export function formatCameraError(err: unknown): { code: CameraOpenResult["code"]; message: string } {
  const name = err instanceof Error ? err.name : String(err || "");
  if (/NotAllowedError|PermissionDeniedError|SecurityError/i.test(name)) {
    return {
      code: "denied",
      message: "Camera permission blocked. Click the lock/camera icon in your browser address bar -> Allow Camera -> retry.",
    };
  }
  if (/NotFoundError|DevicesNotFoundError/i.test(name)) {
    return {
      code: "not_found",
      message: "No webcam detected. Plug in a USB/phone camera (or enable Windows Camera privacy access) and click Detect Cameras.",
    };
  }
  if (/NotReadableError|TrackStartError/i.test(name)) {
    return {
      code: "busy",
      message: "Camera is currently in use by another app or tab (Zoom, OBS, WhatsApp, or another browser tab). Close it and retry.",
    };
  }
  return {
    code: "error",
    message: err instanceof Error ? err.message : "Could not start camera stream.",
  };
}

/** Opens a camera stream using tiered fallbacks so strict resolution/facing constraints never break basic webcams. */
export async function openBestCameraStream(preferredDeviceId = "", preferEnvironment = false): Promise<CameraOpenResult> {
  const envCheck = isCameraContextSupported();
  if (!envCheck.ok) {
    return {
      ok: false,
      stream: null,
      devices: [],
      activeDeviceId: "",
      error: envCheck.reason || "Camera unavailable.",
      code: envCheck.code || "unsupported",
    };
  }

  const attempts: MediaStreamConstraints[] = [];
  if (preferredDeviceId) {
    attempts.push({ video: { deviceId: { exact: preferredDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    attempts.push({ video: { deviceId: { exact: preferredDeviceId } }, audio: false });
  }
  if (preferEnvironment) {
    attempts.push({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  }
  attempts.push({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  attempts.push({ video: true, audio: false });

  let stream: MediaStream | null = null;
  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (stream) break;
    } catch (e) {
      lastErr = e;
      const name = e instanceof Error ? e.name : "";
      // Stop retrying immediately if user explicitly denied permission or another process locked all cams
      if (/NotAllowedError|PermissionDeniedError/i.test(name)) break;
    }
  }

  if (!stream) {
    const formatted = formatCameraError(lastErr);
    const devices = await listConnectedCameras();
    return {
      ok: false,
      stream: null,
      devices,
      activeDeviceId: "",
      error: formatted.message,
      code: formatted.code,
    };
  }

  const activeSettings = stream.getVideoTracks()[0]?.getSettings?.();
  const activeDeviceId = activeSettings?.deviceId || preferredDeviceId || "";
  const devices = await listConnectedCameras();
  return {
    ok: true,
    stream,
    devices,
    activeDeviceId,
    error: "",
    code: "ok",
  };
}

export function pickSupportedVideoMime(): { mimeType?: string; ext: "webm" | "mp4" } {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return { ext: "webm" };
  }
  const candidates = [
    { mime: "video/webm;codecs=vp8", ext: "webm" as const },
    { mime: "video/webm", ext: "webm" as const },
    { mime: "video/webm;codecs=vp9", ext: "webm" as const },
    { mime: "video/mp4;codecs=avc1", ext: "mp4" as const },
    { mime: "video/mp4", ext: "mp4" as const },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return { mimeType: c.mime, ext: c.ext };
    } catch {}
  }
  return { ext: "webm" };
}
