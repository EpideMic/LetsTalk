import {
  endSession,
  isResumable,
  nextQuestion,
  recordSeen,
  reconcileSession,
  previousQuestion,
} from '../domain/gameEngine';
import {
  DEFAULT_SESSION_LENGTH,
  HISTORY_LIMIT,
  PREFERENCES_SCHEMA_VERSION,
  type Catalog,
  type SessionLength,
  type TextSize,
  type GameSession,
  type Language,
  type ThemePreference,
  type UserPreferences,
} from '../domain/models';
import { detectLanguage } from '../i18n';
import type { AppStorage } from '../infrastructure/storage';

export type Screen = 'home' | 'categories' | 'game' | 'completion' | 'settings' | 'instructions';

export type NoticeKey =
  | 'storageUnavailable'
  | 'invalidSession'
  | 'invalidPreferences'
  | 'catalogUpdated'
  | 'sessionDiscarded';

export interface AppState {
  screen: Screen;
  /** Screen to return to when leaving settings or instructions. */
  returnTo: Screen;
  preferences: UserPreferences;
  session: GameSession | null;
  /** Questions talked about in earlier games, oldest first (device only). */
  seenQuestionIds: string[];
  notices: NoticeKey[];
  /** True once the user has moved between screens (used for focus management). */
  hasNavigated: boolean;
}

export type AppAction =
  | { type: 'navigate'; screen: Exclude<Screen, 'settings' | 'instructions'> }
  | { type: 'openPanel'; screen: 'settings' | 'instructions' }
  | { type: 'closePanel' }
  | { type: 'setLanguage'; language: Language }
  | { type: 'setTheme'; theme: ThemePreference }
  | { type: 'toggleCategory'; categoryId: string }
  | { type: 'setCategories'; categoryIds: string[] }
  | { type: 'setSessionLength'; length: SessionLength }
  | { type: 'setTextSize'; textSize: TextSize }
  | { type: 'startSession'; session: GameSession }
  | { type: 'next'; expectedIndex: number; expectedQuestionId?: string; now?: string }
  | { type: 'previous'; expectedIndex: number; expectedQuestionId?: string; now?: string }
  | { type: 'end'; now?: string }
  | { type: 'addNotice'; notice: NoticeKey }
  | { type: 'dismissNotice'; notice: NoticeKey };

function addNotice(notices: NoticeKey[], notice: NoticeKey): NoticeKey[] {
  return notices.includes(notice) ? notices : [...notices, notice];
}

function clock(now: string | undefined): () => string {
  return () => now ?? new Date().toISOString();
}

export function appReducer(state: AppState, action: AppAction): AppState {
  const next = reduce(state, action);
  if (next !== state && next.screen !== state.screen && !next.hasNavigated) {
    return { ...next, hasNavigated: true };
  }
  return next;
}

