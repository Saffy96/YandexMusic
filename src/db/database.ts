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
  }
}

export const db = new PddDatabase();
