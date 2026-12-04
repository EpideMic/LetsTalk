import type { GameSession, QuestionHistory, UserPreferences } from '../domain/models';
import { parseHistory, parsePreferences, parseSession } from '../domain/validation';

export const SESSION_KEY = 'lets-talk:session';
export const PREFERENCES_KEY = 'lets-talk:preferences';
export const HISTORY_KEY = 'lets-talk:history';

/** Minimal key-value contract, satisfied by window.localStorage and by the in-memory fallback. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadResult<T> =
  { status: 'ok'; value: T } | { status: 'empty' } | { status: 'invalid' };

export class MemoryStore implements KeyValueStore {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/**
 * Returns the browser's localStorage if it is usable (it may be missing,
 * blocked by privacy settings, or throw on write), otherwise null.
 */
export function detectLocalStorage(): KeyValueStore | null {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (!storage) return null;
    const probe = 'lets-talk:probe';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

/**
 * Storage adapter for sessions and preferences. If persistent storage is
 * unavailable the adapter keeps working in memory and reports
 * `persistent === false` so the UI can warn the user. Write failures (e.g.
 * quota exceeded) switch the adapter to memory as well.
 */
export class AppStorage {
  private store: KeyValueStore;
  private persistentFlag: boolean;
  private readonly onPersistenceLost?: () => void;

  constructor(store: KeyValueStore | null, onPersistenceLost?: () => void) {
    this.store = store ?? new MemoryStore();
    this.persistentFlag = store !== null;
    this.onPersistenceLost = onPersistenceLost;
  }

  get persistent(): boolean {
    return this.persistentFlag;
  }

  private read<T>(key: string, parse: (value: unknown) => T | null): LoadResult<T> {
    let raw: string | null;
    try {
      raw = this.store.getItem(key);
    } catch {
      this.fallBackToMemory();
      return { status: 'empty' };
    }
    if (raw === null) return { status: 'empty' };
    try {
      const value = parse(JSON.parse(raw));
      return value === null ? { status: 'invalid' } : { status: 'ok', value };
    } catch {
      return { status: 'invalid' };
    }
  }

  private write(key: string, value: unknown): void {
    const serialized = JSON.stringify(value);
    try {
      this.store.setItem(key, serialized);
    } catch {
      this.fallBackToMemory();
      this.store.setItem(key, serialized);
    }
  }

  private remove(key: string): void {
    try {
      this.store.removeItem(key);
    } catch {
      this.fallBackToMemory();
    }
  }

  private fallBackToMemory(): void {
    if (!this.persistentFlag) return;
    // Drop the last persisted session so an outdated (e.g. since ended) game
    // cannot be resumed after a reload. Losing it is safer than reviving it.
    try {
      this.store.removeItem(SESSION_KEY);
    } catch {
      // Storage is unusable; nothing more to do.
    }
    this.store = new MemoryStore();
    this.persistentFlag = false;
    this.onPersistenceLost?.();
  }

  loadSession(): LoadResult<GameSession> {
    return this.read(SESSION_KEY, parseSession);
  }

  saveSession(session: GameSession): void {
    this.write(SESSION_KEY, session);
  }

  clearSession(): void {
    this.remove(SESSION_KEY);
  }

  loadPreferences(): LoadResult<UserPreferences> {
    return this.read(PREFERENCES_KEY, parsePreferences);
  }

  savePreferences(preferences: UserPreferences): void {
    this.write(PREFERENCES_KEY, preferences);
  }

  loadHistory(): LoadResult<QuestionHistory> {
    return this.read(HISTORY_KEY, parseHistory);
  }

  saveHistory(history: QuestionHistory): void {
    this.write(HISTORY_KEY, history);
  }
}
