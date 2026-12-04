import { describe, expect, it } from 'vitest';
import {
  EmptyPoolError,
  countEligibleQuestions,
  createSession,
  endSession,
  getCurrentQuestion,
  getEligibleQuestions,
  getProgress,
  isResumable,
  isSessionComplete,
  nextQuestion,
  reconcileSession,
  shuffle,
  previousQuestion,
  recordSeen,
} from '../../src/domain/gameEngine';
import type { GameSession } from '../../src/domain/models';
import { fixedId, fixedNow, makeCatalog, q, seededRandom } from './fixtures';

const catalog = makeCatalog([
  q('a1', 'a'),
  q('a2', 'a'),
  q('a3', 'a'),
  q('a4', 'a', false),
  q('b1', 'b'),
  q('b2', 'b'),
  q('c1', 'c', false),
]);

function start(categories: string[], seed = 1): GameSession {
  return createSession({ selectedCategoryIds: categories }, catalog, seededRandom(seed), {
    now: fixedNow,
    createId: fixedId,
  });
}

function play(session: GameSession, steps: Array<'next' | 'back'>): GameSession {
  return steps.reduce(
    (s, step) =>
      step === 'next'
        ? nextQuestion(s, undefined, fixedNow)
        : previousQuestion(s, undefined, fixedNow),
    session,
  );
}

describe('filtering', () => {
  it('includes only enabled questions from selected categories (AC3)', () => {
    expect(getEligibleQuestions(catalog, ['a']).map((x) => x.id)).toEqual(['a1', 'a2', 'a3']);
    expect(getEligibleQuestions(catalog, ['a', 'b']).map((x) => x.id)).toEqual([
      'a1',
      'a2',
      'a3',
      'b1',
      'b2',
    ]);
  });

  it('excludes disabled questions', () => {
    expect(countEligibleQuestions(catalog, ['c'])).toBe(0);
    expect(getEligibleQuestions(catalog, ['a']).some((x) => x.id === 'a4')).toBe(false);
  });

  it('returns nothing for no selected categories', () => {
    expect(countEligibleQuestions(catalog, [])).toBe(0);
  });

  it('deduplicates question ids', () => {
    const dup = makeCatalog([q('x', 'a'), q('x', 'a'), q('y', 'a')]);
    expect(getEligibleQuestions(dup, ['a']).map((x) => x.id)).toEqual(['x', 'y']);
  });
});

describe('shuffle', () => {
  it('keeps every element exactly once', () => {
    const items = Array.from({ length: 200 }, (_, i) => i);
    const result = shuffle(items, seededRandom(42));
    expect(result).toHaveLength(200);
    expect([...result].sort((x, y) => x - y)).toEqual(items);
    expect(result).not.toEqual(items);
  });

  it('does not mutate its input and is deterministic with an injected RNG', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const copy = items.slice();
    expect(shuffle(items, seededRandom(7))).toEqual(shuffle(items, seededRandom(7)));
    expect(items).toEqual(copy);
  });

  it('handles random() values at the boundaries', () => {
    expect(shuffle([1, 2, 3], () => 0.999999999).sort()).toEqual([1, 2, 3]);
    expect(shuffle([1, 2, 3], () => 0).sort()).toEqual([1, 2, 3]);
  });

  it('produces every permutation of 3 items with roughly equal frequency', () => {
    const random = seededRandom(3);
    const counts = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const key = shuffle(['a', 'b', 'c'], random).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    for (const count of counts.values()) expect(count).toBeGreaterThan(850);
  });
});

describe('createSession', () => {
  it('creates an active session with a full shuffled order (AC1)', () => {
    const session = start(['a', 'b']);
    expect(session).toMatchObject({
      id: 'session-1',
      schemaVersion: 1,
      catalogVersion: 'test-1',
      currentIndex: 0,
      status: 'active',
      skippedQuestionIds: [],
      selectedCategoryIds: ['a', 'b'],
      createdAt: fixedNow(),
    });
    expect([...session.questionOrder].sort()).toEqual(['a1', 'a2', 'a3', 'b1', 'b2']);
    expect(new Set(session.questionOrder).size).toBe(session.questionOrder.length);
    expect(getCurrentQuestion(session, catalog)?.id).toBe(session.questionOrder[0]);
  });

  it('throws for an empty pool', () => {
    expect(() => start([])).toThrow(EmptyPoolError);
    expect(() => start(['c'])).toThrow(EmptyPoolError);
  });

  it('ignores unknown and duplicate category ids', () => {
    const session = start(['a', 'a', 'zzz']);
    expect(session.selectedCategoryIds).toEqual(['a']);
  });

  it('creates a new id and shuffle on restart (AC7)', () => {
    let n = 0;
    const deps = { now: fixedNow, createId: () => `id-${++n}` };
    const random = seededRandom(9);
    const first = createSession({ selectedCategoryIds: ['a', 'b'] }, catalog, random, deps);
    const second = createSession({ selectedCategoryIds: ['a', 'b'] }, catalog, random, deps);
    expect(first.id).not.toBe(second.id);
    expect(first.questionOrder).not.toEqual(second.questionOrder);
  });
});

