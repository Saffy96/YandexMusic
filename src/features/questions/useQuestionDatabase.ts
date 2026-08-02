import { createContext, useContext } from 'react';
import type { Question, QuestionDatabaseMeta } from '../../types/question';

export type ReadyQuestionDatabase = {
  questions: Question[];
  meta: QuestionDatabaseMeta;
};

export const QuestionDatabaseContext =
  createContext<ReadyQuestionDatabase | null>(null);

export function useQuestionDatabase(): ReadyQuestionDatabase {
  const database = useContext(QuestionDatabaseContext);
  if (!database) throw new Error('QuestionDatabaseProvider is not mounted');
  return database;
}
