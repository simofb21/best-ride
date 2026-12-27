import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function validTerraSignature(raw: Buffer, header: string, secret: string) {
  const fields = header.split(",").map(field => field.trim());
  const timestamp = fields.find(field => /^t=\d+$/.test(field))?.slice(2);
  if (!secret || !timestamp || Math.abs(Date.now()/1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(timestamp + ".").update(raw).digest();
  return fields.some(field => /^v1=[a-f0-9]{64}$/i.test(field) &&
    timingSafeEqual(expected, Buffer.from(field.slice(3), "hex")));
}

const metric = z.number().nonnegative().max(100000000).nullish();
const rideSchema = z.object({
  metadata: z.object({
    start_time: z.iso.datetime({ offset: true }),
    end_time: z.iso.datetime({ offset: true }),
  }),
  active_durations_data: z.object({ activity_seconds: metric }).nullish(),
  distance_data: z.object({ summary: z.object({
    distance_meters: metric,
    elevation: z.object({ gain_actual_meters: metric }).nullish(),
  }).nullish() }).nullish(),
  movement_data: z.object({
    avg_speed_meters_per_second: metric, max_speed_meters_per_second: metric,
    avg_cadence_rpm: metric, max_cadence_rpm: metric,
  }).nullish(),
  heart_rate_data: z.object({ summary: z.object({
    avg_hr_bpm: metric, max_hr_bpm: metric,
  }).nullish() }).nullish(),
  calories_data: z.object({ total_burned_calories: metric }).nullish(),
});

// Store only the summary we can map, never fabricate a per-second FIT stream.
export function brytonRide(payload: unknown, userId: number) {
  const ride = rideSchema.parse(payload);
  const activityDate = new Date(ride.metadata.start_time);
  const elapsed = (Date.parse(ride.metadata.end_time) - activityDate.getTime()) / 1000;
  if (elapsed < 1 || elapsed > 604800 || activityDate.getTime() > Date.now() + 86400000 ||
      activityDate.getUTCFullYear() < 1990) throw new RangeError("Invalid ride dates");
  const distance = ride.distance_data?.summary;
  const movement = ride.movement_data;
  const hr = ride.heart_rate_data?.summary;
  const start = activityDate.toISOString();
  const sourceId = createHash("sha256").update("bryton:" + start).digest("hex");
  return { userId, sourceId, activityDate, session: {
    start_time: start,
    total_elapsed_time: elapsed,
    total_moving_time: ride.active_durations_data?.activity_seconds ?? 0,
    total_distance: (distance?.distance_meters ?? 0) / 1000,
    total_ascent: (distance?.elevation?.gain_actual_meters ?? 0) / 1000,
    avg_speed: (movement?.avg_speed_meters_per_second ?? 0) * 3.6,
    max_speed: (movement?.max_speed_meters_per_second ?? 0) * 3.6,
    avg_heart_rate: Math.round(hr?.avg_hr_bpm ?? 0),
    max_heart_rate: Math.round(hr?.max_hr_bpm ?? 0),
    avg_cadence: Math.round(movement?.avg_cadence_rpm ?? 0),
    max_cadence: Math.round(movement?.max_cadence_rpm ?? 0),
    total_calories: Math.round(ride.calories_data?.total_burned_calories ?? 0),
  }};
}
