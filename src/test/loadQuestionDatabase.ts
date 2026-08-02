import { readFileSync } from 'node:fs';
import { validateQuestionDatabase } from '../features/questions/questionDatabaseService';

export function loadTestQuestionDatabase() {
  const text = readFileSync(
    new URL('../../public/data/questions-abm-2026.json', import.meta.url),
    'utf8',
  );
  return validateQuestionDatabase(JSON.parse(text) as unknown);
}
