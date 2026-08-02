import { describe, expect, it } from 'vitest';
import {
  buildAdditionalQuestionsPlan,
  calculateExamResult,
  formatExamDuration,
  selectExamQuestions,
} from './exam';
import { loadQuestionDatabase } from './questions';

describe('экзаменационная логика', () => {
  const database = loadQuestionDatabase();
  if (!database.success) throw new Error(database.message);
  const questions = database.questions;

  it('выбирает 20 вопросов из разных билетов', () => {
    const selected = selectExamQuestions(questions, 20, () => 0.42);
    expect(selected).toHaveLength(20);
    expect(
      new Set(selected.map((question) => question.ticketNumber)).size,
    ).toBe(20);
  });

  it('считает экзамен сданным при двух ошибках', () => {
    const selected = questions.slice(0, 20);
    const answers = Object.fromEntries(
      selected.map((question) => [question.id, question.correctAnswerId]),
    );
    answers[selected[0]!.id] = -1;
    answers[selected[1]!.id] = -1;
    const result = calculateExamResult(selected, answers);
    expect(result.correctAnswers).toBe(18);
    expect(result.wrongAnswers).toBe(2);
    expect(result.passed).toBe(true);
  });

  it('считает пропущенные вопросы ошибками', () => {
    const result = calculateExamResult(questions.slice(0, 20), {});
    expect(result.wrongAnswers).toBe(20);
    expect(result.passed).toBe(false);
  });

  it('готовит отдельный, пока выключенный план дополнительных вопросов', () => {
    expect(buildAdditionalQuestionsPlan(2)).toEqual({
      enabled: false,
      questionsPerMistake: 5,
      totalQuestions: 10,
    });
    expect(formatExamDuration(1199)).toBe('19:59');
  });
});
