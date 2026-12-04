/**
 * Core domain types. These are deliberately free of React and browser APIs so
 * the game engine can be tested and reused in isolation.
 */

export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];

export type LocalizedText = Record<Language, string>;

export interface Question {
  id: string;
  categoryId: string;
  text: LocalizedText;
  enabled: boolean;
}

export interface Category {
  id: string;
  name: LocalizedText;
  icon: string;
  color: string;
}

export interface Catalog {
  catalogVersion: string;
  categories: Category[];
  questions: Question[];
}

export const SESSION_STATUSES = ['active', 'completed', 'ended'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export interface GameSession {
  id: string;
  schemaVersion: number;
  catalogVersion: string;
  selectedCategoryIds: string[];
  questionOrder: string[];
  currentIndex: number;
  skippedQuestionIds: string[];
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  schemaVersion: number;
  language: Language;
  theme: ThemePreference;
  selectedCategoryIds: string[];
}

export interface SessionConfig {
  selectedCategoryIds: string[];
}

export interface Progress {
  /** 1-based number of the current question while active; equals total when finished. */
  currentNumber: number;
  total: number;
  consumed: number;
  skipped: number;
  /** Questions advanced with "Next" (consumed minus skipped). */
  advanced: number;
  /** Fraction of consumed questions, 0..1. */
  fraction: number;
}

/** Random number generator returning a float in [0, 1). Injected for deterministic tests. */
export type RandomFn = () => number;

/** Clock returning an ISO timestamp. Injected for deterministic tests. */
export type ClockFn = () => string;

/** Id generator for sessions. Injected for deterministic tests. */
export type IdFn = () => string;

export const SESSION_SCHEMA_VERSION = 1;
export const PREFERENCES_SCHEMA_VERSION = 1;
