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
