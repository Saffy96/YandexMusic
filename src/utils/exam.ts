import type { ExamAnswer, ExamFailureReason } from '../types/database';
import type { Question } from '../types/question';

export const EXAM_QUESTION_COUNT = 20;
export const EXAM_DURATION_SECONDS = 20 * 60;
export const ADDITIONAL_QUESTIONS_PER_BLOCK = 5;
export const ADDITIONAL_SECONDS_PER_BLOCK = 5 * 60;

type ExamBlockNumber = 1 | 2 | 3 | 4;

type SelectedExamBlock = {
  blockNumber: ExamBlockNumber;
  sourceTicketNumber: number;
  questions: Question[];
};

const EXAM_BLOCK_NUMBERS: readonly ExamBlockNumber[] = [1, 2, 3, 4];
const TICKET_NUMBERS = Array.from({ length: 40 }, (_, index) => index + 1);
const EXPECTED_QUESTION_NUMBERS: Record<ExamBlockNumber, readonly number[]> = {
  1: [1, 2, 3, 4, 5],
  2: [6, 7, 8, 9, 10],
  3: [11, 12, 13, 14, 15],
  4: [16, 17, 18, 19, 20],
};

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
  const blocks = buildCompleteBlocks(questions, true);
  const selectedBlocks: SelectedExamBlock[] = EXAM_BLOCK_NUMBERS.map(
    (blockNumber) => {
      const sourceTicketNumber =
        TICKET_NUMBERS[randomIndex(TICKET_NUMBERS.length, random)]!;
      return {
        blockNumber,
        sourceTicketNumber,
        questions: blocks.get(blockKey(sourceTicketNumber, blockNumber))!,
      };
    },
  );

  return selectedBlocks.flatMap((block) => block.questions);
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
  const usedAdditionalTickets = new Set<number>();
  const blocks = buildCompleteBlocks(questions, false);
  const mainQuestions = questions.filter((question) =>
    excluded.has(question.id),
  );
  const requestedBlockNumbers: ExamBlockNumber[] = [];

  for (const wrongQuestion of wrongQuestions) {
    const topicIds = wrongQuestion.topicIds ?? [];
    for (const topicId of topicIds) requestedTopics.add(topicId);
    const blockNumber = asExamBlockNumber(wrongQuestion.blockNumber);
    if (!requestedBlockNumbers.includes(blockNumber)) {
      requestedBlockNumbers.push(blockNumber);
    }
  }

  for (const blockNumber of requestedBlockNumbers) {
    const mainBlock = validateMainBlock(mainQuestions, blockNumber);
    const sourceTicketNumber = mainBlock[0]!.ticketNumber;
    const candidates = TICKET_NUMBERS.flatMap((ticketNumber) => {
      if (ticketNumber === sourceTicketNumber) return [];
      const block = blocks.get(blockKey(ticketNumber, blockNumber));
      if (!block || block.some((question) => excluded.has(question.id))) {
        return [];
      }
      return [{ ticketNumber, questions: block }];
    });
    if (candidates.length === 0) {
      throw new Error(
        `Нет полного альтернативного блока ${blockNumber} из другого билета`,
      );
    }
    const candidatesWithUnusedTickets = candidates.filter(
      (candidate) => !usedAdditionalTickets.has(candidate.ticketNumber),
    );
    const preferredCandidates =
      candidatesWithUnusedTickets.length > 0
        ? candidatesWithUnusedTickets
        : candidates;
    const chosen =
      preferredCandidates[randomIndex(preferredCandidates.length, random)]!;
    const blockQuestions = chosen.questions;
    for (const question of blockQuestions) excluded.add(question.id);
    usedAdditionalTickets.add(chosen.ticketNumber);
    selected.push(...blockQuestions);
  }

  return {
    questions: selected,
    selectionMode: 'block-fallback',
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

function buildCompleteBlocks(
  questions: readonly Question[],
  requireCompleteDatabase: boolean,
): Map<string, Question[]> {
  const grouped = new Map<string, Question[]>();
  for (const question of questions) {
    if (!EXAM_BLOCK_NUMBERS.includes(question.blockNumber as ExamBlockNumber)) {
      continue;
    }
    const key = blockKey(
      question.ticketNumber,
      question.blockNumber as ExamBlockNumber,
    );
    const group = grouped.get(key) ?? [];
    group.push(question);
    grouped.set(key, group);
  }

  const complete = new Map<string, Question[]>();
  const ticketNumbers = requireCompleteDatabase
    ? TICKET_NUMBERS
    : [...new Set(questions.map((question) => question.ticketNumber))];
  for (const ticketNumber of ticketNumbers) {
    for (const blockNumber of EXAM_BLOCK_NUMBERS) {
      const key = blockKey(ticketNumber, blockNumber);
      const ordered = [...(grouped.get(key) ?? [])].sort(
        (left, right) => left.questionNumber - right.questionNumber,
      );
      const expected = EXPECTED_QUESTION_NUMBERS[blockNumber];
      const isComplete =
        ordered.length === ADDITIONAL_QUESTIONS_PER_BLOCK &&
        ordered.every(
          (question, index) => question.questionNumber === expected[index],
        );
      if (isComplete) {
        complete.set(key, ordered);
      } else if (requireCompleteDatabase) {
        throw new Error(
          `Повреждена база вопросов: билет ${ticketNumber}, блок ${blockNumber} должен содержать вопросы ${expected.join(', ')}`,
        );
      }
    }
  }
  return complete;
}

function validateMainBlock(
  mainQuestions: readonly Question[],
  blockNumber: ExamBlockNumber,
): Question[] {
  const block = mainQuestions
    .filter((question) => question.blockNumber === blockNumber)
    .sort((left, right) => left.questionNumber - right.questionNumber);
  const ticketNumbers = new Set(block.map((question) => question.ticketNumber));
  const expected = EXPECTED_QUESTION_NUMBERS[blockNumber];
  if (
    block.length !== ADDITIONAL_QUESTIONS_PER_BLOCK ||
    ticketNumbers.size !== 1 ||
    !block.every(
      (question, index) => question.questionNumber === expected[index],
    )
  ) {
    throw new Error(
      `Повреждена основная часть экзамена: блок ${blockNumber} не является цельной пятёркой`,
    );
  }
  return block;
}

function asExamBlockNumber(blockNumber: number): ExamBlockNumber {
  if (!EXAM_BLOCK_NUMBERS.includes(blockNumber as ExamBlockNumber)) {
    throw new Error(
      `Некорректный номер экзаменационного блока: ${blockNumber}`,
    );
  }
  return blockNumber as ExamBlockNumber;
}

function blockKey(ticketNumber: number, blockNumber: ExamBlockNumber): string {
  return `${ticketNumber}:${blockNumber}`;
}

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.floor(random() * length));
}
