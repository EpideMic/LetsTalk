import { describe, expect, it, vi } from 'vitest';
import { createSession } from '../../src/domain/gameEngine';
import type { GameSession } from '../../src/domain/models';
import { parsePreferences, parseSession } from '../../src/domain/validation';
import {
  AppStorage,
  MemoryStore,
  PREFERENCES_KEY,
  SESSION_KEY,
  detectLocalStorage,
  type KeyValueStore,
} from '../../src/infrastructure/storage';
import { fixedId, fixedNow, makeCatalog, q, seededRandom } from './fixtures';

const catalog = makeCatalog([q('a1', 'a'), q('a2', 'a'), q('a3', 'a')]);
const session = createSession({ selectedCategoryIds: ['a'] }, catalog, seededRandom(1), {
  now: fixedNow,
  createId: fixedId,
});

describe('parseSession', () => {
  it('accepts a valid session', () => {
    expect(parseSession(structuredClone(session))).toEqual(session);
  });

  it.each<[string, (s: GameSession) => unknown]>([
    ['non-object', () => 'nope'],
    ['wrong schema version', (s) => ({ ...s, schemaVersion: 99 })],
    ['missing id', (s) => ({ ...s, id: '' })],
    ['duplicate ids in order', (s) => ({ ...s, questionOrder: ['a1', 'a1'] })],
    ['empty order', (s) => ({ ...s, questionOrder: [], currentIndex: 0 })],
    ['index out of bounds', (s) => ({ ...s, currentIndex: 10 })],
    ['negative index', (s) => ({ ...s, currentIndex: -1 })],
    ['fractional index', (s) => ({ ...s, currentIndex: 0.5 })],
    ['unknown status', (s) => ({ ...s, status: 'paused' })],
    ['active at the end', (s) => ({ ...s, currentIndex: 3 })],
    ['completed before the end', (s) => ({ ...s, status: 'completed', currentIndex: 1 })],
    ['skipped id not in the deck', (s) => ({ ...s, skippedQuestionIds: ['zzz'] })],
    ['non-string arrays', (s) => ({ ...s, questionOrder: [1, 2, 3] })],
  ])('rejects %s', (_, mutate) => {
    expect(parseSession(mutate(structuredClone(session)))).toBeNull();
  });
});

describe('parsePreferences', () => {
  const valid = {
    schemaVersion: 1,
    language: 'de',
    theme: 'dark',
    selectedCategoryIds: ['a'],
    sessionLength: 30,
    textSize: 'large',
  };

  it('accepts valid preferences', () => {
    expect(parsePreferences(valid)).toEqual(valid);
  });

  it('rejects invalid values', () => {
    expect(parsePreferences({ ...valid, language: 'fr' })).toBeNull();
    expect(parsePreferences({ ...valid, theme: 'blue' })).toBeNull();
    expect(parsePreferences({ ...valid, schemaVersion: 2 })).toBeNull();
    expect(parsePreferences({ ...valid, selectedCategoryIds: 'a' })).toBeNull();
    expect(parsePreferences(null)).toBeNull();
  });
});

describe('AppStorage', () => {
  it('round-trips sessions and preferences under versioned keys', () => {
    const store = new MemoryStore();
    const storage = new AppStorage(store);
    storage.saveSession(session);
    storage.savePreferences({
      schemaVersion: 1,
      language: 'en',
      theme: 'light',
      selectedCategoryIds: ['a'],
      sessionLength: 30,
      textSize: 'normal',
    });
    expect(store.getItem(SESSION_KEY)).not.toBeNull();
    expect(store.getItem(PREFERENCES_KEY)).not.toBeNull();
    expect(storage.loadSession()).toEqual({ status: 'ok', value: session });
    expect(storage.loadPreferences().status).toBe('ok');
    storage.clearSession();
    expect(storage.loadSession()).toEqual({ status: 'empty' });
  });

  it('reports invalid JSON and invalid shapes', () => {
    const store = new MemoryStore();
    store.setItem(SESSION_KEY, '{not json');
    store.setItem(PREFERENCES_KEY, JSON.stringify({ hello: 'world' }));
    const storage = new AppStorage(store);
    expect(storage.loadSession()).toEqual({ status: 'invalid' });
    expect(storage.loadPreferences()).toEqual({ status: 'invalid' });
  });

  it('works in memory when no persistent storage is available', () => {
    const storage = new AppStorage(null);
    expect(storage.persistent).toBe(false);
    storage.saveSession(session);
    expect(storage.loadSession()).toEqual({ status: 'ok', value: session });
  });

  it('falls back to memory and notifies when writes fail', () => {
    const failing: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const onLost = vi.fn();
    const storage = new AppStorage(failing, onLost);
    expect(storage.persistent).toBe(true);
    storage.saveSession(session);
    expect(storage.persistent).toBe(false);
    expect(onLost).toHaveBeenCalledOnce();
    expect(storage.loadSession()).toEqual({ status: 'ok', value: session });
  });

  it('removes the outdated persisted session when writes start failing', () => {
    const backing = new MemoryStore();
    let full = false;
    const quota: KeyValueStore = {
      getItem: (key) => backing.getItem(key),
      setItem: (key, value) => {
        if (full) throw new Error('QuotaExceededError');
        backing.setItem(key, value);
      },
      removeItem: (key) => backing.removeItem(key),
    };
    new AppStorage(quota).saveSession(session);
    full = true;
    new AppStorage(quota).saveSession({ ...session, status: 'ended' });
    // After a reload the old active session must not come back as resumable.
    expect(new AppStorage(quota).loadSession()).toEqual({ status: 'empty' });
  });
});

describe('detectLocalStorage', () => {
  it('returns localStorage when usable', () => {
    expect(detectLocalStorage()).toBe(localStorage);
  });

  it('returns null when localStorage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(detectLocalStorage()).toBeNull();
    spy.mockRestore();
  });
});
