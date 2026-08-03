import { describe, expect, it } from 'vitest';
import type { ExamAnswer } from '../types/database';
import type { Question } from '../types/question';
import {
  analyzeMainExamResult,
  buildExamAnswers,
  calculateAdditionalResult,
  selectAdditionalQuestions,
  selectExamQuestions,
  shouldFinishExamImmediately,
} from './exam';
import { loadTestQuestionDatabase } from '../test/loadQuestionDatabase';

const database = loadTestQuestionDatabase();
const allQuestions = database.questions;
const mainQuestions = selectExamQuestions(allQuestions, () => 0.42);

function answersWithErrors(errorIndexes: number[]): ExamAnswer[] {
  const selected = Object.fromEntries(
    mainQuestions.map((question) => [question.id, question.correctAnswerId]),
  );
  for (const index of errorIndexes) selected[mainQuestions[index]!.id] = -1;
  return buildExamAnswers(mainQuestions, selected);
}

function correctAnswers(questions: Question[]): ExamAnswer[] {
  return buildExamAnswers(
    questions,
    Object.fromEntries(
      questions.map((question) => [question.id, question.correctAnswerId]),
    ),
  );
}

describe('действующие правила экзамена', () => {
  it('выбирает четыре тематических блока по пять вопросов', () => {
    expect(mainQuestions).toHaveLength(20);
    expect(
      [1, 2, 3, 4].map(
        (block) =>
          mainQuestions.filter((item) => item.blockNumber === block).length,
      ),
    ).toEqual([5, 5, 5, 5]);
  });

  it('20 правильных ответов — экзамен сдан', () => {
    expect(analyzeMainExamResult(answersWithErrors([]))).toEqual({
      status: 'passed',
      wrongAnswers: [],
    });
  });

  it('одна ошибка назначает пять дополнительных вопросов', () => {
    const result = analyzeMainExamResult(answersWithErrors([0]));
    expect(result.status).toBe('additional-required');
    if (result.status === 'additional-required') {
      expect(result.additionalQuestionsCount).toBe(5);
      expect(result.additionalDurationSeconds).toBe(300);
      expect(result.requiredBlocks).toEqual([1]);
    }
  });

  it('одна ошибка и пять правильных дополнительных ответов — сдан', () => {
    const additional = selectAdditionalQuestions(
      allQuestions,
      mainQuestions.map((item) => item.id),
      [mainQuestions[0]!],
      () => 0.25,
    );
    expect(
      calculateAdditionalResult(correctAnswers(additional.questions)).status,
    ).toBe('passed');
  });

  it('любая ошибка в дополнительной части — не сдан', () => {
    const answers = correctAnswers(mainQuestions.slice(0, 5));
    answers[0] = { ...answers[0]!, selectedAnswerId: -1, isCorrect: false };
    expect(calculateAdditionalResult(answers)).toMatchObject({
      status: 'failed',
      reason: 'additional-error',
    });
  });

  it('две ошибки в разных блоках назначают десять вопросов', () => {
    const result = analyzeMainExamResult(answersWithErrors([0, 5]));
    expect(result.status).toBe('additional-required');
    if (result.status === 'additional-required') {
      expect(result.requiredBlocks).toEqual([1, 2]);
      expect(result.additionalQuestionsCount).toBe(10);
      expect(result.additionalDurationSeconds).toBe(600);
    }
  });

  it('две ошибки в одном блоке — не сдан', () => {
    expect(analyzeMainExamResult(answersWithErrors([0, 1]))).toMatchObject({
      status: 'failed',
      reason: 'two-errors-in-one-block',
    });
  });

  it('три ошибки — не сдан', () => {
    expect(analyzeMainExamResult(answersWithErrors([0, 5, 10]))).toMatchObject({
      status: 'failed',
      reason: 'three-or-more-errors',
    });
  });

  it('не завершает основную часть сразу после третьей ошибки', () => {
    expect(shouldFinishExamImmediately('main', false)).toBe(false);
    expect(shouldFinishExamImmediately('additional', false)).toBe(true);
  });

  it('тайм-аут с одним пропущенным вопросом назначает допблок', () => {
    const answers = answersWithErrors([]);
    answers[0] = { ...answers[0]!, selectedAnswerId: null, isCorrect: false };
    expect(analyzeMainExamResult(answers).status).toBe('additional-required');
  });

  it('тайм-аут с двумя пропусками одного блока — не сдан', () => {
    const answers = answersWithErrors([]);
    for (const index of [0, 1])
      answers[index] = {
        ...answers[index]!,
        selectedAnswerId: null,
        isCorrect: false,
      };
    expect(analyzeMainExamResult(answers)).toMatchObject({
      status: 'failed',
      reason: 'two-errors-in-one-block',
    });
  });

  it('дополнительные вопросы не повторяют основную часть и не дублируются', () => {
    const additional = selectAdditionalQuestions(
      allQuestions,
      mainQuestions.map((item) => item.id),
      [mainQuestions[0]!, mainQuestions[5]!],
      () => 0.75,
    );
    const ids = additional.questions.map((item) => item.id);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids.some((id) => mainQuestions.some((item) => item.id === id))).toBe(
      false,
    );
  });
});

