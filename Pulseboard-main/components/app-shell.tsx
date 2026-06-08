"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { defaultProfile, initialState } from "@/lib/defaults";
import { computeDailyLog, compareToBaseline, computeWeeklyAverage } from "@/lib/scoring";
import { loadState, saveState } from "@/lib/storage";
import type {
  AppState,
  DayLog,
  FitnessEntry,
  NutritionEntry,
  RecoveryEntry,
  UserProfile,
  UserWorkspace,
  WorkEntry,
} from "@/lib/types";

type View = "dashboard" | "log" | "review" | "history" | "billing" | "onboarding";

const today = new Date().toISOString().slice(0, 10);

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeProfileId() {
  return `user-${Math.random().toString(36).slice(2, 10)}`;
}

const emptyRecovery: RecoveryEntry = {
  sleepHours: 7,
  sleepQuality: 7,
  energy: 7,
  stress: 4,
};

const navItems: { id: View; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "log", label: "Daily log" },
  { id: "review", label: "Review" },
  { id: "history", label: "History" },
  { id: "billing", label: "Billing" },
  { id: "onboarding", label: "Profile" },
];

function createBlankProfile(): UserProfile {
  return {
    ...defaultProfile,
    id: makeProfileId(),
    name: "",
    email: "",
    workGoal: "",
    workSchedule: "09:00 - 18:00",
    fitnessGoal: "",
    gymFrequency: 3,
    nutritionFocus: "",
    productiveDayDefinition: "",
    premium: false,
  };
}

