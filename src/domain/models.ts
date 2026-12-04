/**
 * Core domain types. These are deliberately free of React and browser APIs so
 * the game engine can be tested and reused in isolation.
 */

export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];

/** In-app text size, applied as the root font size. */
export const TEXT_SIZES = ['normal', 'large', 'xlarge'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const TEXT_SIZE_SCALE: Record<TextSize, string> = {
  normal: '100%',
  large: '115%',
  xlarge: '130%',
};

export type LocalizedText = Record<Language, string>;

/**
 * How many questions a new game has. 'all' uses every eligible question once;
 * 'endless' shows no total and starts a fresh deck whenever one runs out.
 */
export const SESSION_LENGTHS = [15, 30, 'all', 'endless'] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];
export const DEFAULT_SESSION_LENGTH: SessionLength = 15;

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
  /** Endless game: no total is shown and a new deck follows the last question. */
  endless?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  schemaVersion: number;
  language: Language;
  theme: ThemePreference;
  selectedCategoryIds: string[];
  sessionLength: SessionLength;
  textSize: TextSize;
}

export interface SessionConfig {
  selectedCategoryIds: string[];
  /** Number of questions in the game. Defaults to all eligible questions. */
  length?: SessionLength;
  /**
   * Questions seen in earlier games, oldest first. Unseen questions are
   * preferred; when there are not enough, the least recently seen fill up.
   */
  seenQuestionIds?: readonly string[];
}

/** Questions shown in earlier games, kept on the device only. */
export interface QuestionHistory {
  schemaVersion: number;
  /** Oldest first, most recently talked about last. */
  seenQuestionIds: string[];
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
export const HISTORY_SCHEMA_VERSION = 1;
/** Upper bound for the stored history. */
export const HISTORY_LIMIT = 2000;
