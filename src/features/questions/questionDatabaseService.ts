import { z } from 'zod';
import type {
  Question,
  QuestionDatabase,
  QuestionDatabaseMeta,
} from '../../types/question';

const DATABASE_URL = '/data/questions-abm-2026.json';

const answerSchema = z.object({
  id: z.number().int().positive(),
  text: z.string().trim().min(1),
  isCorrect: z.boolean(),
  explanation: z.string().trim().min(1).optional(),
});

const questionSchema = z
  .object({
    id: z.string().regex(/^abm-\d{2}-\d{2}$/),
    category: z.literal('ABM'),
    ticketNumber: z.number().int().min(1).max(40),
    questionNumber: z.number().int().min(1).max(20),
    blockNumber: z.number().int().min(1).max(4),
    examBlockId: z.number().int().positive().optional(),
    topicIds: z.array(z.string().trim().min(1)).optional(),
    text: z.string().trim().min(1),
    answers: z.array(answerSchema).min(2),
    correctAnswerId: z.number().int().positive(),
    explanation: z.string().trim().min(1),
    topics: z.array(z.string().trim().min(1)),
    image: z
      .object({
        localPath: z.string().nullable(),
        sourceUrl: z.string().url().optional(),
        sha256: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .nullable()
          .optional(),
      })
      .nullable(),
    source: z.string().url().optional(),
  })
  .superRefine((question, context) => {
    const correct = question.answers.filter((answer) => answer.isCorrect);
    if (correct.length !== 1) {
      context.addIssue({
        code: 'custom',
        message: 'Должен быть ровно один правильный ответ',
      });
    }
    if (correct[0]?.id !== question.correctAnswerId) {
      context.addIssue({
        code: 'custom',
        message: 'correctAnswerId не совпадает с правильным ответом',
      });
    }
  });

const metaSchema = z.object({
  title: z.string().min(1),
  category: z.literal('ABM'),
  version: z.string().min(1),
  generatedAt: z.string().optional(),
  checkedAt: z.string().optional(),
  ticketsCount: z.literal(40),
  questionsPerTicket: z.literal(20),
  questionsCount: z.literal(800),
  source: z.string().url().optional(),
  notice: z.string().optional(),
});

const databaseSchema = z
  .object({ meta: metaSchema, questions: z.array(questionSchema).length(800) })
  .superRefine((database, context) => {
    if (
      new Set(database.questions.map((question) => question.id)).size !== 800
    ) {
      context.addIssue({
        code: 'custom',
        message: 'ID вопросов должны быть уникальны',
      });
    }
    for (let ticket = 1; ticket <= 40; ticket += 1) {
      const ticketQuestions = database.questions.filter(
        (question) => question.ticketNumber === ticket,
      );
      if (
        ticketQuestions.length !== 20 ||
        new Set(ticketQuestions.map((question) => question.questionNumber))
          .size !== 20
      ) {
        context.addIssue({
          code: 'custom',
          message: `Билет ${ticket} должен содержать вопросы 1–20`,
        });
      }
    }
  });

export type QuestionDatabaseState =
  | { status: 'loading' }
  | {
      status: 'ready';
      questions: Question[];
      meta: QuestionDatabaseMeta;
    }
  | { status: 'error'; message: string; details?: string[] };

let cachedDatabase:
  Extract<QuestionDatabaseState, { status: 'ready' }> | undefined;
let loadingPromise:
  Promise<Extract<QuestionDatabaseState, { status: 'ready' }>> | undefined;

export function validateQuestionDatabase(value: unknown): QuestionDatabase {
  return databaseSchema.parse(value);
}

export async function loadQuestionDatabase(
  force = false,
): Promise<Extract<QuestionDatabaseState, { status: 'ready' }>> {
  if (!force && cachedDatabase) return cachedDatabase;
  if (!force && loadingPromise) return loadingPromise;
  loadingPromise = fetch(DATABASE_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Сервер вернул HTTP ${response.status}`);
      }
      const parsed = validateQuestionDatabase(await response.json());
      cachedDatabase = { status: 'ready', ...parsed };
      return cachedDatabase;
    })
    .finally(() => {
      loadingPromise = undefined;
    });
  return loadingPromise;
}

export function databaseErrorState(error: unknown): QuestionDatabaseState {
  if (error instanceof z.ZodError) {
    return {
      status: 'error',
      message: 'База вопросов повреждена',
      details: error.issues.slice(0, 10).map((issue) => issue.message),
    };
  }
  return {
    status: 'error',
    message: 'Не удалось загрузить базу вопросов',
    details: [error instanceof Error ? error.message : 'Неизвестная ошибка'],
  };
}