export function AppShell({ initialView = "dashboard" }: { initialView?: View }) {
  const [state, setState] = useState<AppState>(initialState);
  const [view, setView] = useState<View>(initialView);
  const [hydrated, setHydrated] = useState(false);
  const [profileDraft, setProfileDraft] = useState<UserProfile>(defaultProfile);
  const [editingUserId, setEditingUserId] = useState<string | null>(defaultProfile.id);
  const [notes, setNotes] = useState("");
  const [selfRating, setSelfRating] = useState(7);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [fitnessEntries, setFitnessEntries] = useState<FitnessEntry[]>([]);
  const [nutritionEntries, setNutritionEntries] = useState<NutritionEntry[]>([]);
  const [recoveryEntry, setRecoveryEntry] = useState<RecoveryEntry>(emptyRecovery);

  useEffect(() => {
    const loaded = loadState();
    setState(loaded);
    const active = loaded.users.find((item) => item.profile.id === loaded.activeUserId) ?? loaded.users[0];
    if (active) {
      setProfileDraft(active.profile);
      setEditingUserId(active.profile.id);
    } else {
      setProfileDraft(createBlankProfile());
      setEditingUserId(null);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      saveState(state);
    }
  }, [hydrated, state]);

  const activeWorkspace = useMemo(() => {
    return state.users.find((item) => item.profile.id === state.activeUserId) ?? state.users[0] ?? null;
  }, [state]);

  const logs = useMemo(() => {
    const dayLogs = activeWorkspace?.dayLogs ?? [];
    return [...dayLogs].sort((a, b) => b.date.localeCompare(a.date));
  }, [activeWorkspace]);

  const todayLog = logs.find((log) => log.date === today);
  const latestLog = todayLog ?? logs[0];
  const hasDraftProgress = workEntries.length > 0 || fitnessEntries.length > 0 || nutritionEntries.length > 0 || notes.trim().length > 0;
  const draftStepsCompleted = [
    workEntries.length > 0,
    fitnessEntries.length > 0,
    nutritionEntries.length > 0,
    recoveryEntry.sleepHours !== emptyRecovery.sleepHours ||
      recoveryEntry.sleepQuality !== emptyRecovery.sleepQuality ||
      recoveryEntry.energy !== emptyRecovery.energy ||
      recoveryEntry.stress !== emptyRecovery.stress,
  ].filter(Boolean).length;
  const weeklyAverage = computeWeeklyAverage(logs.slice(0, 7));
  const baselineDelta = compareToBaseline(logs.slice(0, 7));
  const profile = activeWorkspace?.profile ?? null;

  function updateActiveWorkspace(updater: (workspace: UserWorkspace) => UserWorkspace) {
    setState((current) => ({
      ...current,
      users: current.users.map((workspace) =>
        workspace.profile.id === current.activeUserId ? updater(workspace) : workspace,
      ),
    }));
  }

  function resetLogForm() {
    setNotes("");
    setSelfRating(7);
    setWorkEntries([]);
    setFitnessEntries([]);
    setNutritionEntries([]);
    setRecoveryEntry(emptyRecovery);
  }

  function switchUser(userId: string) {
    const workspace = state.users.find((item) => item.profile.id === userId);
    if (!workspace) {
      return;
    }

    setState((current) => ({ ...current, activeUserId: userId }));
    setProfileDraft(workspace.profile);
    setEditingUserId(userId);
    resetLogForm();
    setView(initialView === "billing" ? "billing" : "dashboard");
  }

  function startNewUser() {
    setProfileDraft(createBlankProfile());
    setEditingUserId(null);
    setView("onboarding");
  }

  function saveProfile() {
    if (!profileDraft.name.trim() || !profileDraft.email.trim()) {
      return;
    }

    if (editingUserId) {
      setState((current) => ({
        ...current,
        users: current.users.map((workspace) =>
          workspace.profile.id === editingUserId ? { ...workspace, profile: profileDraft } : workspace,
        ),
        activeUserId: profileDraft.id,
      }));
    } else {
      setState((current) => ({
        ...current,
        users: [...current.users, { profile: profileDraft, dayLogs: [] }],
        activeUserId: profileDraft.id,
      }));
    }

    setEditingUserId(profileDraft.id);
    setView(initialView === "billing" ? "billing" : "dashboard");
  }

  function submitDayReview() {
    if (!profile) {
      return;
    }

    const log = computeDailyLog(profile, {
      date: today,
      notes,
      selfRating,
      workEntries,
      fitnessEntries,
      nutritionEntries,
      recoveryEntry,
    });

    updateActiveWorkspace((workspace) => ({
      ...workspace,
      dayLogs: [log, ...workspace.dayLogs.filter((item) => item.date !== today)],
    }));
    resetLogForm();
    setView("review");
  }

  function removeLog(date: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      dayLogs: workspace.dayLogs.filter((log) => log.date !== date),
    }));
  }

  const needsOnboarding = !profile;

  useEffect(() => {
    if (needsOnboarding) {
      setView("onboarding");
    }
  }, [needsOnboarding]);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div>
            Pulseboard
            <div className="muted">Productivity, training, nutrition, recovery</div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="user-switcher">
            <label htmlFor="userSelect" className="sr-only">
              Select user
            </label>
            <select id="userSelect" value={state.activeUserId ?? ""} onChange={(e) => switchUser(e.target.value)}>
              {state.users.map((workspace) => (
                <option key={workspace.profile.id} value={workspace.profile.id}>
                  {workspace.profile.name || workspace.profile.email}
                </option>
              ))}
            </select>
            <button className="btn-secondary" type="button" onClick={startNewUser}>
              New user
            </button>
          </div>

          <nav className="nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={view === item.id ? "active" : ""}
                onClick={() => setView(item.id)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <ThemeToggle />
        </div>
      </header>

      {view === "dashboard" && (
        <DashboardView
          profile={profile}
          latestLog={latestLog}
          weeklyAverage={weeklyAverage}
          baselineDelta={baselineDelta}
          totalLogs={logs.length}
          hasDraftProgress={hasDraftProgress}
          draftStepsCompleted={draftStepsCompleted}
          onStartLogging={() => setView("log")}
          onResumeToday={() => setView("log")}
          onEditProfile={() => {
            setProfileDraft(profile ?? createBlankProfile());
            setEditingUserId(profile?.id ?? null);
            setView("onboarding");
          }}
          onOpenBilling={() => setView("billing")}
        />
      )}

      {view === "log" && (
        <LogView
          userName={profile?.name ?? "User"}
          notes={notes}
          selfRating={selfRating}
          setNotes={setNotes}
          setSelfRating={setSelfRating}
          workEntries={workEntries}
          setWorkEntries={setWorkEntries}
          fitnessEntries={fitnessEntries}
          setFitnessEntries={setFitnessEntries}
          nutritionEntries={nutritionEntries}
          setNutritionEntries={setNutritionEntries}
          recoveryEntry={recoveryEntry}
          setRecoveryEntry={setRecoveryEntry}
          onSubmit={submitDayReview}
        />
      )}

      {view === "review" && <ReviewView log={latestLog} premium={profile?.premium ?? false} userName={profile?.name ?? "User"} />}

      {view === "history" && <HistoryView logs={logs} premium={profile?.premium ?? false} userName={profile?.name ?? "User"} onDelete={removeLog} />}

      {view === "billing" && (
        <BillingView
          profile={profile}
          logsCount={logs.length}
          onUpgrade={() =>
            updateActiveWorkspace((workspace) => ({
              ...workspace,
              profile: { ...workspace.profile, premium: true },
            }))
          }
          onDowngrade={() =>
            updateActiveWorkspace((workspace) => ({
              ...workspace,
              profile: { ...workspace.profile, premium: false },
            }))
          }
          onEditProfile={() => {
            setProfileDraft(profile ?? createBlankProfile());
            setEditingUserId(profile?.id ?? null);
            setView("onboarding");
          }}
        />
      )}

      {view === "onboarding" && (
        <OnboardingView
          profileDraft={profileDraft}
          setProfileDraft={setProfileDraft}
          onSave={saveProfile}
          onTrackScore={() => {
            saveProfile();
            setView("log");
          }}
          isNewUser={!editingUserId}
        />
      )}
    </main>
  );
}

