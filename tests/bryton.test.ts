import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { validTerraSignature, brytonRide } from "../server/utils/bryton.ts";

test("Terra signs the original bytes and expires old deliveries", () => {
  const raw = Buffer.from('{"type": "activity"}');
  const now = Math.floor(Date.now()/1000);
  const sign = (t: number) => "t=" + t + ",v1=" +
    createHmac("sha256", "test").update(t + ".").update(raw).digest("hex");
  assert.ok(validTerraSignature(raw, sign(now), "test"));
  assert.ok(!validTerraSignature(raw, sign(now - 360), "test"));
  assert.ok(!validTerraSignature(Buffer.from("{}"), sign(now), "test"));
  assert.ok(!validTerraSignature(raw, sign(now), "bad"));
});

test("Bryton converts SI to FIT parser units and deduplicates equivalent timestamps", () => {
  const metadata = {start_time: "2025-01-01T10:00:00Z", end_time: "2025-01-01T11:00:00Z"};
  const a = brytonRide({ metadata, distance_data: {summary: {distance_meters: 32100,
    elevation: {gain_actual_meters: 420}}}, movement_data: { avg_speed_meters_per_second: 10 } }, 1);
  assert.equal(a.session.total_distance, 32.1);
  assert.equal(a.session.total_ascent, 0.42);
  assert.equal(a.session.avg_speed, 36);
  assert.equal(a.session.total_elapsed_time, 3600);
  assert.equal(a.sourceId, brytonRide({metadata: {...metadata, start_time:"2025-01-01T11:00:00+01:00"}}, 1).sourceId);
  assert.throws(() => brytonRide({metadata: {...metadata, end_time: metadata.start_time}}, 1));
});