describe('game length and unseen-first', () => {
  const big = makeCatalog(Array.from({ length: 20 }, (_, i) => q(`x${i}`, 'a')));
  const make = (length: 15 | 30 | 'all', seen: string[] = []) =>
    createSession(
      { selectedCategoryIds: ['a'], length, seenQuestionIds: seen },
      big,
      seededRandom(5),
    );

  it('limits the deck to the chosen length', () => {
    expect(make(15).questionOrder).toHaveLength(15);
    // Fewer eligible questions than the length: all of them.
    expect(make(30).questionOrder).toHaveLength(20);
    expect(make('all').questionOrder).toHaveLength(20);
  });

  it('marks endless games and uses every question', () => {
    const endless = createSession(
      { selectedCategoryIds: ['a'], length: 'endless' },
      big,
      seededRandom(5),
    );
    expect(endless.endless).toBe(true);
    expect(endless.questionOrder).toHaveLength(20);
    expect(make('all').endless).toBeUndefined();
  });

  it('prefers questions that were not seen before', () => {
    const seen = Array.from({ length: 10 }, (_, i) => `x${i}`);
    const order = make(15, seen).questionOrder;
    const unseen = order.filter((id) => !seen.includes(id));
    expect(unseen).toHaveLength(10);
    // The 10 unseen ones come first, then the 5 least recently seen.
    expect(order.slice(0, 10).every((id) => !seen.includes(id))).toBe(true);
    expect([...order.slice(10)].sort()).toEqual(['x0', 'x1', 'x2', 'x3', 'x4']);
  });

  it('records talked-about questions as most recent and caps the history', () => {
    expect(recordSeen(['a', 'b', 'c'], 'a', 10)).toEqual(['b', 'c', 'a']);
    expect(recordSeen(['a', 'b', 'c'], 'd', 3)).toEqual(['b', 'c', 'd']);
  });
});

