import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { createSession, EmptyPoolError } from '../domain/gameEngine';
import {
  HISTORY_SCHEMA_VERSION,
  type Catalog,
  type Category,
  type Language,
  type RandomFn,
  type SessionLength,
} from '../domain/models';
import { translate, translatePlural, type MessageKey, type Params, type PluralKey } from '../i18n';
import type { AppStorage } from '../infrastructure/storage';
import { appReducer, loadInitialState, type AppAction, type AppState } from './appState';

export interface AppContextValue {
  state: AppState;
  dispatch: (action: AppAction) => void;
  catalog: Catalog;
  categoriesById: Map<string, Category>;
  persistent: boolean;
  language: Language;
  t: (key: MessageKey, params?: Params) => string;
  tp: (key: PluralKey, count: number, params?: Params) => string;
  /** Creates a freshly shuffled session for the given categories and opens it. */
  startNewSession: (categoryIds: readonly string[], length?: SessionLength) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export interface AppProviderProps {
  catalog: Catalog;
  storage: AppStorage;
  browserLanguages?: readonly string[];
  random?: RandomFn;
  children: ReactNode;
}

export function AppProvider({
  catalog,
  storage,
  browserLanguages,
  random = Math.random,
  children,
}: AppProviderProps) {
  const [state, rawDispatch] = useReducer(appReducer, undefined, () =>
    loadInitialState(storage, catalog, browserLanguages),
  );

  // Persist after every session transition and preference change.
  const lastSaved = useRef<{ session: unknown; preferences: unknown; history: unknown }>({
    session: undefined,
    preferences: undefined,
    history: state.seenQuestionIds,
  });
  useEffect(() => {
    if (lastSaved.current.session === state.session) return;
    lastSaved.current.session = state.session;
    if (state.session) storage.saveSession(state.session);
    else storage.clearSession();
  }, [state.session, storage]);
  useEffect(() => {
    if (lastSaved.current.preferences === state.preferences) return;
    lastSaved.current.preferences = state.preferences;
    storage.savePreferences(state.preferences);
  }, [state.preferences, storage]);
  useEffect(() => {
    if (lastSaved.current.history === state.seenQuestionIds) return;
    lastSaved.current.history = state.seenQuestionIds;
    storage.saveHistory({
      schemaVersion: HISTORY_SCHEMA_VERSION,
      seenQuestionIds: state.seenQuestionIds,
    });
  }, [state.seenQuestionIds, storage]);

  const dispatch = rawDispatch;

  // Warn if storage stops working during play (e.g. quota exceeded).
  useEffect(() => {
    if (!storage.persistent && !state.notices.includes('storageUnavailable')) {
      dispatch({ type: 'addNotice', notice: 'storageUnavailable' });
    }
  });

  const language = state.preferences.language;
  const t = useCallback(
    (key: MessageKey, params?: Params) => translate(language, key, params),
    [language],
  );
  const tp = useCallback(
    (key: PluralKey, count: number, params?: Params) =>
      translatePlural(language, key, count, params),
    [language],
  );

  const startNewSession = useCallback(
    (categoryIds: readonly string[], length?: SessionLength) => {
      try {
        const session = createSession(
          {
            selectedCategoryIds: [...categoryIds],
            length: length ?? state.preferences.sessionLength,
            seenQuestionIds: state.seenQuestionIds,
          },
          catalog,
          random,
        );
        dispatch({ type: 'startSession', session });
      } catch (error) {
        // No playable questions left (e.g. after a content update): let the user pick again.
        if (!(error instanceof EmptyPoolError)) throw error;
        dispatch({ type: 'navigate', screen: 'categories' });
      }
    },
    [catalog, random, dispatch, state.preferences.sessionLength, state.seenQuestionIds],
  );

  const categoriesById = useMemo(
    () => new Map(catalog.categories.map((c) => [c.id, c])),
    [catalog],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      dispatch,
      catalog,
      categoriesById,
      persistent: storage.persistent,
      language,
      t,
      tp,
      startNewSession,
    }),
    [
      state,
      dispatch,
      catalog,
      categoriesById,
      storage.persistent,
      language,
      t,
      tp,
      startNewSession,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside <AppProvider>');
  return value;
}
