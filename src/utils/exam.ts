import type { ExamAnswer, ExamFailureReason } from '../types/database';
import type { Question } from '../types/question';

export const EXAM_QUESTION_COUNT = 20;
export const EXAM_DURATION_SECONDS = 20 * 60;
export const ADDITIONAL_QUESTIONS_PER_BLOCK = 5;
export const ADDITIONAL_SECONDS_PER_BLOCK = 5 * 60;

export type MainExamResult =
  | { status: 'passed'; wrongAnswers: [] }
  | {
      status: 'additional-required';
      wrongAnswers: ExamAnswer[];
      requiredBlocks: number[];
      additionalQuestionsCount: 5 | 10;
      additionalDurationSeconds: 300 | 600;
    }
  | {
      status: 'failed';
      reason: Extract<
        ExamFailureReason,
        'three-or-more-errors' | 'two-errors-in-one-block'
      >;
      wrongAnswers: ExamAnswer[];
    };

export type AdditionalExamResult =
  | { status: 'passed'; wrongAnswers: [] }
  | {
      status: 'failed';
      reason: 'additional-error';
      wrongAnswers: ExamAnswer[];
    };

export function selectExamQuestions(
  questions: Question[],
  random: () => number = Math.random,
): Question[] {
  const selected: Question[] = [];
  for (const blockNumber of [1, 2, 3, 4]) {
    const candidates = questions.filter(
      (question) => question.blockNumber === blockNumber,
    );
    if (candidates.length < 5) {
      throw new Error(
        `Для тематического блока ${blockNumber} требуется не менее 5 вопросов`,
      );
    }
    selected.push(...shuffle(candidates, random).slice(0, 5));
  }
  return selected;
}

export function buildExamAnswers(
  questions: Question[],
  selectedAnswers: Record<string, number>,
): ExamAnswer[] {
  return questions.map((question) => {
    const selectedAnswerId = selectedAnswers[question.id] ?? null;
    return {
      questionId: question.id,
      selectedAnswerId,
      correctAnswerId: question.correctAnswerId,
      isCorrect: selectedAnswerId === question.correctAnswerId,
      blockNumber: question.blockNumber,
    };
  });
}

export function analyzeMainExamResult(answers: ExamAnswer[]): MainExamResult {
  const wrongAnswers = answers.filter((answer) => !answer.isCorrect);
  if (wrongAnswers.length === 0) {
    return { status: 'passed', wrongAnswers: [] };
  }
  if (wrongAnswers.length >= 3) {
    return {
      status: 'failed',
      reason: 'three-or-more-errors',
      wrongAnswers,
    };
  }
  const requiredBlocks = [
    ...new Set(wrongAnswers.map((answer) => answer.blockNumber)),
  ];
  if (wrongAnswers.length === 2 && requiredBlocks.length === 1) {
    return {
      status: 'failed',
      reason: 'two-errors-in-one-block',
      wrongAnswers,
    };
  }
  const twoBlocks = requiredBlocks.length === 2;
  return {
    status: 'additional-required',
    wrongAnswers,
    requiredBlocks,
    additionalQuestionsCount: twoBlocks ? 10 : 5,
    additionalDurationSeconds: twoBlocks ? 600 : 300,
  };
}

export type AdditionalQuestionSelection = {
  questions: Question[];
  selectionMode: 'topic' | 'block-fallback';
  requestedTopics: string[];
};

export function selectAdditionalQuestions(
  questions: Question[],
  mainQuestionIds: readonly string[],
  wrongQuestions: readonly Question[],
  random: () => number = Math.random,
): AdditionalQuestionSelection {
  const excluded = new Set(mainQuestionIds);
  const selected: Question[] = [];
  const requestedTopics = new Set<string>();
  let selectionMode: 'topic' | 'block-fallback' = 'topic';
  for (const wrongQuestion of wrongQuestions) {
    const topicIds = wrongQuestion.topicIds ?? [];
    for (const topicId of topicIds) requestedTopics.add(topicId);
    let candidates = questions.filter(
      (question) =>
        !excluded.has(question.id) &&
        topicIds.length > 0 &&
        question.topicIds?.some((topicId) => topicIds.includes(topicId)),
    );
    if (candidates.length < ADDITIONAL_QUESTIONS_PER_BLOCK) {
      selectionMode = 'block-fallback';
      candidates = questions.filter(
        (question) =>
          question.blockNumber === wrongQuestion.blockNumber &&
          !excluded.has(question.id),
      );
    }
    if (candidates.length < ADDITIONAL_QUESTIONS_PER_BLOCK) {
      throw new Error(
        `Недостаточно дополнительных вопросов для тематического блока ${wrongQuestion.blockNumber}: требуется 5, доступно ${candidates.length}`,
      );
    }
    const blockQuestions = shuffle(candidates, random).slice(
      0,
      ADDITIONAL_QUESTIONS_PER_BLOCK,
    );
    for (const question of blockQuestions) excluded.add(question.id);
    selected.push(...blockQuestions);
  }
  return {
    questions: shuffle(selected, random),
    selectionMode,
    requestedTopics: [...requestedTopics],
  };
}

export function calculateAdditionalResult(
  answers: ExamAnswer[],
): AdditionalExamResult {
  const wrongAnswers = answers.filter((answer) => !answer.isCorrect);
  return wrongAnswers.length === 0
    ? { status: 'passed', wrongAnswers: [] }
    : {
        status: 'failed',
        reason: 'additional-error',
        wrongAnswers,
      };
}

export function shouldFinishExamImmediately(
  stage: 'main' | 'additional',
  isCorrect: boolean,
): boolean {
  return stage === 'additional' && !isCorrect;
}

export function formatExamDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index]!;
    result[index] = result[swapIndex]!;
    result[swapIndex] = current;
  }
  return result;
}