describe('transitions', () => {
  it('shows every question exactly once when moving forward (AC2)', () => {
    let session = start(['a', 'b']);
    const seen: string[] = [];
    while (session.status === 'active') {
      seen.push(getCurrentQuestion(session, catalog)!.id);
      session = nextQuestion(session);
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });

  it('next consumes the question and advances', () => {
    const session = nextQuestion(start(['a']), undefined, fixedNow);
    expect(session.currentIndex).toBe(1);
    expect(session.status).toBe('active');
  });

  it('back returns to the previous question', () => {
    const s0 = start(['a']);
    const s2 = play(s0, ['next', 'next']);
    const back = previousQuestion(s2, 2, fixedNow);
    expect(back.currentIndex).toBe(1);
    expect(getCurrentQuestion(back, catalog)?.id).toBe(s0.questionOrder[1]);
    // The order is unchanged, so moving forward again shows the same questions.
    expect(back.questionOrder).toEqual(s0.questionOrder);
  });

  it('back does nothing on the first question', () => {
    const s0 = start(['a']);
    expect(previousQuestion(s0)).toBe(s0);
  });

  it('completes after the last question with next (AC6)', () => {
    const done = play(start(['a']), ['next', 'next', 'next']);
    expect(done.status).toBe('completed');
    expect(done.currentIndex).toBe(done.questionOrder.length);
    expect(isSessionComplete(done)).toBe(true);
    expect(getCurrentQuestion(done, catalog)).toBeNull();
  });

  it('completes a single-question pool on consumption', () => {
    const single = makeCatalog([q('only', 'a')]);
    const session = createSession({ selectedCategoryIds: ['a'] }, single, seededRandom(1));
    expect(getProgress(session)).toMatchObject({ currentNumber: 1, total: 1 });
    expect(nextQuestion(session).status).toBe('completed');
  });

  it('does not move completed or ended sessions', () => {
    const done = play(start(['a']), ['next', 'next', 'next']);
    expect(nextQuestion(done)).toBe(done);
    expect(previousQuestion(done)).toBe(done);
    const ended = endSession(start(['a']), fixedNow);
    expect(nextQuestion(ended)).toBe(ended);
    expect(previousQuestion(ended)).toBe(ended);
  });

  it('guards against rapid repeated actions using the expected index and question', () => {
    const s0 = start(['a']);
    const s1 = nextQuestion(s0, 0, fixedNow);
    // A second tap dispatched for the same question is ignored.
    expect(nextQuestion(s1, 0, fixedNow)).toBe(s1);
    expect(previousQuestion(s1, 0, fixedNow)).toBe(s1);
    expect(nextQuestion(s1, 1, fixedNow, s0.questionOrder[0])).toBe(s1);
    expect(nextQuestion(s1, 1, fixedNow, s0.questionOrder[1]).currentIndex).toBe(2);
  });

  it('does not mutate the input session', () => {
    const s0 = nextQuestion(start(['a']));
    const snapshot = structuredClone(s0);
    previousQuestion(s0);
    nextQuestion(s0);
    endSession(s0);
    expect(s0).toEqual(snapshot);
  });
});

describe('termination', () => {
  it('marks an active session as ended and not resumable (AC10)', () => {
    const ended = endSession(start(['a']), fixedNow);
    expect(ended.status).toBe('ended');
    expect(isResumable(ended)).toBe(false);
  });

  it('cannot end a completed session', () => {
    const done = play(start(['a']), ['next', 'next', 'next']);
    expect(endSession(done)).toBe(done);
  });
});

describe('progress', () => {
  it('reports number, total and consumed, also after going back', () => {
    const s = play(start(['a', 'b']), ['next', 'next', 'back']);
    expect(getProgress(s)).toEqual({
      currentNumber: 2,
      total: 5,
      consumed: 1,
      skipped: 0,
      advanced: 1,
      fraction: 0.2,
    });
  });

  it('reports a completed session with index equal to length', () => {
    const done = play(start(['b']), ['next', 'next']);
    expect(getProgress(done)).toMatchObject({ currentNumber: 2, consumed: 2, advanced: 2 });
  });

  it('still counts skipped questions from games saved before 0.3', () => {
    const legacy: GameSession = {
      ...play(start(['b']), ['next', 'next']),
      skippedQuestionIds: [],
    };
    legacy.skippedQuestionIds = [legacy.questionOrder[0]!];
    expect(getProgress(legacy)).toMatchObject({ consumed: 2, skipped: 1, advanced: 1 });
  });
});

describe('reconcileSession', () => {
  it('leaves an up-to-date session unchanged', () => {
    const s = start(['a']);
    expect(reconcileSession(s, catalog)).toEqual({ kind: 'unchanged', session: s });
  });

  it('updates only the catalog version if no ids are missing', () => {
    const s = start(['a']);
    const outcome = reconcileSession(s, { ...catalog, catalogVersion: 'test-2' });
    expect(outcome).toMatchObject({ kind: 'updated', removed: 0 });
    if (outcome.kind === 'updated') expect(outcome.session.questionOrder).toEqual(s.questionOrder);
  });

  it('bypasses missing ids while preserving order and position', () => {
    const s: GameSession = {
      ...start(['a', 'b']),
      questionOrder: ['a1', 'gone1', 'b1', 'gone2', 'a2'],
      currentIndex: 3,
      skippedQuestionIds: ['gone1'],
    };
    const outcome = reconcileSession(s, catalog, fixedNow);
    expect(outcome.kind).toBe('updated');
    if (outcome.kind !== 'updated') return;
    expect(outcome.removed).toBe(2);
    expect(outcome.session.questionOrder).toEqual(['a1', 'b1', 'a2']);
    // a1 and b1 were consumed; the current question was the removed gone2, so a2 is next.
    expect(outcome.session.currentIndex).toBe(2);
    expect(outcome.session.skippedQuestionIds).toEqual([]);
    expect(outcome.session.status).toBe('active');
  });

  it('completes the session if only consumed questions remain', () => {
    const s: GameSession = {
      ...start(['a']),
      questionOrder: ['a1', 'gone'],
      currentIndex: 1,
    };
    const outcome = reconcileSession(s, catalog, fixedNow);
    expect(outcome.kind === 'updated' && outcome.session.status).toBe('completed');
  });

  it('discards a session with no remaining questions', () => {
    const s: GameSession = { ...start(['a']), questionOrder: ['gone1', 'gone2'], currentIndex: 0 };
    expect(reconcileSession(s, catalog)).toEqual({ kind: 'discarded', reason: 'empty' });
  });
});