describe('выбор цельных экзаменационных блоков', () => {
  it('собирает четыре упорядоченные пятёрки из независимо выбранных билетов', () => {
    const selected = selectExamQuestions(allQuestions, () => 0.42);

    expect(selected).toHaveLength(20);
    for (const blockNumber of [1, 2, 3, 4]) {
      const block = selected.filter(
        (question) => question.blockNumber === blockNumber,
      );
      const expectedStart = (blockNumber - 1) * 5 + 1;
      expect(block).toHaveLength(5);
      expect(new Set(block.map((question) => question.ticketNumber)).size).toBe(
        1,
      );
      expect(block.map((question) => question.questionNumber)).toEqual([
        expectedStart,
        expectedStart + 1,
        expectedStart + 2,
        expectedStart + 3,
        expectedStart + 4,
      ]);
    }
  });

  it('допускает один билет в разных блоках без повторения вопросов', () => {
    const selected = selectExamQuestions(allQuestions, () => 0);

    expect(new Set(selected.map((question) => question.ticketNumber))).toEqual(
      new Set([1]),
    );
    expect(new Set(selected.map((question) => question.id)).size).toBe(20);
  });

  it('не мутирует исходный массив и воспроизводит результат с тестовым random', () => {
    const input = [...allQuestions].reverse();
    const originalOrder = input.map((question) => question.id);

    const first = selectExamQuestions(input, () => 0.25);
    const second = selectExamQuestions(input, () => 0.25);

    expect(first.map((question) => question.id)).toEqual(
      second.map((question) => question.id),
    );
    expect(input.map((question) => question.id)).toEqual(originalOrder);
  });

  it('сообщает о повреждённой или неполной пятёрке', () => {
    const damaged = allQuestions.filter(
      (question) =>
        !(question.ticketNumber === 1 && question.questionNumber === 3),
    );

    expect(() => selectExamQuestions(damaged, () => 0)).toThrow(
      /Повреждена база вопросов: билет 1, блок 1/,
    );
  });
});

describe('выбор цельных дополнительных блоков', () => {
  it('для одной ошибки выбирает другую цельную пятёрку того же блока', () => {
    const additional = selectAdditionalQuestions(
      allQuestions,
      mainQuestions.map((question) => question.id),
      [mainQuestions[0]!],
      () => 0.25,
    );
    const sourceTicket = mainQuestions[0]!.ticketNumber;

    expect(additional.questions).toHaveLength(5);
    expect(additional.selectionMode).toBe('block-fallback');
    expect(
      new Set(additional.questions.map((question) => question.ticketNumber))
        .size,
    ).toBe(1);
    expect(additional.questions[0]!.ticketNumber).not.toBe(sourceTicket);
    expect(
      additional.questions.map((question) => question.blockNumber),
    ).toEqual([1, 1, 1, 1, 1]);
    expect(
      additional.questions.map((question) => question.questionNumber),
    ).toEqual([1, 2, 3, 4, 5]);
    expect(
      additional.questions.some((question) =>
        mainQuestions.some((main) => main.id === question.id),
      ),
    ).toBe(false);
  });

  it('для двух ошибок выбирает две независимые цельные пятёрки без повторов', () => {
    const additional = selectAdditionalQuestions(
      allQuestions,
      mainQuestions.map((question) => question.id),
      [mainQuestions[0]!, mainQuestions[5]!],
      () => 0,
    );
    const firstBlock = additional.questions.slice(0, 5);
    const secondBlock = additional.questions.slice(5, 10);

    expect(additional.questions).toHaveLength(10);
    expect(
      new Set(additional.questions.map((question) => question.id)).size,
    ).toBe(10);
    expect(
      new Set(firstBlock.map((question) => question.ticketNumber)).size,
    ).toBe(1);
    expect(
      new Set(secondBlock.map((question) => question.ticketNumber)).size,
    ).toBe(1);
    expect(firstBlock.map((question) => question.questionNumber)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(secondBlock.map((question) => question.questionNumber)).toEqual([
      6, 7, 8, 9, 10,
    ]);
    expect(firstBlock[0]!.ticketNumber).not.toBe(secondBlock[0]!.ticketNumber);
  });

  it('сообщает об отсутствии полного альтернативного блока', () => {
    const mainBlock = mainQuestions.filter(
      (question) => question.blockNumber === 1,
    );
    const incompleteAlternative = allQuestions
      .filter(
        (question) =>
          question.ticketNumber !== mainBlock[0]!.ticketNumber &&
          question.blockNumber === 1,
      )
      .slice(0, 4);

    expect(() =>
      selectAdditionalQuestions(
        [...mainBlock, ...incompleteAlternative],
        mainBlock.map((question) => question.id),
        [mainBlock[0]!],
        () => 0,
      ),
    ).toThrow(/Нет полного альтернативного блока 1/);
  });
});
