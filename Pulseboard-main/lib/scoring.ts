import type {
  DayLog,
  FitnessEntry,
  NextDayPlan,
  NutritionEntry,
  RecoveryEntry,
  ScoreContributor,
  UserProfile,
  WorkEntry,
} from "./types.ts";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function scoreWork(entries: WorkEntry[]) {
  if (entries.length === 0) {
    return 35;
  }

  const deepMinutes = entries.filter((entry) => entry.deepWork).reduce((sum, entry) => sum + entry.duration, 0);
  const totalMinutes = entries.reduce((sum, entry) => sum + entry.duration, 0);
  const completion = average(entries.map((entry) => entry.completionRating));
  const deepRatio = totalMinutes === 0 ? 0 : deepMinutes / totalMinutes;

  return clamp(Math.round(completion * 6 + Math.min(deepMinutes, 240) / 6 + deepRatio * 20), 0, 100);
}

export function scoreFitness(entries: FitnessEntry[]) {
  if (entries.length === 0) {
    return 45;
  }

  const completedEntries = entries.filter((entry) => entry.completed);
  if (completedEntries.length === 0) {
    return 28;
  }

  const totalDuration = completedEntries.reduce((sum, entry) => sum + entry.duration, 0);
  const avgIntensity = average(completedEntries.map((entry) => entry.intensity));
  return clamp(Math.round(totalDuration / 2 + avgIntensity * 6), 0, 100);
}

export function scoreNutrition(entries: NutritionEntry[]) {
  if (entries.length === 0) {
    return 40;
  }

  const quality = average(entries.map((entry) => entry.qualityRating));
  const proteinHitRate = entries.filter((entry) => entry.proteinHit).length / entries.length;
  const hydration = entries.reduce((sum, entry) => sum + entry.hydrationLiters, 0);

  return clamp(Math.round(quality * 7 + proteinHitRate * 20 + Math.min(hydration, 3) * 10), 0, 100);
}

export function scoreRecovery(entry: RecoveryEntry) {
  const sleepScore = clamp((entry.sleepHours / 8) * 40, 0, 40);
  const qualityScore = clamp(entry.sleepQuality * 4, 0, 30);
  const energyScore = clamp(entry.energy * 3, 0, 20);
  const stressPenalty = clamp(entry.stress * 2, 0, 20);
  return clamp(Math.round(sleepScore + qualityScore + energyScore - stressPenalty + 10), 0, 100);
}

function contributor(label: string, impact: number): ScoreContributor {
  return {
    label,
    impact,
    tone: impact >= 0 ? "good" : "bad",
  };
}

export function buildContributors(log: Omit<DayLog, "computedScore" | "insightSummary" | "topContributors" | "weakAreas" | "nextDayPlan">) {
  const results: ScoreContributor[] = [];
  const deepMinutes = log.workEntries.filter((entry) => entry.deepWork).reduce((sum, entry) => sum + entry.duration, 0);
  const completedWorkout = log.fitnessEntries.some((entry) => entry.completed);
  const hydration = log.nutritionEntries.reduce((sum, entry) => sum + entry.hydrationLiters, 0);

  if (deepMinutes >= 120) {
    results.push(contributor(`${deepMinutes} min of deep work`, 12));
  } else if (deepMinutes < 60) {
    results.push(contributor("Limited deep work time", -8));
  }

  results.push(contributor(completedWorkout ? "Completed workout" : "Missed training", completedWorkout ? 8 : -8));

  if (hydration >= 2) {
    results.push(contributor("Hydration above 2L", 6));
  } else {
    results.push(contributor("Hydration below target", -5));
  }

  if (log.recoveryEntry.sleepHours < 6) {
    results.push(contributor("Low sleep", -10));
  } else if (log.recoveryEntry.sleepHours >= 7.5) {
    results.push(contributor("Sleep supported recovery", 9));
  }

  return results.slice(0, 4);
}

export function buildWeakAreas(log: Omit<DayLog, "computedScore" | "insightSummary" | "topContributors" | "weakAreas" | "nextDayPlan">) {
  const weakAreas: string[] = [];

  if (scoreWork(log.workEntries) < 55) {
    weakAreas.push("Work consistency");
  }
  if (scoreFitness(log.fitnessEntries) < 55) {
    weakAreas.push("Training follow-through");
  }
  if (scoreNutrition(log.nutritionEntries) < 55) {
    weakAreas.push("Nutrition consistency");
  }
  if (scoreRecovery(log.recoveryEntry) < 55) {
    weakAreas.push("Recovery quality");
  }

  return weakAreas.length > 0 ? weakAreas : ["No major weak areas"];
}

