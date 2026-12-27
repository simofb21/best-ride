import test from "node:test";
import assert from "node:assert/strict";
import { projectTrack, socialMetrics } from "../app/composables/imageGen.ts";
import type { ActivitySummary } from "../shared/types/activity.ts";

test("social stats preserve km and km/h, round seconds and omit missing sensors", () => {
  const ride = { distance: 45.36, average_speed: 25.4, duration: 3599.8, average_watts: 0 } as ActivitySummary;
  const stats = socialMetrics(ride, "it", key => key);
  assert.deepEqual(stats.map(m => m.value), ["45,36", "25,4", "01:00:00"]);
  ride.average_watts = 210;
  assert.equal(socialMetrics(ride, "en", key => key)[2]?.value, "210");
});

test("GPS supports legacy tuples, filters invalid coordinates and ignores stationary tracks", () => {
  assert.deepEqual(projectTrack([[45, 10], [45, 10], [NaN, 10]]), []);
  const line = projectTrack([[45, 10], { lat: 46, lng: 10 }]);
  assert.deepEqual(line, [{ x: 0, y: 0.5 }, { x: 0, y: -0.5 }]);
});
