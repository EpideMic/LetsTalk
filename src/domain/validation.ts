import {
  LANGUAGES,
  DEFAULT_SESSION_LENGTH,
  HISTORY_SCHEMA_VERSION,
  PREFERENCES_SCHEMA_VERSION,
  SESSION_LENGTHS,
  TEXT_SIZES,
  SESSION_SCHEMA_VERSION,
  SESSION_STATUSES,
  THEMES,
  type Catalog,
  type GameSession,
  type Language,
  type ThemePreference,
  type UserPreferences,
  type QuestionHistory,
  type SessionLength,
  type TextSize,
} from './models';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function isLocalized(value: unknown): boolean {
  return isRecord(value) && LANGUAGES.every((lang) => isNonEmptyString(value[lang]));
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

export function isTheme(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export interface CatalogRules {
  minEnabledQuestions: number;
  minPerCategory: number;
}

export const DEFAULT_CATALOG_RULES: CatalogRules = { minEnabledQuestions: 150, minPerCategory: 30 };

/**
 * Validates the static content catalog. Returns a list of human-readable
 * problems; an empty list means the catalog is valid. Runs in CI
 * (`npm run validate:catalog`).
 */
export function validateCatalog(
  catalog: Catalog,
  rules: CatalogRules = DEFAULT_CATALOG_RULES,
): string[] {
  const errors: string[] = [];
  if (!isNonEmptyString(catalog.catalogVersion)) errors.push('catalogVersion is missing');

  const categoryIds = new Set<string>();
  for (const category of catalog.categories) {
    if (!isNonEmptyString(category.id)) errors.push('category without id');
    else if (categoryIds.has(category.id)) errors.push(`duplicate category id ${category.id}`);
    categoryIds.add(category.id);
    if (!isLocalized(category.name)) errors.push(`category ${category.id} has incomplete names`);
    if (!isNonEmptyString(category.icon)) errors.push(`category ${category.id} has no icon`);
    if (!isNonEmptyString(category.color)) errors.push(`category ${category.id} has no color`);
  }

  const questionIds = new Set<string>();
  const texts: Record<Language, Map<string, string>> = { en: new Map(), de: new Map() };
  const enabledPerCategory = new Map<string, number>();
  let enabledTotal = 0;

  for (const question of catalog.questions) {
    if (!isNonEmptyString(question.id)) {
      errors.push('question without id');
      continue;
    }
    if (questionIds.has(question.id)) errors.push(`duplicate question id ${question.id}`);
    questionIds.add(question.id);
    if (!categoryIds.has(question.categoryId)) {
      errors.push(`question ${question.id} references unknown category ${question.categoryId}`);
    }
    if (typeof question.enabled !== 'boolean') {
      errors.push(`question ${question.id} has no enabled flag`);
    }
    if (!isLocalized(question.text)) {
      errors.push(`question ${question.id} has incomplete translations`);
      continue;
    }
    for (const lang of LANGUAGES) {
      const normalized = question.text[lang].trim().toLowerCase().replace(/\s+/g, ' ');
      const other = texts[lang].get(normalized);
      if (other) errors.push(`questions ${other} and ${question.id} have the same ${lang} text`);
      else texts[lang].set(normalized, question.id);
    }
    if (question.enabled) {
      enabledTotal++;
      enabledPerCategory.set(
        question.categoryId,
        (enabledPerCategory.get(question.categoryId) ?? 0) + 1,
      );
    }
  }

  if (enabledTotal < rules.minEnabledQuestions) {
    errors.push(`only ${enabledTotal} enabled questions (minimum ${rules.minEnabledQuestions})`);
  }
  for (const id of categoryIds) {
    const count = enabledPerCategory.get(id) ?? 0;
    if (count < rules.minPerCategory) {
      errors.push(
        `category ${id} has ${count} enabled questions (minimum ${rules.minPerCategory})`,
      );
    }
  }
  return errors;
}

/** Parses and validates a stored session. Returns null if the data is not a valid session. */
export function parseSession(value: unknown): GameSession | null {
  if (!isRecord(value)) return null;
  const {
    id,
    schemaVersion,
    catalogVersion,
    selectedCategoryIds,
    questionOrder,
    currentIndex,
    skippedQuestionIds,
    status,
    createdAt,
    updatedAt,
  } = value;
  if (!isNonEmptyString(id)) return null;
  if (schemaVersion !== SESSION_SCHEMA_VERSION) return null;
  if (typeof catalogVersion !== 'string') return null;
  if (!isStringArray(selectedCategoryIds) || !isStringArray(questionOrder)) return null;
  if (!isStringArray(skippedQuestionIds)) return null;
  if (questionOrder.length === 0 || new Set(questionOrder).size !== questionOrder.length) {
    return null;
  }
  if (typeof currentIndex !== 'number' || !Number.isInteger(currentIndex)) return null;
  if (currentIndex < 0 || currentIndex > questionOrder.length) return null;
  if (typeof status !== 'string' || !(SESSION_STATUSES as readonly string[]).includes(status)) {
    return null;
  }
  if (status === 'active' && currentIndex >= questionOrder.length) return null;
  if (status === 'completed' && currentIndex !== questionOrder.length) return null;
  const inOrder = new Set(questionOrder);
  if (new Set(skippedQuestionIds).size !== skippedQuestionIds.length) return null;
  if (!skippedQuestionIds.every((qid) => inOrder.has(qid))) return null;
  if (typeof createdAt !== 'string' || typeof updatedAt !== 'string') return null;

  return {
    id,
    schemaVersion,
    catalogVersion,
    selectedCategoryIds,
    questionOrder,
    currentIndex,
    skippedQuestionIds,
    status: status as GameSession['status'],
    ...(value.endless === true ? { endless: true } : {}),
    createdAt,
    updatedAt,
  };
}

/** Parses and validates stored preferences. Returns null if the data is not valid. */
export function parsePreferences(value: unknown): UserPreferences | null {
  if (!isRecord(value)) return null;
  const { schemaVersion, language, theme, selectedCategoryIds, sessionLength, textSize } = value;
  if (schemaVersion !== PREFERENCES_SCHEMA_VERSION) return null;
  if (!isLanguage(language) || !isTheme(theme) || !isStringArray(selectedCategoryIds)) return null;
  return {
    schemaVersion,
    language,
    theme,
    selectedCategoryIds: Array.from(new Set(selectedCategoryIds)),
    // Added in 0.3: older preferences don't have it, so fall back to the default.
    sessionLength: isSessionLength(sessionLength) ? sessionLength : DEFAULT_SESSION_LENGTH,
    textSize: isTextSize(textSize) ? textSize : 'normal',
  };
}

export function isTextSize(value: unknown): value is TextSize {
  return (TEXT_SIZES as readonly unknown[]).includes(value);
}

export function isSessionLength(value: unknown): value is SessionLength {
  return (SESSION_LENGTHS as readonly unknown[]).includes(value);
}

export function parseHistory(value: unknown): QuestionHistory | null {
  if (!isRecord(value)) return null;
  const { schemaVersion, seenQuestionIds } = value;
  if (schemaVersion !== HISTORY_SCHEMA_VERSION || !isStringArray(seenQuestionIds)) return null;
  return { schemaVersion, seenQuestionIds: Array.from(new Set(seenQuestionIds)) };
}
