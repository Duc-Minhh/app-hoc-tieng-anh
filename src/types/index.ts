export type LearningStatus = 'NOT_LEARNED' | 'LEARNING' | 'MASTERED';

export type PartOfSpeech =
  | 'Danh từ'
  | 'Động từ'
  | 'Tính từ'
  | 'Trạng từ'
  | 'Đại từ'
  | 'Giới từ'
  | 'Liên từ'
  | 'Thán từ'
  | 'Cụm động từ'
  | 'Cụm từ / Thành ngữ'
  | 'Khác';

export interface UserSetting {
  id: string;
  name: string;
  targetWordsPerDay: number;
  targetReviewPerDay: number;
  theme: string;
  streakCount: number;
  lastActiveDate: string | null;
  geminiApiKey?: string | null;
}

export interface Topic {
  id: string;
  name: string;
  icon: string;
  description?: string | null;
  color: string;
  vocabularies?: { id: string; english: string; vietnamese: string }[];
  _count?: {
    vocabularies: number;
    grammars: number;
  };
}

export interface Textbook {
  id: string;
  title: string;
  level: string;
  description?: string | null;
  color: string;
  chapters?: Chapter[];
  lessons?: Lesson[];
  _count?: {
    chapters: number;
    lessons: number;
  };
}

export interface Chapter {
  id: string;
  title: string;
  order: number;
  textbookId: string;
  textbook?: Textbook;
  lessons?: Lesson[];
  _count?: {
    lessons: number;
  };
}

export interface Lesson {
  id: string;
  title: string;
  order: number;
  textbookId?: string | null;
  textbook?: Textbook;
  chapterId?: string | null;
  chapter?: Chapter;
  vocabularies?: { id: string; english: string; vietnamese: string }[];
  _count?: {
    vocabularies: number;
    grammars: number;
  };
}

export interface Vocabulary {
  id: string;
  english: string;
  phonetic?: string | null;
  vietnamese: string;
  partOfSpeech: string;
  exampleEnglish?: string | null;
  exampleVietnamese?: string | null;
  notes?: string | null;
  status: LearningStatus;
  isFavorite: boolean;
  isDifficult: boolean;
  srsStep: number;
  srsEaseFactor: number;
  srsInterval: number;
  nextReviewDate?: string | Date | null;
  lastReviewedAt?: string | Date | null;
  reviewCount: number;
  incorrectCount: number;
  topicId?: string | null;
  topic?: Topic | null;
  lessonId?: string | null;
  lesson?: Lesson | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface Grammar {
  id: string;
  structure: string;
  meaning: string;
  usage: string;
  formation: string;
  exceptions?: string | null;
  exampleEnglish: string;
  exampleVietnamese: string;
  similarGrammar?: string | null;
  notes?: string | null;
  status: LearningStatus;
  isFavorite: boolean;
  topicId?: string | null;
  topic?: Topic | null;
  lessonId?: string | null;
  lesson?: Lesson | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface DashboardStats {
  totalVocab: number;
  totalGrammar: number;
  masteredVocab: number;
  learningVocab: number;
  notLearnedVocab: number;
  masteredGrammar: number;
  learningGrammar: number;
  notLearnedGrammar: number;
  streakCount: number;
  dueReviewsToday: number;
  todayStudiedWords: number;
  todayStudiedGrammar: number;
  targetWordsPerDay: number;
  targetReviewPerDay: number;
  chartData: {
    date: string;
    wordsLearned: number;
    grammarLearned: number;
    reviewsCompleted: number;
  }[];
  recentVocab: Vocabulary[];
  recentGrammar: Grammar[];
}

export interface QuizQuestion {
  id: string;
  type: number; // 1 to 9
  typeName: string;
  question: string;
  instruction: string;
  options?: string[]; // Multiple choice options
  correctAnswer: string;
  userAnswer?: string;
  isCorrect?: boolean;
  explanation: string;
  relatedVocabOrGrammar?: string;
  grammarStructure?: string;
  grammarMeaning?: string;
  aiFeedback?: string;
  correctedAnswer?: string;
}

export interface QuizResult {
  id: string;
  quizType: string;
  title: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  details: QuizQuestion[];
  completedAt: string;
}
