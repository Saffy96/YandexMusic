import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadTestQuestionDatabase } from '../test/loadQuestionDatabase';

const database = loadTestQuestionDatabase();

describe('полная база вопросов', () => {
  it('содержит 40 билетов по 20 уникальных вопросов', () => {
    expect(database.questions).toHaveLength(800);
    expect(
      new Set(database.questions.map((question) => question.id)).size,
    ).toBe(800);
    for (let ticket = 1; ticket <= 40; ticket += 1) {
      expect(
        database.questions.filter(
          (question) => question.ticketNumber === ticket,
        ),
      ).toHaveLength(20);
    }
  });

  it('содержит все указанные локальные изображения', () => {
    const paths = database.questions.flatMap((question) =>
      question.image?.localPath ? [question.image.localPath] : [],
    );
    expect(paths).toHaveLength(549);
    for (const path of paths) {
      expect(existsSync(resolve('public', path.replace(/^\//, '')))).toBe(true);
    }
  });

  it('не содержит одинаковые или потерявшие число варианты ответа', () => {
    for (const question of database.questions) {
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
