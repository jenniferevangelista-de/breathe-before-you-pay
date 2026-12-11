import { test } from "node:test";
import assert from "node:assert/strict";
import { createGate, update, view, override, guidePhase, CALM_HOLD_S, QUIET_HOLD_S, FALLBACK_S } from "../src/gate.js";
import { SESSIONS, session } from "../src/sample.js";

const play = (samples, opts) => { const g = createGate(opts); for (const s of samples) update(g, s); return g; };

test("calming down opens the gate after the minimum time", () => {
  const g = play(SESSIONS.calms_down(), { level: "medium", minSeconds: 30 });
  assert.equal(g.phase, "open");
  assert.equal(g.openedBy, "calm");
  assert.equal(g.baseline, 18);
  assert.ok(g.openedAt >= 30 && g.openedAt < 75, `opened at ${g.openedAt}`);
});

test("a voice on the line keeps it shut, even after two minutes", () => {
  const g = play(SESSIONS.scam_call(), { level: "high", minSeconds: 60 });
  assert.notEqual(g.phase, "open");
  assert.ok(view(g).waiting.includes("talking") || view(g).waiting.includes("quiet"));
});

test("hanging up and settling opens it, and not before the call ends", () => {
  const g = play(SESSIONS.hangs_up(), { level: "high", minSeconds: 60 });
  assert.equal(g.phase, "open");
  assert.ok(g.openedAt >= 40 + QUIET_HOLD_S, `opened at ${g.openedAt}`);
});

test("no readable face falls back to the timer, honestly", () => {
  const g = play(SESSIONS.no_signal(), { level: "medium", minSeconds: 30 });
  assert.equal(g.phase, "open");
  assert.equal(g.openedBy, "timer");
  assert.ok(g.openedAt >= FALLBACK_S);
});

test("already-calm breathing is not asked to slow down further", () => {
  const g = play(session({ seconds: 60, rate: () => 8 }), { minSeconds: 30 });
  assert.equal(g.baseline, 8);
  assert.equal(g.openedBy, "calm");
});

test("fast breathing that never settles stays shut", () => {
  const g = play(session({ seconds: 120, rate: () => 20 }), { minSeconds: 30 });
  assert.equal(g.phase, "guiding");
  assert.ok(view(g).waiting.includes("breath"));
});

test("settling for less than the hold time is not enough", () => {
  const g = play(session({ seconds: 40 + CALM_HOLD_S - 3, rate: (t) => (t < 40 ? 18 : 9) }), { minSeconds: 30 });
  assert.notEqual(g.phase, "open");
});

test("the person can always decide, by typing the phrase", () => {
  const g = play(SESSIONS.scam_call().slice(0, 20), { minSeconds: 60 });
  assert.equal(override(g, "eu decido"), false);
  assert.equal(override(g, " eu decido pagar "), true);
  assert.equal(g.openedBy, "override");
});

test("the guide breathes in for 40% and out for 60% of each breath", () => {
  assert.equal(guidePhase(0, 6).inhale, true);
  assert.equal(guidePhase(4.1, 6).inhale, false);
  assert.ok(Math.abs(guidePhase(2, 6).x - 0.5) < 1e-9);
});

test("no camera at all: the clock alone opens it after 90 s", () => {
  const g = createGate({ minSeconds: 30 });
  for (let t = 0; t <= 95; t += 0.5) update(g, { t, breathingConf: 0 });
  assert.equal(g.openedBy, "timer");
  assert.equal(view(g).talking, false);
});
