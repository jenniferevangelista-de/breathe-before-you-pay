import { test } from "node:test";
import assert from "node:assert/strict";
import { toSample, microseconds } from "../src/signals.js";

test("a SmartSpectra payload becomes a plain sample", () => {
  const m = {
    breathing: { rate: [{ value: 14, confidence: 80, timestamp: 1 }, { value: 12, confidence: 90, timestamp: 2 }], upperTrace: [{ value: 0.2, timestamp: { low: 1000000, high: 0 } }] },
    cardio: { pulseRate: [{ value: 72, confidence: 70 }] },
    face: { talking: [{ detected: true }] },
  };
  const s = toSample(m);
  assert.equal(s.breathing, 12); assert.equal(s.breathingConf, 90);
  assert.equal(s.pulse, 72); assert.equal(s.talking, true);
  assert.deepEqual(s.trace, [{ us: 1000000, v: 0.2 }]);
});

test("empty or odd payloads give an empty sample", () => {
  assert.deepEqual(toSample(null), { trace: [] });
  assert.deepEqual(toSample({ breathing: { rate: [{ value: NaN }] } }), { trace: [] });
  assert.equal(microseconds({ low: 5, high: 1 }), 2 ** 32 + 5);
});
