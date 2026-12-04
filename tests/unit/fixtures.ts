import type { Catalog, Question } from '../../src/domain/models';

export function q(id: string, categoryId: string, enabled = true): Question {
  return { id, categoryId, enabled, text: { en: `EN ${id}?`, de: `DE ${id}?` } };
}

export function makeCatalog(questions: Question[], catalogVersion = 'test-1'): Catalog {
  return {
    catalogVersion,
    categories: [
      { id: 'a', name: { en: 'Alpha', de: 'Alpha' }, icon: 'wave', color: 'sage' },
      { id: 'b', name: { en: 'Beta', de: 'Beta' }, icon: 'heart', color: 'rose' },
      { id: 'c', name: { en: 'Gamma', de: 'Gamma' }, icon: 'smile', color: 'amber' },
    ],
    questions,
  };
}

/** Deterministic pseudo random generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fixedNow = () => '2026-01-01T00:00:00.000Z';
export const fixedId = () => 'session-1';
