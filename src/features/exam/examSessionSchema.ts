import { z } from 'zod';
import type { ActiveExamSession } from '../../types/database';

const answerRecordSchema = z.record(
  z.string().regex(/^abm-\d{2}-\d{2}$/),
  z.number().int().positive().max(10),
);

export const activeExamSessionSchema = z
  .object({
    sessionId: z.string().min(1),
    mode: z.literal('exam'),
    stage: z.enum(['main', 'additional']),
    status: z.enum(['in-progress', 'additional-required']),
    startedAt: z.string().datetime(),
    stageStartedAt: z.string().datetime(),
    mainFinishedAt: z.string().datetime().optional(),
    expiresAt: z.string().datetime(),
    mainQuestionIds: z.array(z.string()).length(20),
    additionalQuestionIds: z
      .array(z.string())
      .refine((ids) => [0, 5, 10].includes(ids.length)),
    mainAnswers: answerRecordSchema,
    additionalAnswers: answerRecordSchema,
    currentPosition: z.number().int().nonnegative(),
    remainingSeconds: z.number().int().nonnegative(),
    additionalSelectionMode: z.enum(['topic', 'block-fallback']).optional(),
    requestedTopics: z.array(z.string()).optional(),
    updatedAt: z.string().datetime(),
  })
  .superRefine((session, context) => {
    const allIds = [
      ...session.mainQuestionIds,
      ...session.additionalQuestionIds,
    ];
    if (new Set(allIds).size !== allIds.length) {
      context.addIssue({
        code: 'custom',
        message: 'В экзамене есть повторяющиеся вопросы',
      });
    }
    const mainIds = new Set(session.mainQuestionIds);
    const additionalIds = new Set(session.additionalQuestionIds);
    if (Object.keys(session.mainAnswers).some((id) => !mainIds.has(id))) {
      context.addIssue({
        code: 'custom',
        message: 'Ответ основной части не относится к выбранным вопросам',
      });
    }
    if (
      Object.keys(session.additionalAnswers).some(
        (id) => !additionalIds.has(id),
      )
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Ответ дополнительной части не относится к выбранным вопросам',
      });
    }
    const currentLength =
      session.stage === 'main' ? 20 : session.additionalQuestionIds.length;
    if (session.currentPosition >= currentLength) {
      context.addIssue({
        code: 'custom',
        message: 'Позиция экзамена выходит за пределы списка вопросов',
      });
    }
    if (session.stage === 'main') {
      if (
        session.status !== 'in-progress' ||
        session.additionalQuestionIds.length !== 0
      ) {
        context.addIssue({
          code: 'custom',
          message: 'Основная часть имеет несовместимое состояние',
        });
      }
    } else if (
      session.status !== 'additional-required' ||
      !session.mainFinishedAt ||
      session.additionalQuestionIds.length === 0
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Дополнительная часть имеет несовместимое состояние',
      });
    }
  });

export function parseExamSession(value: unknown): ActiveExamSession | null {
  const result = activeExamSessionSchema.safeParse(value);
  if (result.success) return result.data;
  console.warn('Повреждённое состояние экзамена', result.error.issues);
  return null;
}
