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
    });
    expect(groups).toContainEqual({
      name: 'Проезд перекрестков',
      questionsCount: 141,
    });
    expect(
      groups.find((group) => group.name === 'Трамваи')?.questionsCount,
    ).toBe(50);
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
