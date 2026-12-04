import type { Catalog, Category, Question } from '../domain/models';
import categoriesJson from './categories.json';
import questionsJson from './questions.json';

interface QuestionsFile {
  catalogVersion: string;
  questions: Question[];
}

const questionsFile = questionsJson as QuestionsFile;

/** The bundled, versioned question catalog. */
export const catalog: Catalog = {
  catalogVersion: questionsFile.catalogVersion,
  categories: categoriesJson as Category[],
  questions: questionsFile.questions,
};
