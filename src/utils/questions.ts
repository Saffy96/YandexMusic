import { z } from 'zod';
import rawDatabase from '../data/questions-abm-2026.json';
import type { Question, QuestionDatabaseMeta } from '../types/question';

const answerSchema = z.object({
  id: z.number().int().positive(),
  text: z.string().trim().min(1),
  isCorrect: z.boolean(),
});

const questionSchema = z
  .object({
    id: z.string().regex(/^abm-\d{2}-\d{2}$/),
    category: z.literal('ABM'),
    ticketNumber: z.number().int().min(1).max(40),
    questionNumber: z.number().int().min(1).max(20),
    blockNumber: z.number().int().min(1).max(4),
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
      const questions = database.questions.filter(
        (question) => question.ticketNumber === ticket,
      );
      const numbers = new Set(
        questions.map((question) => question.questionNumber),
      );
      if (questions.length !== 20 || numbers.size !== 20) {
        context.addIssue({
          code: 'custom',
          message: `Билет ${ticket} должен содержать вопросы 1–20`,
        });
      }
    }
  });

export type QuestionDatabaseResult =
  | { success: true; questions: Question[]; meta: QuestionDatabaseMeta }
  | { success: false; message: string };

let cachedResult: QuestionDatabaseResult | undefined;

export function loadQuestionDatabase(): QuestionDatabaseResult {
  if (cachedResult) return cachedResult;
  const result = databaseSchema.safeParse(rawDatabase);
  if (result.success) {
    cachedResult = {
      success: true,
      questions: result.data.questions,
      meta: result.data.meta,
    };
    return cachedResult;
  }
  console.error('Ошибка проверки базы вопросов', result.error.issues);
  cachedResult = {
    success: false,
    message: `База вопросов повреждена: ${result.error.issues[0]?.message ?? 'неизвестная ошибка'}`,
  };
  return cachedResult;
}

export function getTicketQuestions(
  questions: Question[],
  ticketNumber: number,
): Question[] {
  return questions
    .filter((question) => question.ticketNumber === ticketNumber)
    .sort((left, right) => left.questionNumber - right.questionNumber);
}
