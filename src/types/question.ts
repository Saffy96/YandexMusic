export type Answer = {
  id: number;
  text: string;
  isCorrect: boolean;
  explanation?: string;
};

export type QuestionImage = {
  localPath: string | null;
  sourceUrl?: string;
  sha256?: string | null;
};

export type Question = {
  id: string;
  category: 'ABM';
  ticketNumber: number;
  questionNumber: number;
  blockNumber: number;
  examBlockId?: number;
  topicIds?: string[];
  text: string;
  answers: Answer[];
  correctAnswerId: number;
  explanation: string;
  topics: string[];
  image: QuestionImage | null;
  source?: string;
};

export type QuestionDatabaseMeta = {
  title: string;
  category: 'ABM';
  version: string;
  generatedAt?: string;
  checkedAt?: string;
  ticketsCount: number;
  questionsPerTicket: number;
  questionsCount: number;
  source?: string;
  notice?: string;
};

export type QuestionDatabase = {
  meta: QuestionDatabaseMeta;
  questions: Question[];
};