export function buildInsightSummary(score: number, contributors: ScoreContributor[], weakAreas: string[]) {
  const topPositive = contributors.find((entry) => entry.impact > 0)?.label;
  const topNegative = contributors.find((entry) => entry.impact < 0)?.label;

  if (score >= 75) {
    return `${topPositive ?? "Your structure"} helped create a high-quality day.`;
  }
  if (score >= 55) {
    return `${topPositive ?? "Some steady habits"} kept the day on track, but ${weakAreas[0].toLowerCase()} held it back.`;
  }
  return `${topNegative ?? weakAreas[0]} reduced the day’s momentum and should shape tomorrow’s recovery plan.`;
}

export function buildNextDayPlan(log: Omit<DayLog, "computedScore" | "insightSummary" | "topContributors" | "weakAreas" | "nextDayPlan">): NextDayPlan {
  const workScore = scoreWork(log.workEntries);
  const fitnessScore = scoreFitness(log.fitnessEntries);
  const nutritionScore = scoreNutrition(log.nutritionEntries);
  const recoveryScore = scoreRecovery(log.recoveryEntry);

  return {
    workTarget:
      workScore < 60
        ? "Protect two distraction-free blocks and cut your task list to one true priority."
        : "Repeat the current focus rhythm and front-load your hardest task.",
    workoutSuggestion:
      fitnessScore < 60
        ? "Choose a low-friction session tomorrow: 20-30 minutes is enough to rebuild momentum."
        : "Keep the workout consistent, but match intensity to your recovery.",
    nutritionReminder:
      nutritionScore < 60
        ? "Pre-decide your first protein-heavy meal and keep water visible all day."
        : "Stick with the meal timing and hydration pattern that already worked.",
    recoveryReminder:
      recoveryScore < 60
        ? "Guard your sleep window tonight before pushing harder tomorrow."
        : "Keep recovery steady so today’s gains are repeatable.",
  };
}

export function buildAiFallback(score: number, contributors: ScoreContributor[], weakAreas: string[]) {
  const positives = contributors.filter((item) => item.impact > 0).map((item) => item.label.toLowerCase());
  const negatives = contributors.filter((item) => item.impact < 0).map((item) => item.label.toLowerCase());

  if (score >= 75) {
    return `Strong day overall. The biggest lift came from ${positives[0] ?? "consistent execution"}, and your main job is to make it repeatable tomorrow.`;
  }

  return `Mixed day overall. ${negatives[0] ?? weakAreas[0]} limited momentum, while ${positives[0] ?? "some positive habits"} kept things from slipping further.`;
}

export function computeDailyLog(
  profile: UserProfile,
  input: Omit<DayLog, "computedScore" | "insightSummary" | "topContributors" | "weakAreas" | "nextDayPlan">,
): DayLog {
  const workScore = scoreWork(input.workEntries);
  const fitnessScore = scoreFitness(input.fitnessEntries);
  const nutritionScore = scoreNutrition(input.nutritionEntries);
  const recoveryScore = scoreRecovery(input.recoveryEntry);
  const weighted =
    workScore * profile.scoringWeights.work +
    fitnessScore * profile.scoringWeights.fitness +
    nutritionScore * profile.scoringWeights.nutrition +
    recoveryScore * profile.scoringWeights.recovery;
  const blendedScore = Math.round(weighted * 0.88 + input.selfRating * 10 * 0.12);
  const contributors = buildContributors(input);
  const weakAreas = buildWeakAreas(input);

  return {
    ...input,
    computedScore: clamp(blendedScore, 0, 100),
    topContributors: contributors,
    weakAreas,
    insightSummary: buildInsightSummary(blendedScore, contributors, weakAreas),
    aiSummary: buildAiFallback(blendedScore, contributors, weakAreas),
    nextDayPlan: buildNextDayPlan(input),
  };
}

export function computeWeeklyAverage(logs: DayLog[]) {
  if (logs.length === 0) {
    return 0;
  }
  return Math.round(average(logs.map((log) => log.computedScore)));
}

export function compareToBaseline(logs: DayLog[]) {
  if (logs.length < 2) {
    return 0;
  }

  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.slice(-3);
  const previous = sorted.slice(Math.max(0, sorted.length - 6), Math.max(0, sorted.length - 3));
  const recentAverage = computeWeeklyAverage(recent);
  const previousAverage = computeWeeklyAverage(previous);

  return recentAverage - previousAverage;
}


