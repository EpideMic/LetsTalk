/**
 * Content validation for the bundled question catalog. Runs in CI
 * (`npm run validate:catalog`) and as part of the unit test suite.
 */
import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data/catalog';
import { validateCatalog } from '../../src/domain/validation';
import { isIconName } from '../../src/components/Icon';
import { makeCatalog, q } from './fixtures';

const enabled = catalog.questions.filter((x) => x.enabled);

describe('bundled question catalog', () => {
  it('passes catalog validation', () => {
    expect(validateCatalog(catalog)).toEqual([]);
  });

  it('has the five specified categories', () => {
    expect(catalog.categories.map((c) => c.id)).toEqual([
      'getting-to-know-you',
      'personal',
      'what-if',
      'discussion',
      'humor',
    ]);
    for (const category of catalog.categories) expect(isIconName(category.icon)).toBe(true);
  });

  it('has at least 150 enabled questions and at least 30 per category', () => {
    expect(enabled.length).toBeGreaterThanOrEqual(150);
    for (const category of catalog.categories) {
      expect(enabled.filter((x) => x.categoryId === category.id).length).toBeGreaterThanOrEqual(30);
    }
  });

  it('has unique, stable, language-independent ids', () => {
    const ids = catalog.questions.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^(gtky|pers|wif|disc|hum)-\d{3}$/);
  });

  it('has non-empty translations phrased as questions', () => {
    for (const question of catalog.questions) {
      for (const lang of ['en', 'de'] as const) {
        const text = question.text[lang];
        expect(text.trim(), `${question.id} ${lang}`).not.toBe('');
        expect(text.trim().endsWith('?'), `${question.id} ${lang} ends with ?`).toBe(true);
        expect(text, `${question.id} ${lang} has no markup`).not.toMatch(/[<>]/);
      }
    }
  });

  it('avoids closed yes/no question openers in English', () => {
    const closed = /^(do|does|did|have|has|had|are|is|was|were|would|will|can|could|should)\b/i;
    const offenders = catalog.questions.filter((x) => closed.test(x.text.en.trim()));
    expect(offenders.map((x) => x.id)).toEqual([]);
  });
});

describe('validateCatalog', () => {
  const rules = { minEnabledQuestions: 1, minPerCategory: 0 };

  it('reports duplicate ids, unknown categories and missing translations', () => {
    const broken = makeCatalog([
      q('x', 'a'),
      q('x', 'a'),
      q('y', 'nope'),
      { id: 'z', categoryId: 'a', enabled: true, text: { en: 'Hello?', de: '' } },
    ]);
    const errors = validateCatalog(broken, rules);
    expect(errors).toEqual(
      expect.arrayContaining([
        'duplicate question id x',
        'question y references unknown category nope',
        'question z has incomplete translations',
      ]),
    );
  });

  it('reports exact duplicate texts in either language', () => {
    const dup = makeCatalog([
      { id: 'p', categoryId: 'a', enabled: true, text: { en: 'Same?', de: 'Eins?' } },
      { id: 'r', categoryId: 'b', enabled: true, text: { en: 'same? ', de: 'Zwei?' } },
    ]);
    expect(validateCatalog(dup, rules)).toContain('questions p and r have the same en text');
  });

  it('enforces minimum counts', () => {
    const small = makeCatalog([q('a1', 'a'), q('b1', 'b', false)]);
    const errors = validateCatalog(small, { minEnabledQuestions: 2, minPerCategory: 1 });
    expect(errors).toContain('only 1 enabled questions (minimum 2)');
    expect(errors).toContain('category b has 0 enabled questions (minimum 1)');
  });
});
