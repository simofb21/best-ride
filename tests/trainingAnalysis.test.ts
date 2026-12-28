import test from "node:test";
import assert from "node:assert/strict";
import { buildTrainingAnalysisInput, summarizePriorRides, generateTrainingAnalysis } from "../server/utils/trainingAnalysis.ts";

const user = { weightKg:null, ftp:250, anaerobicThreshold:null, sex:null, dateOfBirth:null,
  trainingStress:0, trainingStressActivityCount:0, trainingStressStartedAt:null, trainingStressLastActivityAt:null };
const ride = {
  activity: {duration:3600, normalized_power:200},
  calculation_context: {ftpFallback:false, ftpUsed:250},
  training_load: {tss:64, intensity_factor:0.8},
  activity_meta: {perceivedExertion:7, trainingNotes:"private"},
  recordChecks: [{wouldEnterAt:2, newValue:200, currentBest:220}],
};

test("uses frozen thresholds, perceived effort and correct podium semantics without notes", () => {
  const input = buildTrainingAnalysisInput(user,ride);
  assert.equal(input.has_calibrated_load,true);
  assert.equal(input.activity.summary.activity_stress,64);
  assert.equal(input.activity.summary.perceived_exertion_1_to_10,7);
  assert.equal(input.activity.performance_records[0][2],false);
  assert.ok(!JSON.stringify(input).includes("private"));
  const fallback = buildTrainingAnalysisInput(user,{...ride,calculation_context:{ftpFallback:true,ftpUsed:250}});
  assert.equal(fallback.activity.summary.activity_stress,undefined);
});

test("missing power does not mean low load or imply a recovery time", async t => {
  const input = buildTrainingAnalysisInput(user,{...ride,activity:{duration:3600},training_load:{tss:0,intensity_factor:0}});
  assert.equal(input.activity.summary.intensity_factor,undefined);
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  const locale = {title:"Ride",summary:"Summary",loadAssessment:"Unknown",strengths:[],cautions:[],nextSession:"Easy"};
  const text = JSON.stringify({schemaVersion:2,workoutType:"sprint",loadLevel:"low",recoveryHours:24,it:locale,en:locale});
  t.mock.method(globalThis,"fetch",async () => Response.json({candidates:[{content:{parts:[{text}]}}]}));
  const {report} = await generateTrainingAnalysis(input);
  assert.equal(report.loadLevel,"unknown");
  assert.equal(report.workoutType,"unknown");
  assert.equal(report.recoveryHours,0);
});

test("inconsistent stored load is excluded instead of being quoted", () => {
  const input = buildTrainingAnalysisInput(user, {
    ...ride, training_load: {tss: 900, intensity_factor: 0.8},
  });
  assert.equal(input.has_calibrated_load, false);
  assert.equal(input.activity.summary.activity_stress, undefined);
});

test("power-only ride keeps the workout and drops heart rate disclaimers in both languages", async t => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  const locale = {title:"Tempo",summary:"60 min a 200 W. Senza cardio l’analisi è incompleta.",
    loadAssessment:"64 TSS",strengths:[],cautions:["Manca la FC"],nextSession:"30 min RPE 2/10"};
  const text = JSON.stringify({schemaVersion:2,workoutType:"tempo",loadLevel:"moderate",recoveryHours:12,
    it:locale,en:{...locale,summary:"60 min at 200 W. No heart rate data.",cautions:["Missing HR"]}});
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const payload = JSON.parse(body.contents[0].parts[0].text.split("\n")[1]);
    assert.equal(payload.calculation_context.ftp_w, 250);
    assert.equal(payload.calculation_context.hr_threshold_bpm, undefined);
    assert.equal(payload.activity.sensor_availability, undefined);
    assert.equal(payload.recent_training.prior_7_days.rides, 0);
    assert.ok(!JSON.stringify(payload).includes("private"));
    return Response.json({candidates:[{content:{parts:[{text}]}}]});
  });
  const input = buildTrainingAnalysisInput(user, {
    ...ride, calculation_context: {...ride.calculation_context,
      anaerobicThresholdUsed:170, anaerobicThresholdFallback:false},
  }, summarizePriorRides(new Date(), []));
  const {report} = await generateTrainingAnalysis(input);
  assert.equal(report.it.summary,"60 min a 200 W.");
  assert.equal(report.en.summary,"60 min at 200 W.");
  assert.deepEqual(report.it.cautions,[]);
  assert.deepEqual(report.en.cautions,[]);
  assert.equal(report.it.nextSession,locale.nextSession);
  assert.equal(report.loadLevel,"moderate");
});

test("history splits trailing weeks without counting the current ride or treating missing stress as zero", () => {
  const start = new Date("2026-04-20T08:00:00Z");
  const prior = (days:number, trainingStress:number|null) => ({
    activityDate:new Date(+start-days*86400000), durationSeconds:3600,
    elevationGainMeters:150, perceivedExertion:6, trainingStress, notes:"private",
  });
  const result = summarizePriorRides(start, [
    prior(14,null),prior(15,100),prior(7,60),prior(1,null),prior(0,64),prior(-1,50),
  ]);
  assert.deepEqual(result.prior_7_days,{rides:2,minutes:120,climbing_m:300,rides_with_stress:1,stress:60});
  assert.equal(result.preceding_7_days.rides,1);
  assert.equal(result.preceding_7_days.stress,undefined);
  assert.deepEqual(result.latest_prior_rides.map(r=>r.hours_before_start),[24,168,336]);
  assert.ok(!JSON.stringify(result).includes("private"));
});
