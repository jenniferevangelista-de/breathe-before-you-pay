// One decoded SmartSpectra `metrics` payload -> the plain sample the gate reads.
// Pure (no SDK import), so it is tested with hand-written payloads.

export function microseconds(ts) {
  if (ts === null || ts === undefined) return null;
  if (typeof ts === "number") return ts;
  if (typeof ts === "bigint") return Number(ts);
  if (typeof ts.toNumber === "function") return ts.toNumber();
  if (typeof ts.low === "number" && typeof ts.high === "number") return ts.high * 2 ** 32 + (ts.low >>> 0);
  const n = Number(ts);
  return Number.isFinite(n) ? n : null;
}

const newest = (a) => (Array.isArray(a) && a.length ? a[a.length - 1] : null);

/** @returns {{breathing?:number, breathingConf?:number, talking?:boolean, pulse?:number, pulseConf?:number, trace:{us:number, v:number}[]}} */
export function toSample(m) {
  const out = { trace: [] };
  if (!m || typeof m !== "object") return out;
  const b = newest(m.breathing?.rate);
  if (b && Number.isFinite(b.value)) { out.breathing = b.value; out.breathingConf = b.confidence ?? 0; }
  const p = newest(m.cardio?.pulseRate);
  if (p && Number.isFinite(p.value)) { out.pulse = p.value; out.pulseConf = p.confidence ?? 0; }
  const k = newest(m.face?.talking);
  if (k) out.talking = !!k.detected;
  for (const s of m.breathing?.upperTrace ?? []) if (Number.isFinite(s.value)) out.trace.push({ us: microseconds(s.timestamp), v: s.value });
  return out;
}
