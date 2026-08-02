import Dexie, { type EntityTable } from 'dexie';
import type { AppState, ExamAttempt, QuestionProgress } from './types';

class PddDatabase extends Dexie {
  questionProgress!: EntityTable<QuestionProgress, 'questionId'>;
  examAttempts!: EntityTable<ExamAttempt, 'id'>;
  appState!: EntityTable<AppState, 'key'>;

  constructor() {
    super('pdd-trainer');
    this.version(1).stores({
      questionProgress:
        'questionId, isFavorite, isLearned, wrongAnswers, nextReviewAt',
      examAttempts: '++id, startedAt, finishedAt, passed',
      appState: 'key',
    });
    this.version(2)
      .stores({
        questionProgress:
          'questionId, isFavorite, isLearned, wrongAnswers, nextReviewAt',
        examAttempts: '++id, startedAt, finishedAt, passed',
        appState: 'key',
      })
      .upgrade(async (transaction) => {
        await transaction
          .table<QuestionProgress>('questionProgress')
          .toCollection()
          .modify((progress) => {
            if (progress.wrongAnswers > 0 && !progress.lastWrongAt) {
              progress.lastWrongAt = progress.lastAnsweredAt;
            }
          });
      });
    this.version(3)
      .stores({
        questionProgress:
          'questionId, isFavorite, isLearned, wrongAnswers, nextReviewAt',
        examAttempts: '++id, startedAt, finishedAt, passed',
        appState: 'key',
      })
      .upgrade(async (transaction) => {
        await transaction
          .table('examAttempts')
          .toCollection()
          .modify((record) => {
            const legacy = record as unknown as {
              answers?: Array<{
                questionId: string;
                selectedAnswerId: number | null;
                correctAnswerId: number;
                isCorrect: boolean;
              }>;
              wrongAnswers?: number;
              correctAnswers?: number;
              mainAnswers?: unknown;
              [key: string]: unknown;
            };
            if (
              !Array.isArray(legacy.answers) ||
              Array.isArray(legacy.mainAnswers)
            )
              return;
            const mainAnswers = legacy.answers.map((answer) => ({
              ...answer,
              blockNumber: blockNumberFromQuestionId(answer.questionId),
            }));
            const wrong = mainAnswers.filter(
              (answer) => !answer.isCorrect,
            ).length;
            legacy.mainAnswers = mainAnswers;
            legacy.additionalAnswers = [];
            legacy.mainWrongAnswers = wrong;
            legacy.additionalWrongAnswers = 0;
            legacy.passed = wrong === 0;
            if (wrong > 0) legacy.failureReason = 'legacy-incomplete';
            delete legacy.answers;
            delete legacy.wrongAnswers;
            delete legacy.correctAnswers;
          });
        await transaction.table('appState').delete('activeExamSession');
      });
  }
}

export const db = new PddDatabase();

function blockNumberFromQuestionId(questionId: string): number {
  const questionNumber = Number(questionId.match(/(\d{2})$/)?.[1]);
  return Number.isInteger(questionNumber) && questionNumber >= 1
    ? Math.min(4, Math.ceil(questionNumber / 5))
    : 1;
}
