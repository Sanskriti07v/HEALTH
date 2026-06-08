import type { AppState, DayLog, UserProfile, UserWorkspace } from "./types.ts";

const today = new Date();

function isoDate(offset = 0) {
  const value = new Date(today);
  value.setDate(today.getDate() + offset);
  return value.toISOString().slice(0, 10);
}

export const defaultProfile: UserProfile = {
  id: "user-avery",
  name: "Avery",
  email: "avery@pulseboard.app",
  workGoal: "Protect 4 hours of real focus and move the top priority forward.",
  workSchedule: "08:30 - 18:00",
  fitnessGoal: "Train 4 times a week with steady energy, not burnout.",
  gymFrequency: 4,
  nutritionFocus: "High-protein meals and consistent hydration.",
  productiveDayDefinition:
    "A productive day means focused work, a completed workout or recovery choice, and meals that support energy.",
  scoringWeights: {
    work: 0.4,
    fitness: 0.2,
    nutrition: 0.2,
    recovery: 0.2,
  },
  premium: false,
};

export const starterLogs: DayLog[] = [
  {
    date: isoDate(-6),
    notes: "Strong work blocks and a quick evening lift.",
    selfRating: 8,
    workEntries: [
      { id: "w1", duration: 150, category: "Deep focus", deepWork: true, completionRating: 8 },
      { id: "w2", duration: 90, category: "Meetings", deepWork: false, completionRating: 7 },
    ],
    fitnessEntries: [{ id: "f1", workoutType: "Upper body", duration: 45, intensity: 7, completed: true }],
    nutritionEntries: [
      { id: "n1", mealType: "Lunch", qualityRating: 8, proteinHit: true, hydrationLiters: 1.2 },
      { id: "n2", mealType: "Dinner", qualityRating: 7, proteinHit: true, hydrationLiters: 0.8 },
    ],
    recoveryEntry: { sleepHours: 7.5, sleepQuality: 8, energy: 8, stress: 4 },
    computedScore: 82,
    insightSummary: "Deep work and a completed workout lifted the day.",
    aiSummary: "You performed best when focus blocks came before meetings and meals stayed consistent.",
    topContributors: [
      { label: "150 min of deep work", impact: 14, tone: "good" },
      { label: "Completed workout", impact: 8, tone: "good" },
      { label: "Hydration above 2L", impact: 6, tone: "good" },
    ],
    weakAreas: ["No recovery break between meetings"],
    nextDayPlan: {
      workTarget: "Protect two 90-minute focus blocks before noon.",
      workoutSuggestion: "Keep training volume moderate and go earlier if possible.",
      nutritionReminder: "Repeat the high-protein lunch pattern.",
      recoveryReminder: "Aim for another 7.5h sleep window.",
    },
  },
  {
    date: isoDate(-3),
    notes: "Busy workday, skipped gym, meals slipped late.",
    selfRating: 5,
    workEntries: [
      { id: "w3", duration: 120, category: "Deep focus", deepWork: true, completionRating: 6 },
      { id: "w4", duration: 140, category: "Admin", deepWork: false, completionRating: 5 },
    ],
    fitnessEntries: [{ id: "f2", workoutType: "Mobility", duration: 0, intensity: 0, completed: false }],
    nutritionEntries: [{ id: "n3", mealType: "Lunch", qualityRating: 5, proteinHit: false, hydrationLiters: 0.7 }],
    recoveryEntry: { sleepHours: 5.5, sleepQuality: 5, energy: 4, stress: 8 },
    computedScore: 48,
    insightSummary: "Low sleep and missed movement dragged productivity down.",
    aiSummary: "Your work output held up, but low recovery and missed training reduced overall stability.",
    topContributors: [
      { label: "Deep work still happened", impact: 7, tone: "good" },
      { label: "Low sleep", impact: -10, tone: "bad" },
      { label: "Skipped workout", impact: -8, tone: "bad" },
    ],
    weakAreas: ["Recovery", "Nutrition consistency"],
    nextDayPlan: {
      workTarget: "Lower the task load and finish one meaningful priority.",
      workoutSuggestion: "Do a 20-30 minute low-friction workout.",
      nutritionReminder: "Plan protein earlier in the day and carry water visibly.",
      recoveryReminder: "Protect bedtime tonight before pushing intensity again.",
    },
  },
];

export const starterWorkspace: UserWorkspace = {
  profile: defaultProfile,
  dayLogs: starterLogs,
};

export const initialState: AppState = {
  users: [starterWorkspace],
  activeUserId: defaultProfile.id,
};
