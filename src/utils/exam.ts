import type { ExamAnswer } from '../types/database';
import type { Question } from '../types/question';

export const EXAM_QUESTION_COUNT = 20;
export const EXAM_DURATION_SECONDS = 20 * 60;
export const EXAM_MAX_WRONG_ANSWERS = 2;

export type ExamCalculation = {
  answers: ExamAnswer[];
  correctAnswers: number;
  wrongAnswers: number;
  passed: boolean;
};

export function selectExamQuestions(
  questions: Question[],
  count = EXAM_QUESTION_COUNT,
  random: () => number = Math.random,
): Question[] {
  const byTicket = new Map<number, Question[]>();
  for (const question of questions) {
    const group = byTicket.get(question.ticketNumber) ?? [];
    group.push(question);
    byTicket.set(question.ticketNumber, group);
  }
  if (byTicket.size < count) {
    throw new Error(`Для экзамена требуется не менее ${count} разных билетов`);
  }
  return shuffle([...byTicket.entries()], random)
    .slice(0, count)
    .map(([, ticketQuestions]) => {
      const question =
        ticketQuestions[Math.floor(random() * ticketQuestions.length)];
      if (!question) throw new Error('Не удалось выбрать вопрос для экзамена');
      return question;
    });
}

export function calculateExamResult(
  questions: Question[],
  selectedAnswers: Record<string, number>,
): ExamCalculation {
  const answers = questions.map((question) => {
    const selectedAnswerId = selectedAnswers[question.id] ?? null;
    return {
      questionId: question.id,
      selectedAnswerId,
      correctAnswerId: question.correctAnswerId,
      isCorrect: selectedAnswerId === question.correctAnswerId,
    };
  });
  const correctAnswers = answers.filter((answer) => answer.isCorrect).length;
  const wrongAnswers = answers.length - correctAnswers;
  return {
    answers,
    correctAnswers,
    wrongAnswers,
    passed: wrongAnswers <= EXAM_MAX_WRONG_ANSWERS,
  };
}

export type AdditionalQuestionsPlan = {
  enabled: false;
  questionsPerMistake: 5;
  totalQuestions: number;
};

export function buildAdditionalQuestionsPlan(
  wrongAnswers: number,
): AdditionalQuestionsPlan {
  return {
    enabled: false,
    questionsPerMistake: 5,
    totalQuestions: Math.max(0, wrongAnswers) * 5,
  };
}

export function formatExamDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [
      result[swapIndex] as T,
      result[index] as T,
    ];
  }
  return result;
}
