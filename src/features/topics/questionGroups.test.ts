import { describe, expect, it } from 'vitest';
import { loadTestQuestionDatabase } from '../../test/loadQuestionDatabase';
import { getQuestionGroups, matchesQuestionGroup } from './questionGroups';

const questions = loadTestQuestionDatabase().questions;

describe('группы вопросов', () => {
  it('создаёт тематические группы с количеством вопросов', () => {
    const groups = getQuestionGroups(questions);

    expect(groups).toContainEqual({
      name: 'Оказание первой медицинской помощи',
      questionsCount: 22,
      answeredQuestions: 0,
      wrongAnswers: 0,
    });
    expect(groups).toContainEqual({
      name: 'Проезд перекрестков',
      questionsCount: 141,
      answeredQuestions: 0,
      wrongAnswers: 0,
    });
    expect(
      groups.find((group) => group.name === 'Трамваи')?.questionsCount,
    ).toBe(50);
  });

  it('показывает количество решённых вопросов и допущенных ошибок', () => {
    const question = questions.find((item) =>
      item.topics.includes('Оказание первой медицинской помощи'),
    )!;
    const groups = getQuestionGroups(questions, [
      {
        questionId: question.id,
        correctAnswers: 2,
        wrongAnswers: 3,
        correctStreak: 1,
        totalAnswers: 5,
        trainingCorrectAnswers: 2,
        trainingWrongAnswers: 3,
        examCorrectAnswers: 0,
        examWrongAnswers: 0,
        isFavorite: false,
        isLearned: false,
      },
    ]);
    const firstAid = groups.find(
      (group) => group.name === 'Оказание первой медицинской помощи',
    );

    expect(firstAid).toMatchObject({
      answeredQuestions: 1,
      wrongAnswers: 3,
    });
  });

  it('каждый вопрос входит хотя бы в одну отображаемую группу', () => {
    const groups = getQuestionGroups(questions);

    for (const question of questions) {
      expect(
        groups.some((group) => matchesQuestionGroup(question, group.name)),
      ).toBe(true);
    }
  });
});