function reduce(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'navigate': {
      if (action.screen === 'game' && !isResumable(state.session)) return state;
      return { ...state, screen: action.screen };
    }
    case 'openPanel': {
      const returnTo =
        state.screen === 'settings' || state.screen === 'instructions'
          ? state.returnTo
          : state.screen;
      return { ...state, screen: action.screen, returnTo };
    }
    case 'closePanel': {
      let target = state.returnTo;
      if (target === 'game' && !isResumable(state.session)) target = 'home';
      return { ...state, screen: target };
    }
    case 'setLanguage':
      return { ...state, preferences: { ...state.preferences, language: action.language } };
    case 'setTheme':
      return { ...state, preferences: { ...state.preferences, theme: action.theme } };
    case 'toggleCategory': {
      const current = state.preferences.selectedCategoryIds;
      const selectedCategoryIds = current.includes(action.categoryId)
        ? current.filter((id) => id !== action.categoryId)
        : [...current, action.categoryId];
      return { ...state, preferences: { ...state.preferences, selectedCategoryIds } };
    }
    case 'setCategories':
      return {
        ...state,
        preferences: { ...state.preferences, selectedCategoryIds: [...action.categoryIds] },
      };
    case 'setTextSize':
      return { ...state, preferences: { ...state.preferences, textSize: action.textSize } };
    case 'setSessionLength':
      return { ...state, preferences: { ...state.preferences, sessionLength: action.length } };
    case 'startSession':
      return {
        ...state,
        session: action.session,
        screen: 'game',
        preferences: {
          ...state.preferences,
          selectedCategoryIds: action.session.selectedCategoryIds,
        },
      };
    case 'next':
    case 'previous': {
      if (!state.session) return state;
      const step = action.type === 'next' ? nextQuestion : previousQuestion;
      const session = step(
        state.session,
        action.expectedIndex,
        clock(action.now),
        action.expectedQuestionId,
      );
      if (session === state.session) return state;
      const talkedAbout =
        action.type === 'next'
          ? state.session.questionOrder[state.session.currentIndex]
          : undefined;
      return {
        ...state,
        session,
        seenQuestionIds: talkedAbout
          ? recordSeen(state.seenQuestionIds, talkedAbout, HISTORY_LIMIT)
          : state.seenQuestionIds,
        screen: session.status === 'completed' ? 'completion' : state.screen,
      };
    }
    case 'end': {
      if (!state.session) return state;
      const session = endSession(state.session, clock(action.now));
      return { ...state, session, screen: 'home' };
    }
    case 'addNotice':
      return { ...state, notices: addNotice(state.notices, action.notice) };
    case 'dismissNotice':
      return { ...state, notices: state.notices.filter((n) => n !== action.notice) };
    default:
      return state;
  }
}

export function defaultPreferences(
  catalog: Catalog,
  browserLanguages: readonly string[] | undefined,
): UserPreferences {
  return {
    schemaVersion: PREFERENCES_SCHEMA_VERSION,
    language: detectLanguage(browserLanguages),
    theme: 'system',
    selectedCategoryIds: catalog.categories.map((c) => c.id),
    sessionLength: DEFAULT_SESSION_LENGTH,
    textSize: 'normal',
  };
}

/**
 * Builds the initial state from storage: validates stored data, reconciles
 * the saved session with the current catalog and collects notices for
 * anything that could not be restored. Never silently drops data.
 */
export function loadInitialState(
  storage: AppStorage,
  catalog: Catalog,
  browserLanguages: readonly string[] | undefined,
): AppState {
  const notices: NoticeKey[] = [];
  const defaults = defaultPreferences(catalog, browserLanguages);

  let preferences = defaults;
  const storedPreferences = storage.loadPreferences();
  if (storedPreferences.status === 'ok') {
    const known = new Set(catalog.categories.map((c) => c.id));
    preferences = {
      ...storedPreferences.value,
      selectedCategoryIds: storedPreferences.value.selectedCategoryIds.filter((id) =>
        known.has(id),
      ),
    };
  } else if (storedPreferences.status === 'invalid') {
    notices.push('invalidPreferences');
  }

  let session: GameSession | null = null;
  const storedSession = storage.loadSession();
  if (storedSession.status === 'ok') {
    const outcome = reconcileSession(storedSession.value, catalog);
    if (outcome.kind === 'discarded') {
      if (storedSession.value.status === 'active') notices.push('sessionDiscarded');
    } else {
      session = outcome.session;
      if (outcome.kind === 'updated' && outcome.removed > 0 && session.status === 'active') {
        notices.push('catalogUpdated');
      }
    }
  } else if (storedSession.status === 'invalid') {
    notices.push('invalidSession');
  }

  // The history only steers which questions come first; if it is unreadable it
  // is simply started again, without a notice.
  const storedHistory = storage.loadHistory();
  const seenQuestionIds = storedHistory.status === 'ok' ? storedHistory.value.seenQuestionIds : [];

  if (!storage.persistent) notices.unshift('storageUnavailable');

  return {
    screen: 'home',
    returnTo: 'home',
    preferences,
    session,
    seenQuestionIds,
    notices,
    hasNavigated: false,
  };
}
