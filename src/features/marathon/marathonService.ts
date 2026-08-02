import { z } from 'zod';
import { db } from '../../db/database';
import type { ActiveMarathonSession } from '../../types/database';
import type { Question } from '../../types/question';

const MARATHON_KEY = 'activeMarathonSession';

const marathonSchema = z
  .object({
    mode: z.literal('marathon'),
    questionIds: z.array(z.string()).min(1),
    currentPosition: z.number().int().nonnegative(),
    answers: z.record(z.string(), z.number().int().positive().max(10)),
    startedAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .superRefine((session, context) => {
    const ids = new Set(session.questionIds);
    if (ids.size !== session.questionIds.length) {
      context.addIssue({
        code: 'custom',
        message: 'В марафоне есть дубликаты вопросов',
      });
    }
    if (session.currentPosition > session.questionIds.length) {
      context.addIssue({
        code: 'custom',
        message: 'Позиция марафона выходит за пределы списка',
      });
    }
    if (Object.keys(session.answers).some((id) => !ids.has(id))) {
      context.addIssue({
        code: 'custom',
        message: 'В марафоне найден ответ на неизвестный вопрос',
      });
    }
  });

export function createMarathonSession(
  questions: Question[],
  now = new Date(),
  random: () => number = Math.random,
): ActiveMarathonSession {
  if (questions.length === 0) throw new Error('База марафона пуста');
  return {
    mode: 'marathon',
    questionIds: shuffle(
      questions.map((question) => question.id),
      random,
    ),
    currentPosition: 0,
    answers: {},
    startedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

export async function saveMarathonSession(
  session: ActiveMarathonSession,
): Promise<void> {
  await db.appState.put({
    key: MARATHON_KEY,
    value: marathonSchema.parse(session),
  });
}

export async function loadMarathonSession(
  questions: Question[],
): Promise<ActiveMarathonSession | null> {
  const state = await db.appState.get(MARATHON_KEY);
  if (!state) return null;
  const parsed = marathonSchema.safeParse(state.value);
  const knownIds = new Set(questions.map((question) => question.id));
  if (
    !parsed.success ||
    parsed.data.questionIds.length !== questions.length ||
    parsed.data.questionIds.some((id) => !knownIds.has(id))
  ) {
    console.warn(
      'Повреждённое или устаревшее состояние марафона',
      parsed.success ? 'Состав базы изменился' : parsed.error.issues,
    );
    await resetMarathonSession();
    return null;
  }
  return parsed.data;
}

export async function resetMarathonSession(): Promise<void> {
  await db.appState.delete(MARATHON_KEY);
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}
