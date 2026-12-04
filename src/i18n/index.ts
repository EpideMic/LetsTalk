import type { Language } from '../domain/models';
import de from './de.json';
import en from './en.json';

export type MessageKey = keyof typeof en;
export type PluralKey = {
  [K in MessageKey]: K extends `${infer Base}.one` ? Base : never;
}[MessageKey];

export type Messages = Record<MessageKey, string>;

/** German must provide every English key; `satisfies` enforces this at compile time. */
const dictionaries: Record<Language, Messages> = { en, de: de satisfies Messages };

export type Params = Record<string, string | number>;

function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function translate(language: Language, key: MessageKey, params?: Params): string {
  const message = dictionaries[language][key] ?? dictionaries.en[key] ?? key;
  return interpolate(message, params);
}

export function translatePlural(
  language: Language,
  key: PluralKey,
  count: number,
  params?: Params,
): string {
  const form = new Intl.PluralRules(language).select(count) === 'one' ? 'one' : 'other';
  return translate(language, `${key}.${form}` as MessageKey, { count, ...params });
}

/** Picks the first supported browser language, falling back to English. */
export function detectLanguage(browserLanguages: readonly string[] | undefined): Language {
  for (const tag of browserLanguages ?? []) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return 'en';
}

export function getDictionary(language: Language): Messages {
  return dictionaries[language];
}
