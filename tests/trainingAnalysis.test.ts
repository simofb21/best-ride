import test from "node:test";
import assert from "node:assert/strict";
import { buildTrainingAnalysisInput, generateTrainingAnalysis } from "../server/utils/trainingAnalysis.ts";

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
  const text = JSON.stringify({schemaVersion:1,workoutType:"sprint",loadLevel:"low",recoveryHours:24,it:locale,en:locale});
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
  const text = JSON.stringify({schemaVersion:1,workoutType:"tempo",loadLevel:"moderate",recoveryHours:12,
    it:locale,en:{...locale,summary:"60 min at 200 W. No heart rate data.",cautions:["Missing HR"]}});
  t.mock.method(globalThis,"fetch",async () => Response.json({candidates:[{content:{parts:[{text}]}}]}));
  const {report} = await generateTrainingAnalysis(buildTrainingAnalysisInput(user,ride));
  assert.equal(report.it.summary,"60 min a 200 W.");
  assert.equal(report.en.summary,"60 min at 200 W.");
  assert.deepEqual(report.it.cautions,[]);
  assert.deepEqual(report.en.cautions,[]);
  assert.equal(report.it.nextSession,locale.nextSession);
  assert.equal(report.loadLevel,"moderate");
});
