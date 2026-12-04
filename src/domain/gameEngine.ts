import {
  SESSION_SCHEMA_VERSION,
  type Catalog,
  type ClockFn,
  type GameSession,
  type IdFn,
  type Progress,
  type Question,
  type RandomFn,
  type SessionConfig,
} from './models';

/**
 * Pure game engine. Every function returns a new session object and never
 * mutates its input. Invalid transitions return the input session unchanged,
 * so callers can compare by reference to detect a no-op.
 */

export interface EngineDeps {
  random?: RandomFn;
  now?: ClockFn;
  createId?: IdFn;
}

const defaultNow: ClockFn = () => new Date().toISOString();

const defaultCreateId: IdFn = () => {
  const cryptoApi = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

/** Enabled questions belonging to the selected categories, de-duplicated by id. */
export function getEligibleQuestions(
  catalog: Pick<Catalog, 'questions'>,
  selectedCategoryIds: readonly string[],
): Question[] {
  const selected = new Set(selectedCategoryIds);
  const seen = new Set<string>();
  const result: Question[] = [];
  for (const question of catalog.questions) {
    if (!question.enabled || !selected.has(question.categoryId) || seen.has(question.id)) continue;
    seen.add(question.id);
    result.push(question);
  }
  return result;
}

export function countEligibleQuestions(
  catalog: Pick<Catalog, 'questions'>,
  selectedCategoryIds: readonly string[],
): number {
  return getEligibleQuestions(catalog, selectedCategoryIds).length;
}

/** Unbiased Fisher–Yates shuffle returning a new array. */
export function shuffle<T>(items: readonly T[], random: RandomFn = Math.random): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const r = random();
    const j = Math.min(i, Math.floor(r * (i + 1)));
    const tmp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = tmp;
  }
  return result;
}

export class EmptyPoolError extends Error {
  constructor() {
    super('No eligible questions for the selected categories.');
    this.name = 'EmptyPoolError';
  }
}

/**
 * Picks `count` questions from an already shuffled list: unseen questions
 * first, then the least recently seen ones (shuffled among themselves).
 */
function pickQuestions(
  shuffledIds: string[],
  count: number,
  seenQuestionIds: readonly string[] | undefined,
  random: RandomFn,
): string[] {
  if (!seenQuestionIds || seenQuestionIds.length === 0) return shuffledIds.slice(0, count);
  const seenRank = new Map(seenQuestionIds.map((id, index) => [id, index]));
  const unseen = shuffledIds.filter((id) => !seenRank.has(id));
  if (unseen.length >= count) return unseen.slice(0, count);
  const leastRecent = shuffledIds
    .filter((id) => seenRank.has(id))
    .sort((a, b) => (seenRank.get(a) ?? 0) - (seenRank.get(b) ?? 0))
    .slice(0, count - unseen.length);
  return [...unseen, ...shuffle(leastRecent, random)];
}

/** Records a talked-about question as most recently seen. */
export function recordSeen(
  seenQuestionIds: readonly string[],
  id: string,
  limit: number,
): string[] {
  const next = seenQuestionIds.filter((seen) => seen !== id);
  next.push(id);
  return next.length > limit ? next.slice(next.length - limit) : next;
}

/**
 * Creates a new active session. The full question order is shuffled once and
 * persisted; gameplay walks through it with Next and Back.
 */
