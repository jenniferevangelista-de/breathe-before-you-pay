// A source backed by the real camera and Presage SmartSpectra (desktop app only).
// Frames go to the SDK in this app's main process and are never stored. Telemetry is off.
import { SmartSpectraSDK, breathingMetrics, MetricType } from "@smartspectra/node-sdk/renderer";
import { decodeMetrics } from "@smartspectra/node-sdk/messages";
import { toSample } from "../../src/signals.js";

const METRICS = [...breathingMetrics, MetricType?.PULSE_RATE ?? 15, MetricType?.TALKING ?? 13];

export function cameraSource({ video } = {}) {
  return {
    async start({ onSample, onTrace }) {
      const apiKey = await window.bbyp?.key();
      if (!apiKey) throw new Error("No PRESAGE_API_KEY on this computer, so the app cannot read the camera.");
      const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: METRICS, enableTelemetry: false, enableAccumulatedOutput: false });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      if (video) { video.srcObject = stream; await video.play().catch(() => {}); }
      const t0 = performance.now();
      let originUs = null;
      sdk.on("metrics", (buf) => {
        const m = decodeMetrics(buf);
        if (!m || m instanceof Uint8Array) return;
        const s = toSample(m);
        onSample({ t: (performance.now() - t0) / 1000, ...s });
        if (s.trace.length) {
          if (originUs === null) originUs = s.trace[0].us;
          onTrace(s.trace.map((p) => ({ t: (p.us - originUs) / 1e6, v: p.v })));
        }
      });
      sdk.on("error", (code, message) => console.error("SmartSpectra", code, message));
      sdk.useMediaStream(stream);
      try { await sdk.start(); } catch (e) { stream.getTracks().forEach((x) => x.stop()); throw e; }
      return {
        async stop() {
          await sdk.stop().catch(() => {}); sdk.destroy();
          stream.getTracks().forEach((x) => x.stop());
          if (video) video.srcObject = null;
        },
      };
    },
  };
}

/**
 * Read a recorded video through the same SDK, for CI and for the demo: plays it into a canvas stream,
 * times every sample by the video clock, and resolves with the whole session when the video ends.
 */
export async function readVideo(url) {
  const apiKey = await window.bbyp?.key();
  if (!apiKey) throw new Error("No PRESAGE_API_KEY");
  const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: METRICS, enableTelemetry: false, enableAccumulatedOutput: false });
  const video = Object.assign(document.createElement("video"), { src: url, muted: true, playsInline: true });
  await new Promise((r, j) => { video.onloadedmetadata = r; video.onerror = () => j(new Error("cannot open " + url)); });
  const canvas = Object.assign(document.createElement("canvas"), { width: video.videoWidth, height: video.videoHeight });
  const ctx = canvas.getContext("2d");
  let drawing = true;
  const pump = () => { if (!drawing) return; ctx.drawImage(video, 0, 0); video.requestVideoFrameCallback(pump); };
  const samples = [], trace = [], errors = [];
  let originUs = null;
  sdk.on("metrics", (buf) => {
    const m = decodeMetrics(buf);
    if (!m || m instanceof Uint8Array) return;
    const s = toSample(m);
    samples.push({ t: Math.round(video.currentTime * 100) / 100, breathing: s.breathing, breathingConf: s.breathingConf, talking: s.talking, pulse: s.pulse, pulseConf: s.pulseConf });
    for (const p of s.trace) { if (originUs === null) originUs = p.us; trace.push({ t: Math.round(((p.us - originUs) / 1e6) * 100) / 100, v: p.v }); }
  });
  sdk.on("error", (code, message) => errors.push(`${code}: ${message}`));
  sdk.useMediaStream(canvas.captureStream(30));
  await video.play();
  video.requestVideoFrameCallback(pump);
  await sdk.start();
  await new Promise((r) => { video.onended = r; });
  drawing = false;
  await sdk.stop().catch(() => {}); sdk.destroy();
  return { video: url.split("/").pop(), seconds: video.duration, samples, trace, errors };
}
