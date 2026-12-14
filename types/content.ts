export type Question = {
  id: string;
  prompt: string;
  /** Accepted answers and aliases (matched after normalization). */
  answers: string[];
  module?: string;
};

export type QuestionPack = {
  id: string;
  title: string;
  questions: Question[];
};
