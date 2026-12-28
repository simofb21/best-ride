import assert from "node:assert/strict";
import { readFileSync, globSync } from "node:fs";
import test from "node:test";
import { computed } from "vue";
import { createI18n } from "vue-i18n";
import en from "../i18n/locales/en.json" with { type: "json" };
import it from "../i18n/locales/it.json" with { type: "json" };
import { RECORD_METRICS } from "../shared/utils/recordMetric.ts";
import { FTP_TIERS } from "../shared/utils/ftpTiers.ts";
import { FTP_ZONES, HR_ZONES } from "../shared/utils/trainingZones.ts";
import { PERFORMANCE_TIERS, POWER_PROFILE_DURATIONS } from "../shared/utils/powerProfile.ts";
import { UNIT_TYPE_OPTIONS } from "../shared/utils/unitTypes.ts";

function messages(value: unknown, path = "", result = new Map<string, string>()) {
  if (typeof value === "string") {
    assert.ok(value.trim(), path);
    result.set(path, value);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      messages(child, path ? path + "." + key : key, result);
    }
  }
  return result;
}

const english = messages(en);
const italian = messages(it);

test("English and Italian have the same messages and parameters", () => {
  assert.deepEqual(new Set(english.keys()), new Set(italian.keys()));
  const params = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, text] of english) {
    assert.deepEqual(params(text), params(italian.get(key)!), key);
  }
});

test("UI translations cover static keys and dynamic cycling data", () => {
  const check = (key: string) => assert.ok(english.has(key), key);
  for (const file of globSync("app/**/*.{vue,ts}")) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bt\(\s*["']([\w.-]+)["']\s*[,)]/g)) {
      check(match[1]!);
    }
  }
  RECORD_METRICS.forEach(m => check("metrics." + m.key));
  POWER_PROFILE_DURATIONS.forEach(d => check("powerLabels." + d.key));
  PERFORMANCE_TIERS.forEach(t => check("tiers." + t.replaceAll(" ", "_")));
  FTP_TIERS.forEach(t => check("ftpMessages." + t));
  UNIT_TYPE_OPTIONS.forEach(o => check("unitLabels." + o.value));
  for (const [key, zones] of Object.entries({ powerZones: FTP_ZONES, hrZones: HR_ZONES })) {
    zones.forEach((zone, i) => {
      assert.equal(english.get(`${key}.${i + 1}.name`), zone.name);
      check(`${key}.${i + 1}.description`);
    });
  }
});

test("switching locale updates computed labels and nested tutorial messages", () => {
  const { locale, t } = createI18n({ legacy: false, locale: "en", messages: { en, it } }).global;
  const title = computed(() => t("records.newPerformance", { metric: t("metrics.peak_power") }));
  for (const lang of ["en", "it", "en"] as const) {
    locale.value = lang;
    const dict = lang === "it" ? it : en;
    assert.equal(title.value, dict.records.newPerformance.replace("{metric}", dict.metrics.peak_power));
    assert.equal(t("tutorial.steps.3.infoBox.title"), dict.tutorial.steps[3]!.infoBox!.title);
    assert.equal(t("hrZones.5.name"), dict.hrZones[5].name);
  }
});
