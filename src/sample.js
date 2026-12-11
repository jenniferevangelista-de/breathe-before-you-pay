// Sample sessions: numbers shaped like SmartSpectra output, for tests and for the replay page.
// They are made up and the replay page says so. A real run on a real face is recorded with scripts/record.js.

/** One sample per `step` seconds. rate(t) breaths/min, talking(t) boolean, conf(t) 0..100. */
export function session({ seconds = 90, step = 0.5, rate, talking = () => false, conf = () => 90, pulse = () => 78 }) {
  const out = [];
  for (let t = 0; t <= seconds + 1e-9; t += step) {
    const c = conf(t);
    out.push({ t: Math.round(t * 10) / 10, breathing: rate(t), breathingConf: c, talking: talking(t), pulse: pulse(t), pulseConf: c });
  }
  return out;
}

const ease = (a, b, t0, t1) => (t) => (t <= t0 ? a : t >= t1 ? b : a + (b - a) * ((t - t0) / (t1 - t0)));

export const SESSIONS = {
  // Lúcia starts rushed (18/min) and follows the guide down; nobody is on the phone.
  calms_down: () => session({ seconds: 75, rate: ease(18, 9, 10, 45), pulse: ease(96, 80, 10, 50) }),
  // A "bank manager" keeps her talking on speaker: breathing stays fast, speech keeps the gate shut.
  scam_call: () => session({ seconds: 120, rate: (t) => 19 + Math.sin(t / 3), talking: (t) => (t % 9) < 6, pulse: () => 98 }),
  // She hangs up at 40 s and then settles.
  hangs_up: () => session({ seconds: 110, rate: ease(19, 10, 40, 70), talking: (t) => t < 40 && (t % 8) < 5, pulse: ease(98, 82, 40, 80) }),
  // Dark room: the camera cannot read her, so the 90 s timer takes over.
  no_signal: () => session({ seconds: 100, rate: () => 14, conf: () => 20 }),
};
