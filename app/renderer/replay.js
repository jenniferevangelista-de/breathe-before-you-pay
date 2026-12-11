// A source that plays a sample session instead of a camera. Same interface as camera.js.
// `speed` > 1 plays faster (for the demo video); the gate still sees the session's own seconds.
import { SESSIONS } from "../../src/sample.js";

export function replaySource({ speed = 1, sessions = SESSIONS } = {}) {
  return {
    async start({ session = "hangs_up", onSample, onTrace }) {
      const samples = (sessions[session] ?? sessions.hangs_up)();
      let i = 0, phase = 0, lastT = 0, stopped = false;
      const t0 = performance.now();
      const tick = () => {
        if (stopped) return;
        const now = ((performance.now() - t0) / 1000) * speed;
        const pts = [];
        while (i < samples.length && samples[i].t <= now) {
          const s = samples[i++];
          // a breathing line shaped by the sample's rate, like SmartSpectra's upper trace
          for (let x = lastT; x < s.t; x += 0.1) { phase += (2 * Math.PI * (s.breathing / 60)) * 0.1; pts.push({ t: x, v: Math.sin(phase) }); }
          lastT = s.t;
          onSample(s);
        }
        if (pts.length) onTrace(pts);
        if (i < samples.length) setTimeout(tick, 50);
      };
      tick();
      return { async stop() { stopped = true; } };
    },
  };
}
