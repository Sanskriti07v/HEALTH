"use client";

import { initialState, starterWorkspace } from "./defaults.ts";
import type { AppState } from "./types.ts";

const STORAGE_KEY = "pulseboard-state";

function isValidState(value: unknown): value is AppState {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as AppState;
  return Array.isArray(candidate.users) && "activeUserId" in candidate;
}

export function loadState(): AppState {
  if (typeof window === "undefined") {
    return initialState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return initialState;
    }

    const parsed = JSON.parse(raw) as unknown;
    if (isValidState(parsed)) {
      return parsed;
    }

    const legacy = parsed as { profile?: AppState["users"][number]["profile"] | null; dayLogs?: AppState["users"][number]["dayLogs"] };
    if (legacy.profile) {
      return {
        users: [
          {
            profile: legacy.profile,
            dayLogs: legacy.dayLogs ?? [],
          },
        ],
        activeUserId: legacy.profile.id,
      };
    }

    return {
      users: [starterWorkspace],
      activeUserId: starterWorkspace.profile.id,
    };
  } catch {
    return initialState;
  }
}

export function saveState(state: AppState) {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
