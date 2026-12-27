import test from "node:test";
import assert from "node:assert/strict";
import { computePowerCurve } from "../server/utils/powerCurve.ts";
import { computeHeartRateCurve } from "../server/utils/heartRateCurve.ts";

test("one-second peak and three-second power exclude the preceding sample", () => {
  const records = [0, 100, 100, 400].map((power, i) => ({power, timestamp: new Date(i * 1000)}));
  const short = computePowerCurve(records)[0].short_intervals;
  assert.equal(short.peak_power,400);
  assert.equal(short["3s_power"],200);
  assert.equal(short["5s_power"],0);
});

test("heart rate uses the last 300 samples at 1 Hz", () => {
  const records = Array.from({length:301}, (_,i) => ({
    timestamp: new Date(i * 1000), heart_rate: i === 0 ? 40 : 200,
  }));
  assert.equal(computeHeartRateCurve(records).hr_5min,200);
});
