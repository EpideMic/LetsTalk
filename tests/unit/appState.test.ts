import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/domain/gameEngine';
import type { GameSession } from '../../src/domain/models';
import {
  AppStorage,
  MemoryStore,
  PREFERENCES_KEY,
  SESSION_KEY,
} from '../../src/infrastructure/storage';
import { appReducer, loadInitialState, type AppState } from '../../src/state/appState';
import { fixedId, fixedNow, makeCatalog, q, seededRandom } from './fixtures';

const catalog = makeCatalog([q('a1', 'a'), q('a2', 'a'), q('b1', 'b')]);

function newSession(): GameSession {
  return createSession({ selectedCategoryIds: ['a', 'b'] }, catalog, seededRandom(5), {
    now: fixedNow,
    createId: fixedId,
  });
}

function baseState(session: GameSession | null = null): AppState {
  return {
    screen: 'home',
    returnTo: 'home',
    preferences: {
      schemaVersion: 1,
      language: 'en',
      theme: 'system',
      selectedCategoryIds: ['a', 'b'],
      sessionLength: 'all',
      textSize: 'normal',
    },
    session,
    seenQuestionIds: [],
    notices: [],
    hasNavigated: false,
  };
}

describe('appReducer', () => {
  it('starts a session and opens the game screen', () => {
    const session = newSession();
    const state = appReducer(baseState(), { type: 'startSession', session });
    expect(state.screen).toBe('game');
    expect(state.session).toBe(session);
    expect(state.hasNavigated).toBe(true);
  });

  it('advances and completes, then shows the completion screen', () => {
    let state = appReducer(baseState(), { type: 'startSession', session: newSession() });
    state = appReducer(state, { type: 'next', expectedIndex: 0 });
    state = appReducer(state, { type: 'previous', expectedIndex: 1 });
    expect(state.session?.currentIndex).toBe(0);
    expect(state.screen).toBe('game');
    state = appReducer(state, { type: 'next', expectedIndex: 0 });
    state = appReducer(state, { type: 'next', expectedIndex: 1 });
    state = appReducer(state, { type: 'next', expectedIndex: 2 });
    expect(state.screen).toBe('completion');
    expect(state.session?.status).toBe('completed');
  });

  it('ignores a stale (double) tap', () => {
    let state = appReducer(baseState(), { type: 'startSession', session: newSession() });
    state = appReducer(state, { type: 'next', expectedIndex: 0 });
    const again = appReducer(state, { type: 'next', expectedIndex: 0 });
    expect(again).toBe(state);
  });

  it('ends a session and returns home', () => {
    let state = appReducer(baseState(), { type: 'startSession', session: newSession() });
    state = appReducer(state, { type: 'end' });
    expect(state.screen).toBe('home');
    expect(state.session?.status).toBe('ended');
    // Cannot navigate back into an ended game.
    expect(appReducer(state, { type: 'navigate', screen: 'game' }).screen).toBe('home');
  });

  it('keeps progress when language or theme changes', () => {
    let state = appReducer(baseState(), { type: 'startSession', session: newSession() });
    state = appReducer(state, { type: 'next', expectedIndex: 0 });
    const before = state.session;
    state = appReducer(state, { type: 'openPanel', screen: 'settings' });
    state = appReducer(state, { type: 'setLanguage', language: 'de' });
    state = appReducer(state, { type: 'setTheme', theme: 'dark' });
    state = appReducer(state, { type: 'closePanel' });
    expect(state.screen).toBe('game');
    expect(state.session).toBe(before);
    expect(state.preferences).toMatchObject({ language: 'de', theme: 'dark' });
  });

  it('remembers where to return from nested panels', () => {
    let state: AppState = { ...baseState(newSession()), screen: 'game' };
    state = appReducer(state, { type: 'openPanel', screen: 'settings' });
    state = appReducer(state, { type: 'openPanel', screen: 'instructions' });
    expect(state.returnTo).toBe('game');
    expect(appReducer(state, { type: 'closePanel' }).screen).toBe('game');
  });

  it('toggles categories', () => {
    let state = appReducer(baseState(), { type: 'toggleCategory', categoryId: 'a' });
    expect(state.preferences.selectedCategoryIds).toEqual(['b']);
    state = appReducer(state, { type: 'toggleCategory', categoryId: 'a' });
    expect(state.preferences.selectedCategoryIds).toEqual(['b', 'a']);
  });

  it('adds notices once and dismisses them', () => {
    let state = appReducer(baseState(), { type: 'addNotice', notice: 'invalidSession' });
    state = appReducer(state, { type: 'addNotice', notice: 'invalidSession' });
    expect(state.notices).toEqual(['invalidSession']);
    state = appReducer(state, { type: 'dismissNotice', notice: 'invalidSession' });
    expect(state.notices).toEqual([]);
  });
});

