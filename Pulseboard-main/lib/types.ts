export type ScoringWeights = {
  work: number;
  fitness: number;
  nutrition: number;
  recovery: number;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  workGoal: string;
  workSchedule: string;
  fitnessGoal: string;
  gymFrequency: number;
  nutritionFocus: string;
  productiveDayDefinition: string;
  scoringWeights: ScoringWeights;
  premium: boolean;
};

export type WorkEntry = {
  id: string;
  duration: number;
  category: string;
  deepWork: boolean;
  completionRating: number;
};

export type FitnessEntry = {
  id: string;
  workoutType: string;
  duration: number;
  intensity: number;
  completed: boolean;
};

export type NutritionEntry = {
  id: string;
  mealType: string;
  qualityRating: number;
  proteinHit: boolean;
  hydrationLiters: number;
};

export type RecoveryEntry = {
  sleepHours: number;
  sleepQuality: number;
  energy: number;
  stress: number;
};

export type ScoreContributor = {
  label: string;
  impact: number;
  tone: "good" | "bad";
};

export type NextDayPlan = {
  workTarget: string;
  workoutSuggestion: string;
  nutritionReminder: string;
  recoveryReminder: string;
};

export type DayLog = {
  date: string;
  notes: string;
  selfRating: number;
  workEntries: WorkEntry[];
  fitnessEntries: FitnessEntry[];
  nutritionEntries: NutritionEntry[];
  recoveryEntry: RecoveryEntry;
  computedScore: number;
  insightSummary: string;
  aiSummary?: string;
  topContributors: ScoreContributor[];
  weakAreas: string[];
  nextDayPlan: NextDayPlan;
};

export type UserWorkspace = {
  profile: UserProfile;
  dayLogs: DayLog[];
};

export type AppState = {
  users: UserWorkspace[];
  activeUserId: string | null;
};
