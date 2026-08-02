import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadQuestionDatabase } from './questions';

describe('полная база вопросов', () => {
  it('содержит 40 билетов по 20 уникальных вопросов', () => {
    const result = loadQuestionDatabase();
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.questions).toHaveLength(800);
    expect(new Set(result.questions.map((question) => question.id)).size).toBe(
      800,
    );
    for (let ticket = 1; ticket <= 40; ticket += 1) {
      expect(
        result.questions.filter((question) => question.ticketNumber === ticket),
      ).toHaveLength(20);
    }
  });

  it('содержит все указанные локальные изображения', () => {
    const result = loadQuestionDatabase();
    expect(result.success).toBe(true);
    if (!result.success) return;
    const paths = result.questions.flatMap((question) =>
      question.image?.localPath ? [question.image.localPath] : [],
    );
    expect(paths).toHaveLength(549);
    for (const path of paths) {
      expect(existsSync(resolve('public', path.replace(/^\//, '')))).toBe(true);
    }
  });

  it('не содержит одинаковые или потерявшие число варианты ответа', () => {
    const result = loadQuestionDatabase();
    expect(result.success).toBe(true);
    if (!result.success) return;
    for (const question of result.questions) {
      const answers = question.answers.map((answer) => answer.text.trim());
      expect(new Set(answers).size, question.id).toBe(answers.length);
      for (const answer of answers) {
        expect(answer, `${question.id}: ${answer}`).not.toMatch(
          /^(?:[,.:;]|км\s*\/ч$|градусов$|миллиметров$|процентов$|секунд[уы]?$|секунду$|м$)/i,
        );
      }
    }
  });
});