describe('loadInitialState', () => {
  it('uses defaults and the browser language on first launch', () => {
    const state = loadInitialState(new AppStorage(new MemoryStore()), catalog, ['de-AT', 'en']);
    expect(state.preferences).toEqual({
      schemaVersion: 1,
      language: 'de',
      theme: 'system',
      selectedCategoryIds: ['a', 'b', 'c'],
      sessionLength: 15,
      textSize: 'normal',
    });
    expect(state.session).toBeNull();
    expect(state.notices).toEqual([]);
    expect(state.screen).toBe('home');
  });

  it('falls back to English for unsupported browser languages', () => {
    const state = loadInitialState(new AppStorage(new MemoryStore()), catalog, ['fr-FR']);
    expect(state.preferences.language).toBe('en');
  });

  it('restores the exact session and stored preferences (AC5)', () => {
    const store = new MemoryStore();
    const session = { ...newSession(), currentIndex: 1 };
    store.setItem(SESSION_KEY, JSON.stringify(session));
    store.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'dark',
        selectedCategoryIds: ['b'],
      }),
    );
    const state = loadInitialState(new AppStorage(store), catalog, ['de']);
    expect(state.session).toEqual(session);
    expect(state.preferences).toMatchObject({
      language: 'en',
      theme: 'dark',
      selectedCategoryIds: ['b'],
    });
  });

  it('reports invalid stored data instead of silently restarting', () => {
    const store = new MemoryStore();
    store.setItem(SESSION_KEY, '{"broken":');
    store.setItem(PREFERENCES_KEY, '"nope"');
    const state = loadInitialState(new AppStorage(store), catalog, ['en']);
    expect(state.session).toBeNull();
    expect(state.notices).toEqual(['invalidPreferences', 'invalidSession']);
  });

  it('warns when storage is unavailable', () => {
    const state = loadInitialState(new AppStorage(null), catalog, ['en']);
    expect(state.notices).toEqual(['storageUnavailable']);
  });

  it('reconciles sessions referencing removed questions', () => {
    const store = new MemoryStore();
    const session = { ...newSession(), questionOrder: ['a1', 'removed', 'b1'], currentIndex: 1 };
    store.setItem(SESSION_KEY, JSON.stringify(session));
    const state = loadInitialState(new AppStorage(store), catalog, ['en']);
    expect(state.session?.questionOrder).toEqual(['a1', 'b1']);
    expect(state.session?.currentIndex).toBe(1);
    expect(state.notices).toEqual(['catalogUpdated']);
  });

  it('discards an active session with no remaining questions and says so', () => {
    const store = new MemoryStore();
    store.setItem(SESSION_KEY, JSON.stringify({ ...newSession(), questionOrder: ['x', 'y'] }));
    const state = loadInitialState(new AppStorage(store), catalog, ['en']);
    expect(state.session).toBeNull();
    expect(state.notices).toEqual(['sessionDiscarded']);
  });

  it('drops unknown categories from stored preferences', () => {
    const store = new MemoryStore();
    store.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'system',
        selectedCategoryIds: ['a', 'zzz'],
      }),
    );
    const state = loadInitialState(new AppStorage(store), catalog, ['en']);
    expect(state.preferences.selectedCategoryIds).toEqual(['a']);
  });
});
