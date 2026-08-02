import {
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { db } from '../../db/database';
import {
  databaseErrorState,
  loadQuestionDatabase,
  type QuestionDatabaseState,
} from './questionDatabaseService';
import { QuestionDatabaseContext } from './useQuestionDatabase';

export function QuestionDatabaseProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<QuestionDatabaseState>({
    status: 'loading',
  });
  const load = useCallback(async (force = false) => {
    setState({ status: 'loading' });
    try {
      setState(await loadQuestionDatabase(force));
    } catch (error) {
      setState(databaseErrorState(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const knownIds = new Set(state.questions.map((question) => question.id));
    void Promise.all([
      db.questionProgress.toArray(),
      db.examAttempts.toArray(),
    ]).then(([progress, attempts]) => {
      const referencedIds = new Set([
        ...progress.map((item) => item.questionId),
        ...attempts.flatMap((attempt) =>
          [...attempt.mainAnswers, ...attempt.additionalAnswers].map(
            (answer) => answer.questionId,
          ),
        ),
      ]);
      const missing = [...referencedIds].filter((id) => !knownIds.has(id));
      if (missing.length > 0) {
        console.warn(
          'В новой базе отсутствуют вопросы из истории пользователя',
          missing,
        );
      }
    });
  }, [state]);

  if (state.status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas p-4 font-bold text-slate-600">
        Загружаем базу вопросов…
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas p-4">
        <div className="card max-w-lg text-center">
          <h1 className="text-2xl font-black">{state.message}</h1>
          {state.details?.map((detail) => (
            <p key={detail} className="mt-2 text-sm text-red-700">
              {detail}
            </p>
          ))}
          <button
            type="button"
            className="btn-primary mt-5"
            onClick={() => void load(true)}
          >
            Повторить загрузку
          </button>
        </div>
      </div>
    );
  }
  return (
    <QuestionDatabaseContext.Provider value={state}>
      {children}
    </QuestionDatabaseContext.Provider>
  );
}
