import type { Question } from '../types/question';

export function getTicketQuestions(
  questions: Question[],
  ticketNumber: number,
): Question[] {
  return questions
    .filter((question) => question.ticketNumber === ticketNumber)
    .sort((left, right) => left.questionNumber - right.questionNumber);
}