export function createSession(
  config: SessionConfig,
  catalog: Catalog,
  random: RandomFn = Math.random,
  deps: Omit<EngineDeps, 'random'> = {},
): GameSession {
  const knownCategories = new Set(catalog.categories.map((c) => c.id));
  const selectedCategoryIds = Array.from(new Set(config.selectedCategoryIds)).filter((id) =>
    knownCategories.has(id),
  );
  const eligible = getEligibleQuestions(catalog, selectedCategoryIds);
  if (eligible.length === 0) throw new EmptyPoolError();

  const timestamp = (deps.now ?? defaultNow)();
  const ids = shuffle(
    eligible.map((q) => q.id),
    random,
  );
  const limit = typeof config.length === 'number' ? config.length : ids.length;
  return {
    id: (deps.createId ?? defaultCreateId)(),
    schemaVersion: SESSION_SCHEMA_VERSION,
    catalogVersion: catalog.catalogVersion,
    selectedCategoryIds,
    questionOrder: pickQuestions(ids, Math.min(limit, ids.length), config.seenQuestionIds, random),
    currentIndex: 0,
    skippedQuestionIds: [],
    status: 'active',
    ...(config.length === 'endless' ? { endless: true } : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function getCurrentQuestion(
  session: GameSession | null,
  catalog: Pick<Catalog, 'questions'>,
): Question | null {
  if (!session || session.status !== 'active') return null;
  const id = session.questionOrder[session.currentIndex];
  if (id === undefined) return null;
  return catalog.questions.find((q) => q.id === id) ?? null;
}

export function isSessionComplete(session: GameSession): boolean {
  return session.status === 'completed' || session.currentIndex >= session.questionOrder.length;
}

function isStale(
  session: GameSession,
  expectedIndex: number | undefined,
  expectedQuestionId: string | undefined,
): boolean {
  if (expectedIndex !== undefined && expectedIndex !== session.currentIndex) return true;
  return (
    expectedQuestionId !== undefined &&
    expectedQuestionId !== session.questionOrder[session.currentIndex]
  );
}

/** Consumes the current question and advances (or completes the session). */
export function nextQuestion(
  session: GameSession,
  expectedIndex?: number,
  now: ClockFn = defaultNow,
  expectedQuestionId?: string,
): GameSession {
  if (session.status !== 'active') return session;
  // Guards against rapid repeated taps: an action dispatched for a question
  // that is no longer current is ignored.
  if (isStale(session, expectedIndex, expectedQuestionId)) return session;
  const currentId = session.questionOrder[session.currentIndex];
  if (currentId === undefined) return session;

  const currentIndex = session.currentIndex + 1;
  return {
    ...session,
    currentIndex,
    skippedQuestionIds: session.skippedQuestionIds.filter((id) => id !== currentId),
    status: currentIndex >= session.questionOrder.length ? 'completed' : 'active',
    updatedAt: now(),
  };
}

/**
 * Goes back to the previous question so it can be shown again. The first
 * question has no predecessor, so this is a no-op there.
 */
export function previousQuestion(
  session: GameSession,
  expectedIndex?: number,
  now: ClockFn = defaultNow,
  expectedQuestionId?: string,
): GameSession {
  if (session.status !== 'active' || session.currentIndex === 0) return session;
  if (isStale(session, expectedIndex, expectedQuestionId)) return session;
  return { ...session, currentIndex: session.currentIndex - 1, updatedAt: now() };
}

/** Manually terminates an active session. An ended session can never be resumed. */
export function endSession(session: GameSession, now: ClockFn = defaultNow): GameSession {
  if (session.status !== 'active') return session;
  return { ...session, status: 'ended', updatedAt: now() };
}

export function getProgress(session: GameSession): Progress {
  const total = session.questionOrder.length;
  const consumed = Math.min(session.currentIndex, total);
  // `skippedQuestionIds` only exists in games saved by versions before 0.3,
  // which had a Skip button; new games never fill it.
  const consumedIds = new Set(session.questionOrder.slice(0, consumed));
  const skipped = session.skippedQuestionIds.filter((id) => consumedIds.has(id)).length;
  const active = session.status === 'active' && consumed < total;
  return {
    currentNumber: active ? consumed + 1 : total,
    total,
    consumed,
    skipped,
    advanced: consumed - skipped,
    fraction: total === 0 ? 0 : consumed / total,
  };
}

export function isResumable(session: GameSession | null): session is GameSession {
  return (
    !!session && session.status === 'active' && session.currentIndex < session.questionOrder.length
  );
}

export type ReconcileOutcome =
  | { kind: 'unchanged'; session: GameSession }
  | { kind: 'updated'; session: GameSession; removed: number }
  | { kind: 'discarded'; reason: 'empty' };

/**
 * Reconciles a stored session with the current catalog. Question ids that no
 * longer exist are bypassed while preserving the original order; progress is
 * recalculated from the remaining consumed questions. If nothing playable
 * remains, the session is discarded.
 */
export function reconcileSession(
  session: GameSession,
  catalog: Catalog,
  now: ClockFn = defaultNow,
): ReconcileOutcome {
  const known = new Set(catalog.questions.map((q) => q.id));
  const missing = session.questionOrder.filter((id) => !known.has(id));
  if (missing.length === 0) {
    if (session.catalogVersion === catalog.catalogVersion) return { kind: 'unchanged', session };
    return {
      kind: 'updated',
      session: { ...session, catalogVersion: catalog.catalogVersion },
      removed: 0,
    };
  }

  const consumedIds = session.questionOrder.slice(0, session.currentIndex);
  const questionOrder = session.questionOrder.filter((id) => known.has(id));
  if (questionOrder.length === 0) return { kind: 'discarded', reason: 'empty' };

  const currentIndex = consumedIds.filter((id) => known.has(id)).length;
  const skippedQuestionIds = session.skippedQuestionIds.filter((id) => known.has(id));
  let status = session.status;
  if (status === 'active' && currentIndex >= questionOrder.length) status = 'completed';

  return {
    kind: 'updated',
    removed: missing.length,
    session: {
      ...session,
      catalogVersion: catalog.catalogVersion,
      questionOrder,
      currentIndex,
      skippedQuestionIds,
      status,
      updatedAt: now(),
    },
  };
}
