import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, pressureWords, minSeconds } from "../src/risk.js";

const usual = { median: 120, max: 600 };

test("paying a known person a normal amount: no pause", () => {
  const r = assess({ amount: 150, note: "faxina", hour: 10, payee: { name: "Cida", known: true } }, usual);
  assert.equal(r.level, "none");
  assert.equal(minSeconds(r.level), 0);
});

test("fake grandson in jail: new payee, big amount, pressure words", () => {
  const r = assess({ amount: 2500, note: "vó, tô preso, manda AGORA e não conte pra minha mãe", hour: 23, payee: { name: "Advogado Dr. Silva", known: false, addedDaysAgo: 0 } }, usual);
  assert.equal(r.level, "high");
  assert.deepEqual(pressureWords("vó, tô preso, manda AGORA e não conte"), ["agora", "preso", "nao conte"]);
  assert.ok(r.reasons.some((x) => x.id === "late_night"));
  assert.deepEqual(r.reasons.find((x) => x.id === "pressure_words").words, ["AGORA", "preso", "não conte"]);
});

test("a new payee with a small amount and no pressure is not high", () => {
  const r = assess({ amount: 40, note: "pão de queijo", hour: 15, payee: { name: "Padaria", known: false } }, usual);
  assert.equal(r.level, "none");
});

test("English scripts are caught too", () => {
  assert.deepEqual(pressureWords("Grandma it's me, new number, need a gift card right now"), ["gift card", "right now", "new number", "it's me"]);
});
