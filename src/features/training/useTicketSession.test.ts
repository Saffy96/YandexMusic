import { describe, expect, it } from 'vitest';
import type { Question } from '../../types/question';
import { findNextUnansweredPosition } from './useTicketSession';

const questions = Array.from({ length: 4 }, (_, index): Question => ({
  id: `question-${index + 1}`,
  category: 'ABM',
  ticketNumber: 1,
  questionNumber: index + 1,
  blockNumber: 1,
  text: `Вопрос ${index + 1}`,
  answers: [],
  correctAnswerId: 1,
  explanation: '',
  topics: [],
  image: null,
}));

describe('переходы между вопросами билета', () => {
  it('переходит к следующему неотвеченному вопросу с учётом пропусков', () => {
    expect(
      findNextUnansweredPosition(
        questions,
        { 'question-1': 1, 'question-3': 2 },
        2,
      ),
    ).toBe(3);

    expect(
      findNextUnansweredPosition(
        questions,
        { 'question-1': 1, 'question-3': 2, 'question-4': 1 },
        3,
      ),
    ).toBe(1);
  });

  it('возвращает признак завершения только когда отвечены все вопросы', () => {
    expect(
      findNextUnansweredPosition(
        questions,
        {
          'question-1': 1,
          'question-2': 1,
          'question-3': 2,
          'question-4': 1,
        },
        3,
      ),
    ).toBe(-1);
  });
});
