import assert from "node:assert/strict";
import {
  buildAiFallback,
  compareToBaseline,
  computeDailyLog,
  scoreFitness,
  scoreNutrition,
  scoreRecovery,
  scoreWork,
} from "../lib/scoring.ts";
import { defaultProfile } from "../lib/defaults.ts";

assert.equal(scoreWork([]), 35);

assert.ok(scoreFitness([{ id: "1", workoutType: "Lift", duration: 45, intensity: 8, completed: true }]) > 60);
assert.ok(scoreNutrition([{ id: "1", mealType: "Lunch", qualityRating: 8, proteinHit: true, hydrationLiters: 1.4 }]) > 70);

const lowRecovery = scoreRecovery({ sleepHours: 5, sleepQuality: 4, energy: 4, stress: 9 });
const strongRecovery = scoreRecovery({ sleepHours: 8, sleepQuality: 8, energy: 8, stress: 3 });
assert.ok(strongRecovery > lowRecovery);

const log = computeDailyLog(defaultProfile, {
  date: "2026-03-23",
  notes: "Solid focus but skipped gym.",
  selfRating: 7,
  workEntries: [{ id: "w1", duration: 150, category: "Focus", deepWork: true, completionRating: 8 }],
  fitnessEntries: [{ id: "f1", workoutType: "Lift", duration: 0, intensity: 0, completed: false }],
  nutritionEntries: [{ id: "n1", mealType: "Dinner", qualityRating: 6, proteinHit: true, hydrationLiters: 1.5 }],
  recoveryEntry: { sleepHours: 6.5, sleepQuality: 7, energy: 6, stress: 5 },
});

assert.ok(log.computedScore >= 0 && log.computedScore <= 100);
assert.ok(log.insightSummary.length > 0);
assert.ok(log.topContributors.length > 0);
assert.ok(log.nextDayPlan.workTarget.length > 0);

const delta = compareToBaseline([
  { computedScore: 50, date: "2026-03-18" } as never,
  { computedScore: 55, date: "2026-03-19" } as never,
  { computedScore: 54, date: "2026-03-20" } as never,
  { computedScore: 70, date: "2026-03-21" } as never,
  { computedScore: 76, date: "2026-03-22" } as never,
  { computedScore: 80, date: "2026-03-23" } as never,
]);
assert.ok(delta > 0);

const summary = buildAiFallback(
  62,
  [
    { label: "Completed workout", impact: 8, tone: "good" },
    { label: "Low sleep", impact: -10, tone: "bad" },
  ],
  ["Recovery quality"],
);
assert.match(summary, /overall/i);

console.log("scoring tests passed");

