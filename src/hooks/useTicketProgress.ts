import { useCallback, useEffect, useState } from 'react';
import { getProgressForQuestions } from '../features/progress/progressService';
import type { QuestionProgress } from '../types/database';
import type { Question } from '../types/question';

export type TicketProgressSummary = {
  ticketNumber: number;
  answered: number;
  correct: number;
  mistakes: number;
  percentage: number;
  status: 'not-started' | 'in-progress' | 'completed';
};

export function useTicketProgress(questions: Question[]) {
  const [summaries, setSummaries] = useState<TicketProgressSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const records = await getProgressForQuestions(
      questions.map((question) => question.id),
    );
    const byId = new Map(records.map((record) => [record.questionId, record]));
    setSummaries(
      Array.from({ length: 40 }, (_, index) =>
        summarizeTicket(index + 1, questions, byId),
      ),
    );
    setLoading(false);
  }, [questions]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { summaries, loading, refresh };
}

export function summarizeTicket(
  ticketNumber: number,
  questions: Question[],
  progress: Map<string, QuestionProgress>,
): TicketProgressSummary {
  const ticketQuestions = questions.filter(
    (question) => question.ticketNumber === ticketNumber,
  );
  const records = ticketQuestions
    .map((question) => progress.get(question.id))
    .filter((record): record is QuestionProgress => record !== undefined);
  const answered = records.filter((record) => record.totalAnswers > 0).length;
  const needsReview = (record: QuestionProgress) =>
    record.totalAnswers > 0 &&
    record.wrongAnswers > 0 &&
    record.correctStreak < 3;
  return {
    ticketNumber,
    answered,
    correct: records.filter(
      (record) =>
        record.totalAnswers > 0 &&
        record.lastAnswerCorrect &&
        !needsReview(record),
    ).length,
    mistakes: records.filter(needsReview).length,
    percentage: Math.round((answered / 20) * 100),
    status:
      answered === 0
        ? 'not-started'
        : answered === 20
          ? 'completed'
          : 'in-progress',
  };
}