function DashboardView({
  profile,
  latestLog,
  weeklyAverage,
  baselineDelta,
  totalLogs,
  hasDraftProgress,
  draftStepsCompleted,
  onStartLogging,
  onResumeToday,
  onEditProfile,
  onOpenBilling,
}: {
  profile: UserProfile | null;
  latestLog?: DayLog;
  weeklyAverage: number;
  baselineDelta: number;
  totalLogs: number;
  hasDraftProgress: boolean;
  draftStepsCompleted: number;
  onStartLogging: () => void;
  onResumeToday: () => void;
  onEditProfile: () => void;
  onOpenBilling: () => void;
}) {
  const hasScore = Boolean(latestLog);
  const score = latestLog?.computedScore ?? null;
  const scoreValue = score ?? 0;
  const scoreAngle = `${Math.round((scoreValue / 100) * 360)}deg`;

  return (
    <>
      <section className="hero-card">
        <div className="hero-grid">
          <div>
            <div className="eyebrow">{profile ? `${profile.name}'s workspace` : "Daily Operating System"}</div>
            <h1>Track the day that actually makes you productive.</h1>
            <p>
              Pulseboard now keeps each user's profile, logs, score trends, and planning history in their own local
              workspace so records do not get mixed together.
            </p>
            <div className="hero-actions">
              <button className="btn" type="button" onClick={onStartLogging}>
                Log today
              </button>
              <button className="btn-secondary" type="button" onClick={onEditProfile}>
                Edit profile
              </button>
              <button className="btn-ghost" type="button" onClick={onOpenBilling}>
                Billing
              </button>
            </div>
            {profile && (
              <div className="pill-row" style={{ marginTop: 18 }}>
                <span className="pill">{profile.workGoal || "Set your work goal"}</span>
                <span className="pill warn">{profile.fitnessGoal || "Set your fitness goal"}</span>
              </div>
            )}
          </div>

          <div className="panel">
            <div className={`score-ring ${hasScore ? "" : "score-ring-empty"}`} style={{ ["--score-angle" as string]: scoreAngle }}>
              <div className="score-value">
                <span className="muted">Latest score</span>
                <strong>{hasScore ? scoreValue : "--"}</strong>
                <span>{hasScore ? (scoreValue >= 75 ? "High quality" : scoreValue >= 55 ? "Steady" : "Needs reset") : "Complete today to see your score"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="content-grid">
        <div className="stack">
          <div className="metrics-grid">
            <article className="metric-card">
              <span className="eyebrow">7-day average</span>
              <strong>{hasScore ? weeklyAverage : "--"}</strong>
              <p>{hasScore ? "Tracks how repeatable your system has been over the last week." : "Your weekly score trend appears after the first completed review."}</p>
            </article>
            <article className="metric-card">
              <span className="eyebrow">Baseline delta</span>
              <strong>{hasScore ? (baselineDelta >= 0 ? `+${baselineDelta}` : baselineDelta) : "--"}</strong>
              <p>{hasScore ? "Compares the last three days against the previous three." : "Baseline movement becomes useful once you log a few days."}</p>
            </article>
            <article className="metric-card">
              <span className="eyebrow">Today's progress</span>
              <strong>{draftStepsCompleted}/4</strong>
              <p>{hasDraftProgress ? "You already started today. Resume logging to finish your score." : "Work, fitness, nutrition, and recovery build today's score."}</p>
            </article>
          </div>

          <article className="panel">
            <div className="section-header">
              <h2>Today's story</h2>
              <span className="pill">{latestLog?.date ?? "No log yet"}</span>
            </div>
            {latestLog ? (
              <div className="stack">
                <div className="callout">
                  <strong>{latestLog.insightSummary}</strong>
                  <p style={{ marginTop: 8 }}>{latestLog.aiSummary}</p>
                </div>
                <div className="entries-grid">
                  {latestLog.topContributors.map((item) => (
                    <div className="entry-card" key={item.label}>
                      <span className={`pill ${item.tone === "bad" ? "bad" : ""}`}>
                        {item.tone === "good" ? "Lift" : "Drag"}
                      </span>
                      <strong>{item.impact > 0 ? `+${item.impact}` : item.impact}</strong>
                      <p>{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="empty-card dashboard-empty-state">
                <h3>Start today's score</h3>
                <p>Your dashboard should help you act, not just sit empty. Begin today's progress and Pulseboard will turn it into a score and practical suggestions.</p>
                <div className="progress-grid">
                  <div className="progress-step">
                    <strong>1. Work</strong>
                    <p>Log one focused work block or your most meaningful task.</p>
                  </div>
                  <div className="progress-step">
                    <strong>2. Fitness</strong>
                    <p>Add your workout, walk, or recovery movement for the day.</p>
                  </div>
                  <div className="progress-step">
                    <strong>3. Nutrition</strong>
                    <p>Track your meals, protein target, and hydration.</p>
                  </div>
                  <div className="progress-step">
                    <strong>4. Recovery</strong>
                    <p>Set sleep, energy, and stress so the app can personalize suggestions.</p>
                  </div>
                </div>
                <div className="hero-actions">
                  <button className="btn" type="button" onClick={hasDraftProgress ? onResumeToday : onStartLogging}>
                    {hasDraftProgress ? "Resume today's progress" : "Start today's progress"}
                  </button>
                  <button className="btn-secondary" type="button" onClick={onEditProfile}>
                    Tune goals first
                  </button>
                </div>
              </div>
            )}
          </article>
        </div>

        <div className="stack">
          <article className="panel">
            <div className="section-header">
              <h2>Tomorrow plan</h2>
              <span className="pill warn">{profile?.premium ? "Premium" : "Free preview"}</span>
            </div>
            {latestLog ? (
              <div className="list">
                <div className="callout">
                  <strong>Work</strong>
                  <p>{latestLog.nextDayPlan.workTarget}</p>
                </div>
                <div className="callout">
                  <strong>Training</strong>
                  <p>{latestLog.nextDayPlan.workoutSuggestion}</p>
                </div>
                <div className="callout">
                  <strong>Nutrition + recovery</strong>
                  <p>
                    {latestLog.nextDayPlan.nutritionReminder} {latestLog.nextDayPlan.recoveryReminder}
                  </p>
                </div>
              </div>
            ) : (
              <div className="list">
                <div className="callout">
                  <strong>Suggested first target</strong>
                  <p>Log one work block, one movement choice, and your main meal so the app can generate a meaningful first score.</p>
                </div>
                <div className="callout">
                  <strong>What you'll get</strong>
                  <p>As soon as you complete today's review, Pulseboard will show your daily score, key drivers, and a better plan for tomorrow.</p>
                </div>
                <div className="callout">
                  <strong>Fastest path</strong>
                  <p>Start with the Daily log and fill work, recovery, and at least one meal. That's enough to make the first suggestion useful.</p>
                </div>
              </div>
            )}
          </article>

          <article className="panel">
            <h2>Profile defaults</h2>
            {profile ? (
              <div className="list">
                <div className="split">
                  <span className="muted">Email</span>
                  <strong>{profile.email}</strong>
                </div>
                <div className="split">
                  <span className="muted">Work schedule</span>
                  <strong>{profile.workSchedule}</strong>
                </div>
                <div className="split">
                  <span className="muted">Gym frequency</span>
                  <strong>{profile.gymFrequency} / week</strong>
                </div>
              </div>
            ) : (
              <p>Create your profile to set goals and scoring weights.</p>
            )}
          </article>
        </div>
      </section>
    </>
  );
}

function LogView(props: {
  userName: string;
  notes: string;
  selfRating: number;
  setNotes: (value: string) => void;
  setSelfRating: (value: number) => void;
  workEntries: WorkEntry[];
  setWorkEntries: (entries: WorkEntry[]) => void;
  fitnessEntries: FitnessEntry[];
  setFitnessEntries: (entries: FitnessEntry[]) => void;
  nutritionEntries: NutritionEntry[];
  setNutritionEntries: (entries: NutritionEntry[]) => void;
  recoveryEntry: RecoveryEntry;
  setRecoveryEntry: (entry: RecoveryEntry) => void;
  onSubmit: () => void;
}) {
  return (
    <section className="stack">
      <div className="hero-card">
        <div className="section-header">
          <div>
            <div className="eyebrow">{props.userName}'s manual logging</div>
            <h1>Build today's signal.</h1>
          </div>
          <button className="btn" type="button" onClick={props.onSubmit}>
            Save daily review
          </button>
        </div>
        <div className="form-grid two">
          <div>
            <label htmlFor="notes">Day notes</label>
            <textarea id="notes" value={props.notes} onChange={(e) => props.setNotes(e.target.value)} />
          </div>
          <div className="stack">
            <div>
              <label htmlFor="selfRating">How productive did today feel? ({props.selfRating}/10)</label>
              <input
                id="selfRating"
                max={10}
                min={1}
                type="range"
                value={props.selfRating}
                onChange={(e) => props.setSelfRating(Number(e.target.value))}
              />
            </div>
            <RecoveryEditor value={props.recoveryEntry} onChange={props.setRecoveryEntry} />
          </div>
        </div>
      </div>

      <div className="entries-grid">
        <WorkEditor entries={props.workEntries} onChange={props.setWorkEntries} />
        <FitnessEditor entries={props.fitnessEntries} onChange={props.setFitnessEntries} />
        <NutritionEditor entries={props.nutritionEntries} onChange={props.setNutritionEntries} />
      </div>
    </section>
  );
}

function ReviewView({ log, premium, userName }: { log?: DayLog; premium: boolean; userName: string }) {
  if (!log) {
    return (
      <div className="empty-card">
        <h2>No review available yet</h2>
        <p>Complete a daily log to generate your score, contributors, and tomorrow plan.</p>
      </div>
    );
  }

  return (
    <section className="stack">
      <div className="hero-card">
        <div className="section-header">
          <div>
            <div className="eyebrow">{userName}'s end-of-day review</div>
            <h1>{log.computedScore} / 100</h1>
          </div>
          <span className={`pill ${premium ? "" : "warn"}`}>{premium ? "Premium insights on" : "AI fallback mode"}</span>
        </div>
        <p>{log.insightSummary}</p>
        <div className="callout">
          <strong>Summary</strong>
          <p style={{ marginTop: 8 }}>{log.aiSummary}</p>
        </div>
      </div>

      <div className="content-grid">
        <article className="panel">
          <h2>Top contributors</h2>
          <div className="list">
            {log.topContributors.map((item) => (
              <div className="callout" key={item.label}>
                <div className="split">
                  <strong>{item.label}</strong>
                  <span className={`pill ${item.tone === "bad" ? "bad" : ""}`}>
                    {item.impact > 0 ? `+${item.impact}` : item.impact}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <h2>Tomorrow recommendations</h2>
          <div className="list">
            <div className="callout">
              <strong>Work</strong>
              <p>{log.nextDayPlan.workTarget}</p>
            </div>
            <div className="callout">
              <strong>Workout</strong>
              <p>{log.nextDayPlan.workoutSuggestion}</p>
            </div>
            <div className="callout">
              <strong>Recovery</strong>
              <p>{log.nextDayPlan.recoveryReminder}</p>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

function HistoryView({ logs, premium, userName, onDelete }: { logs: DayLog[]; premium: boolean; userName: string; onDelete: (date: string) => void }) {
  const visibleLogs = premium ? logs : logs.slice(0, 7);
  const maxScore = Math.max(...visibleLogs.map((log) => log.computedScore), 100);

  return (
    <section className="stack">
      <div className="hero-card">
        <div className="section-header">
          <div>
            <div className="eyebrow">{userName}'s history and trends</div>
            <h1>Patterns beat motivation.</h1>
          </div>
          <span className={`pill ${premium ? "" : "warn"}`}>
            {premium ? "Unlimited history" : "Free tier: 7-day history"}
          </span>
        </div>
        <div className="mini-chart">
          {visibleLogs
            .slice()
            .reverse()
            .map((log) => (
              <div className="mini-bar" key={log.date} style={{ height: `${Math.max(28, (log.computedScore / maxScore) * 140)}px` }}>
                <strong>{log.computedScore}</strong>
                <span>{log.date.slice(5)}</span>
              </div>
            ))}
        </div>
      </div>

      <div className="history-grid">
        {visibleLogs.map((log) => (
          <article className="entry-card" key={log.date}>
            <div className="section-header">
              <strong>{log.date}</strong>
              <button className="btn-ghost" type="button" onClick={() => onDelete(log.date)}>
                Remove
              </button>
            </div>
            <p>{log.insightSummary}</p>
            <div className="pill-row">
              <span className="pill">Score {log.computedScore}</span>
              <span className="pill warn">Self-rated {log.selfRating}/10</span>
            </div>
            <p style={{ marginTop: 12 }}>{log.notes}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function BillingView({
  profile,
  logsCount,
  onUpgrade,
  onDowngrade,
  onEditProfile,
}: {
  profile: UserProfile | null;
  logsCount: number;
  onUpgrade: () => void;
  onDowngrade: () => void;
  onEditProfile: () => void;
}) {
  const premium = profile?.premium ?? false;
  const planName = premium ? "Pulseboard Premium" : "Pulseboard Free";
  const monthlyPrice = premium ? "$12/mo" : "$0/mo";
  const renewalLabel = premium ? "Renews on April 23, 2026" : "Upgrade any time";

  return (
    <section className="stack">
      <div className="hero-card">
        <div className="section-header">
          <div>
            <div className="eyebrow">Billing and plan</div>
            <h1>Choose the depth you want from Pulseboard.</h1>
          </div>
          <span className={`pill ${premium ? "" : "warn"}`}>{premium ? "Premium active" : "Free plan"}</span>
        </div>
        <p>
          Manage the active user's plan, compare what unlocks with Premium, and keep billing separate from other users
          on the same device.
        </p>
        <div className="hero-actions">
          <button className={premium ? "btn-secondary" : "btn"} type="button" onClick={premium ? onDowngrade : onUpgrade}>
            {premium ? "Switch to free" : "Upgrade to Premium"}
          </button>
          <button className="btn-ghost" type="button" onClick={onEditProfile}>
            Update profile
          </button>
          <Link className="btn-ghost" href="/">
            Open dashboard route
          </Link>
        </div>
      </div>

      <div className="content-grid">
        <article className="panel">
          <div className="section-header">
            <h2>Current subscription</h2>
            <span className="pill">{planName}</span>
          </div>
          <div className="billing-summary-grid">
            <div className="entry-card billing-stat">
              <span className="eyebrow">Price</span>
              <strong>{monthlyPrice}</strong>
              <p>{renewalLabel}</p>
            </div>
            <div className="entry-card billing-stat">
              <span className="eyebrow">History access</span>
              <strong>{premium ? "Unlimited" : "7 days"}</strong>
              <p>{premium ? `${logsCount} logs available in this user's workspace.` : "Free tier shows the latest 7 reviews."}</p>
            </div>
            <div className="entry-card billing-stat">
              <span className="eyebrow">Tomorrow planning</span>
              <strong>{premium ? "Full detail" : "Preview"}</strong>
              <p>{premium ? "Richer recommendations stay unlocked in review and dashboard." : "Upgrade to keep full planning guidance visible."}</p>
            </div>
          </div>
        </article>

        <article className="panel">
          <div className="section-header">
            <h2>Plan comparison</h2>
            <Link className="billing-inline-link" href="/billing">
              Direct billing URL
            </Link>
          </div>
          <div className="list">
            <PlanRow label="Daily score + review" freeValue="Included" premiumValue="Included" />
            <PlanRow label="History retention" freeValue="7 days" premiumValue="Unlimited" />
            <PlanRow label="Tomorrow plan depth" freeValue="Preview" premiumValue="Full recommendations" />
            <PlanRow label="Progress visibility" freeValue="Basic" premiumValue="Long-term pattern tracking" />
          </div>
        </article>
      </div>
    </section>
  );
}

function PlanRow({ label, freeValue, premiumValue }: { label: string; freeValue: string; premiumValue: string }) {
  return (
    <div className="plan-row">
      <div>
        <strong>{label}</strong>
        <p style={{ marginTop: 6 }}>See how access changes between the free workspace and Premium.</p>
      </div>
      <div className="plan-values">
        <span className="pill warn">{freeValue}</span>
        <span className="pill">{premiumValue}</span>
      </div>
    </div>
  );
}

function OnboardingView({
  profileDraft,
  setProfileDraft,
  onSave,
  onTrackScore,
  isNewUser,
}: {
  profileDraft: UserProfile;
  setProfileDraft: (profile: UserProfile) => void;
  onSave: () => void;
  onTrackScore: () => void;
  isNewUser: boolean;
}) {
  return (
    <section className="hero-card">
      <div className="section-header">
        <div>
          <div className="eyebrow">{isNewUser ? "Create user" : "Edit profile"}</div>
          <h1>{isNewUser ? "Create a personal workspace." : "Define what a strong day looks like."}</h1>
        </div>
        <div className="hero-actions">
          <button className="btn" type="button" onClick={onSave} disabled={!profileDraft.name.trim() || !profileDraft.email.trim()}>
            {isNewUser ? "Create user" : "Save profile"}
          </button>
          <button className="btn-secondary" type="button" onClick={onTrackScore} disabled={!profileDraft.name.trim() || !profileDraft.email.trim()}>
            Track score
          </button>
        </div>
      </div>
      <div className="form-grid two">
        <TextField label="Name" value={profileDraft.name} onChange={(value) => setProfileDraft({ ...profileDraft, name: value })} />
        <TextField label="Email" value={profileDraft.email} onChange={(value) => setProfileDraft({ ...profileDraft, email: value })} />
        <TextField label="Work schedule" value={profileDraft.workSchedule} onChange={(value) => setProfileDraft({ ...profileDraft, workSchedule: value })} />
        <div>
          <label htmlFor="gymFrequency">Gym frequency per week</label>
          <input
            id="gymFrequency"
            min={0}
            max={7}
            type="number"
            value={profileDraft.gymFrequency}
            onChange={(e) => setProfileDraft({ ...profileDraft, gymFrequency: Number(e.target.value) })}
          />
        </div>
        <TextAreaField label="Work goal" value={profileDraft.workGoal} onChange={(value) => setProfileDraft({ ...profileDraft, workGoal: value })} />
        <TextAreaField label="Fitness goal" value={profileDraft.fitnessGoal} onChange={(value) => setProfileDraft({ ...profileDraft, fitnessGoal: value })} />
        <TextAreaField label="Nutrition focus" value={profileDraft.nutritionFocus} onChange={(value) => setProfileDraft({ ...profileDraft, nutritionFocus: value })} />
        <TextAreaField
          label="Definition of a productive day"
          value={profileDraft.productiveDayDefinition}
          onChange={(value) => setProfileDraft({ ...profileDraft, productiveDayDefinition: value })}
        />
        <div className="stack">
          <label>Scoring weights</label>
          <WeightSlider label="Work" value={profileDraft.scoringWeights.work} onChange={(value) => setProfileDraft({ ...profileDraft, scoringWeights: { ...profileDraft.scoringWeights, work: value } })} />
          <WeightSlider label="Fitness" value={profileDraft.scoringWeights.fitness} onChange={(value) => setProfileDraft({ ...profileDraft, scoringWeights: { ...profileDraft.scoringWeights, fitness: value } })} />
          <WeightSlider label="Nutrition" value={profileDraft.scoringWeights.nutrition} onChange={(value) => setProfileDraft({ ...profileDraft, scoringWeights: { ...profileDraft.scoringWeights, nutrition: value } })} />
          <WeightSlider label="Recovery" value={profileDraft.scoringWeights.recovery} onChange={(value) => setProfileDraft({ ...profileDraft, scoringWeights: { ...profileDraft.scoringWeights, recovery: value } })} />
        </div>
      </div>
    </section>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label>{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function TextAreaField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label>{label}</label>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function WeightSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <div className="split">
        <span>{label}</span>
        <strong>{value.toFixed(2)}</strong>
      </div>
      <input max={1} min={0.05} step={0.05} type="range" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function RecoveryEditor({ value, onChange }: { value: RecoveryEntry; onChange: (entry: RecoveryEntry) => void }) {
  return (
    <div className="panel">
      <h2>Recovery snapshot</h2>
      <div className="form-grid two">
        <NumberField label="Sleep hours" value={value.sleepHours} max={12} min={0} step={0.5} onChange={(sleepHours) => onChange({ ...value, sleepHours })} />
        <NumberField label="Sleep quality" value={value.sleepQuality} max={10} min={1} step={1} onChange={(sleepQuality) => onChange({ ...value, sleepQuality })} />
        <NumberField label="Energy" value={value.energy} max={10} min={1} step={1} onChange={(energy) => onChange({ ...value, energy })} />
        <NumberField label="Stress" value={value.stress} max={10} min={1} step={1} onChange={(stress) => onChange({ ...value, stress })} />
      </div>
    </div>
  );
}

function WorkEditor({ entries, onChange }: { entries: WorkEntry[]; onChange: (entries: WorkEntry[]) => void }) {
  const [draft, setDraft] = useState<WorkEntry>({
    id: makeId("work"),
    duration: 90,
    category: "Deep focus",
    deepWork: true,
    completionRating: 7,
  });

  function addEntry() {
    onChange([...entries, draft]);
    setDraft({ ...draft, id: makeId("work") });
  }

  return (
    <article className="panel">
      <h2>Work entries</h2>
      <div className="stack">
        <TextField label="Category" value={draft.category} onChange={(category) => setDraft({ ...draft, category })} />
        <NumberField label="Duration (min)" value={draft.duration} max={480} min={0} step={15} onChange={(duration) => setDraft({ ...draft, duration })} />
        <NumberField label="Completion rating" value={draft.completionRating} max={10} min={1} step={1} onChange={(completionRating) => setDraft({ ...draft, completionRating })} />
        <div className="split">
          <span>Deep work</span>
          <input checked={draft.deepWork} type="checkbox" onChange={(e) => setDraft({ ...draft, deepWork: e.target.checked })} style={{ width: 20 }} />
        </div>
        <button className="btn-secondary" type="button" onClick={addEntry}>
          Add work entry
        </button>
        <EntryList items={entries} onRemove={(id) => onChange(entries.filter((entry) => entry.id !== id))} renderLabel={(entry) => `${entry.category} - ${entry.duration} min - ${entry.deepWork ? "Deep" : "Shallow"}`} />
      </div>
    </article>
  );
}

function FitnessEditor({ entries, onChange }: { entries: FitnessEntry[]; onChange: (entries: FitnessEntry[]) => void }) {
  const [draft, setDraft] = useState<FitnessEntry>({
    id: makeId("fitness"),
    workoutType: "Strength",
    duration: 45,
    intensity: 7,
    completed: true,
  });

  function addEntry() {
    onChange([...entries, draft]);
    setDraft({ ...draft, id: makeId("fitness") });
  }

  return (
    <article className="panel">
      <h2>Fitness entries</h2>
      <div className="stack">
        <TextField label="Workout type" value={draft.workoutType} onChange={(workoutType) => setDraft({ ...draft, workoutType })} />
        <NumberField label="Duration (min)" value={draft.duration} max={240} min={0} step={5} onChange={(duration) => setDraft({ ...draft, duration })} />
        <NumberField label="Intensity" value={draft.intensity} max={10} min={1} step={1} onChange={(intensity) => setDraft({ ...draft, intensity })} />
        <div className="split">
          <span>Completed</span>
          <input checked={draft.completed} type="checkbox" onChange={(e) => setDraft({ ...draft, completed: e.target.checked })} style={{ width: 20 }} />
        </div>
        <button className="btn-secondary" type="button" onClick={addEntry}>
          Add fitness entry
        </button>
        <EntryList items={entries} onRemove={(id) => onChange(entries.filter((entry) => entry.id !== id))} renderLabel={(entry) => `${entry.workoutType} - ${entry.duration} min - intensity ${entry.intensity}`} />
      </div>
    </article>
  );
}

function NutritionEditor({ entries, onChange }: { entries: NutritionEntry[]; onChange: (entries: NutritionEntry[]) => void }) {
  const [draft, setDraft] = useState<NutritionEntry>({
    id: makeId("nutrition"),
    mealType: "Lunch",
    qualityRating: 7,
    proteinHit: true,
    hydrationLiters: 0.8,
  });

  function addEntry() {
    onChange([...entries, draft]);
    setDraft({ ...draft, id: makeId("nutrition") });
  }

  return (
    <article className="panel">
      <h2>Nutrition entries</h2>
      <div className="stack">
        <TextField label="Meal type" value={draft.mealType} onChange={(mealType) => setDraft({ ...draft, mealType })} />
        <NumberField label="Meal quality" value={draft.qualityRating} max={10} min={1} step={1} onChange={(qualityRating) => setDraft({ ...draft, qualityRating })} />
        <NumberField label="Hydration liters" value={draft.hydrationLiters} max={5} min={0} step={0.1} onChange={(hydrationLiters) => setDraft({ ...draft, hydrationLiters })} />
        <div className="split">
          <span>Protein target hit</span>
          <input checked={draft.proteinHit} type="checkbox" onChange={(e) => setDraft({ ...draft, proteinHit: e.target.checked })} style={{ width: 20 }} />
        </div>
        <button className="btn-secondary" type="button" onClick={addEntry}>
          Add nutrition entry
        </button>
        <EntryList items={entries} onRemove={(id) => onChange(entries.filter((entry) => entry.id !== id))} renderLabel={(entry) => `${entry.mealType} - quality ${entry.qualityRating}/10 - ${entry.hydrationLiters}L`} />
      </div>
    </article>
  );
}

function EntryList<T extends { id: string },>({
  items,
  onRemove,
  renderLabel,
}: {
  items: T[];
  onRemove: (id: string) => void;
  renderLabel: (item: T) => string;
}) {
  if (items.length === 0) {
    return <p className="muted">No entries yet.</p>;
  }

  return (
    <div className="list">
      {items.map((item) => (
        <div className="callout" key={item.id}>
          <div className="split">
            <span>{renderLabel(item)}</span>
            <button className="btn-ghost" type="button" onClick={() => onRemove(item.id)}>
              Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label>{label}</label>
      <input max={max} min={min} step={step} type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
















