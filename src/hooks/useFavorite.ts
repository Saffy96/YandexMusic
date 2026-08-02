import { useEffect, useState } from 'react';
import {
  getProgressForQuestions,
  toggleFavorite as toggleQuestionFavorite,
} from '../features/progress/progressService';

export function useFavorite(questionId: string | undefined) {
  const [isFavorite, setIsFavorite] = useState(false);
  useEffect(() => {
    let active = true;
    if (!questionId) {
      setIsFavorite(false);
      return;
    }
    void getProgressForQuestions([questionId]).then((progress) => {
      if (active) setIsFavorite(progress[0]?.isFavorite ?? false);
    });
    return () => {
      active = false;
    };
  }, [questionId]);

  const toggleFavorite = async () => {
    if (!questionId) return;
    setIsFavorite(await toggleQuestionFavorite(questionId));
  };
  return { isFavorite, toggleFavorite };
}
