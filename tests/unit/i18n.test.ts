import { describe, expect, it } from 'vitest';
import de from '../../src/i18n/de.json';
import en from '../../src/i18n/en.json';
import { detectLanguage, translate, translatePlural } from '../../src/i18n';

describe('i18n', () => {
  it('has the same keys in English and German, all non-empty', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    for (const value of [...Object.values(en), ...Object.values(de)]) {
      expect(value.trim()).not.toBe('');
    }
  });

  it('interpolates parameters', () => {
    expect(translate('en', 'game.progress', { current: 3, total: 10 })).toBe('Question 3 of 10');
    expect(translate('de', 'game.progress', { current: 3, total: 10 })).toBe('Frage 3 von 10');
  });

  it('selects plural forms', () => {
    expect(translatePlural('en', 'categories.count', 1)).toBe('1 question available');
    expect(translatePlural('en', 'categories.count', 0)).toBe('0 questions available');
    expect(translatePlural('de', 'categories.count', 42)).toBe('42 Fragen verfügbar');
  });

  it('detects the browser language with English fallback', () => {
    expect(detectLanguage(['de-DE'])).toBe('de');
    expect(detectLanguage(['fr', 'de-CH'])).toBe('de');
    expect(detectLanguage(['en-GB', 'de'])).toBe('en');
    expect(detectLanguage(['ja'])).toBe('en');
    expect(detectLanguage(undefined)).toBe('en');
  });
});
