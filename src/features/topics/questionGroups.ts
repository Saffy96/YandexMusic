import type { QuestionProgress } from '../../types/database';
import type { Question } from '../../types/question';

export type QuestionGroup = {
  name: string;
  questionsCount: number;
  answeredQuestions: number;
  wrongAnswers: number;
};

const TRAMS_GROUP = 'Трамваи';
const OTHER_GROUP = 'Другие вопросы';

export function getQuestionGroups(
  questions: readonly Question[],
  progress: readonly QuestionProgress[] = [],
): QuestionGroup[] {
  const counts = new Map<string, number>();
  for (const question of questions) {
    for (const topic of new Set(question.topics)) {
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }

  const tramQuestionsCount = questions.filter((question) =>
    matchesQuestionGroup(question, TRAMS_GROUP),
  ).length;
  if (tramQuestionsCount > 0 && !counts.has(TRAMS_GROUP)) {
    counts.set(TRAMS_GROUP, tramQuestionsCount);
  }

  const otherQuestionsCount = questions.filter(
    (question) => question.topics.length === 0,
  ).length;
  if (otherQuestionsCount > 0) counts.set(OTHER_GROUP, otherQuestionsCount);

  const progressById = new Map(
    progress.map((record) => [record.questionId, record]),
  );
  return [...counts.keys()]
    .map((name) => {
      const groupQuestions = questions.filter((question) =>
        matchesQuestionGroup(question, name),
      );
      const records = groupQuestions.flatMap(
        (question) => progressById.get(question.id) ?? [],
      );
      return {
        name,
        questionsCount: groupQuestions.length,
        answeredQuestions: records.filter((record) => record.totalAnswers > 0)
          .length,
        wrongAnswers: records.reduce(
          (total, record) => total + record.wrongAnswers,
          0,
        ),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'));
}

export function matchesQuestionGroup(
  question: Question,
  groupName: string,
): boolean {
  if (groupName === OTHER_GROUP) return question.topics.length === 0;
  if (groupName === TRAMS_GROUP) {
    const searchableText = [
      question.text,
      question.explanation,
      ...question.answers.map((answer) => answer.text),
    ].join(' ');
    return /трамва/iu.test(searchableText);
  }
  return question.topics.includes(groupName);
}
