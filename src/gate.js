// The gate: a risky payment stays locked until the camera sees two things for long enough:
//   1. your breathing has settled (slower than when you started, or already calm), and
//   2. nobody is talking: a scammer on the phone keeps you talking, so speech keeps the gate shut.
// Pure: fed with plain samples, so it runs in tests and in the replay with no camera and no SDK.
// It never says anything about health. It only decides when the "Pay" button comes back.

export const CONF = 50;          // SmartSpectra confidence below this is ignored
export const LEARN_S = 10;       // first seconds: learn your current pace, the guide starts there
export const SLOW_S = 40;        // the guide slows from your pace to the target over this long
export const CALM_HOLD_S = 15;   // breathing must stay settled this long
export const QUIET_HOLD_S = 20;  // and nobody talking this long
export const NO_SIGNAL_S = 20;   // no confident breathing this long: switch to the timer
export const FALLBACK_S = 90;    // the timer, when the camera cannot read you

export function createGate({ level = "medium", minSeconds = 30 } = {}) {
  return {
    level, minSeconds,
    t0: null, t: 0,
    learn: [], baseline: null, target: null,
    lastConfident: null, calmSince: null, quietSince: null,
    lastRate: null, lastPulse: null, talking: false,
    phase: "learning", openedBy: null, openedAt: null,
  };
}

/** The pace the guide circle breathes at, breaths per minute. */
export function guideRate(g, t = g.t) {
  if (g.baseline === null) return g.lastRate ?? 12;
  const k = Math.min(1, Math.max(0, (t - LEARN_S) / SLOW_S));
  return Math.round((g.baseline - (g.baseline - g.target) * k) * 10) / 10;
}

/** Where the guide is in one breath: 0..1, in for 40% of the breath, out for 60%. Returns {inhale, x}. */
export function guidePhase(t, rate) {
  const period = 60 / Math.max(3, rate);
  const u = (t % period) / period;
  return u < 0.4 ? { inhale: true, x: u / 0.4 } : { inhale: false, x: 1 - (u - 0.4) / 0.6 };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

/** Is a breathing rate "settled" for this person? */
export function settled(g, rate) {
  if (rate === null || g.baseline === null) return false;
  if (g.baseline <= 10) return rate <= g.baseline + 1;            // already calm when we started
  return rate <= Math.max(g.target + 2, g.baseline * 0.8);
}

/**
 * @param g gate from createGate
 * @param s {t:seconds, breathing?, breathingConf?, talking?, pulse?, pulseConf?}
 * @returns g (mutated), with g.phase in learning | guiding | fallback | open
 */
export function update(g, s) {
  if (g.t0 === null) { g.t0 = s.t; g.quietSince = s.t; g.lastConfident = s.t; }
  g.t = s.t - g.t0;
  if (g.phase === "open") return g;

  const conf = (s.breathingConf ?? 0) >= CONF && Number.isFinite(s.breathing);
  if (conf) { g.lastRate = s.breathing; g.lastConfident = s.t; }
  if (Number.isFinite(s.pulse) && (s.pulseConf ?? 0) >= CONF) g.lastPulse = s.pulse;

  if (s.talking !== undefined) {
    g.talking = !!s.talking;
    if (g.talking) { g.quietSince = null; g.everTalked = true; }
    else if (g.quietSince === null) g.quietSince = s.t;
  }

  if (g.phase === "learning") {
    if (conf) g.learn.push(s.breathing);
    if (g.t >= LEARN_S && g.learn.length >= 3) {
      g.baseline = median(g.learn);
      g.target = Math.max(6, Math.min(g.baseline, Math.round(g.baseline * 0.6)));
      g.phase = "guiding";
    }
  }

  if (g.phase !== "fallback" && s.t - g.lastConfident >= NO_SIGNAL_S) g.phase = "fallback";
  if (g.phase === "fallback" && conf) {   // the camera found you again
    if (g.baseline !== null) g.phase = "guiding";
    else { g.phase = "learning"; g.learn = [s.breathing]; }
  }

  if (g.phase === "guiding") {
    if (conf) {
      if (settled(g, s.breathing)) { if (g.calmSince === null) g.calmSince = s.t; }
      else g.calmSince = null;
    }
    const calmFor = g.calmSince === null ? 0 : s.t - g.calmSince;
    const quietFor = g.quietSince === null ? 0 : s.t - g.quietSince;
    if (g.t >= g.minSeconds && calmFor >= CALM_HOLD_S && quietFor >= QUIET_HOLD_S) open(g, "calm", s.t);
  } else if (g.phase === "fallback") {
    const quietFor = g.quietSince === null ? 0 : s.t - g.quietSince;
    if (g.t >= Math.max(FALLBACK_S, g.minSeconds) && quietFor >= QUIET_HOLD_S) open(g, "timer", s.t);
  }
  return g;
}

/** The person decides anyway. Their money, their call: the app only asks them to type it. */
export const OVERRIDE = { pt: "EU DECIDO PAGAR", en: "I DECIDE TO PAY" };
export function override(g, typed, lang = "pt") {
  if ((typed ?? "").trim().toUpperCase() !== OVERRIDE[lang]) return false;
  open(g, "override", g.t0 === null ? 0 : g.t0 + g.t);
  return true;
}

function open(g, by, t) { g.phase = "open"; g.openedBy = by; g.openedAt = g.t0 === null ? 0 : t - g.t0; }

/** What the screen shows: progress 0..1 for each condition, and why it is still closed. */
export function view(g) {
  const now = g.t0 === null ? 0 : g.t0 + g.t;
  const calmFor = g.calmSince === null ? 0 : now - g.calmSince;
  const quietFor = g.quietSince === null ? 0 : now - g.quietSince;
  const waiting = [];
  if (g.phase !== "open") {
    if (g.t < g.minSeconds) waiting.push("time");
    if (g.phase === "guiding" && calmFor < CALM_HOLD_S) waiting.push("breath");
    if (quietFor < QUIET_HOLD_S) waiting.push(g.talking || (g.everTalked && quietFor < 5) ? "talking" : "quiet");
    if (g.phase === "fallback") waiting.push("timer");
  }
  return {
    phase: g.phase, openedBy: g.openedBy,
    t: g.t, guide: guideRate(g),
    rate: g.lastRate, baseline: g.baseline, target: g.target, pulse: g.lastPulse,
    talking: g.talking || (g.phase !== "open" && g.everTalked && quietFor < 5),   // a pause between sentences is still a call
    calm: Math.min(1, calmFor / CALM_HOLD_S), quiet: Math.min(1, quietFor / QUIET_HOLD_S),
    time: g.minSeconds ? Math.min(1, g.t / g.minSeconds) : 1,
    timer: g.phase === "fallback" ? Math.min(1, g.t / Math.max(FALLBACK_S, g.minSeconds)) : null,
    waiting,
  };
}
