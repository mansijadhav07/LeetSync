export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type SupportedLanguage = 'cpp' | 'java' | 'python' | 'javascript';

export interface TopicProblem {
  title: string;
  slug: string;
  difficulty: Difficulty;
  language: SupportedLanguage;
  lastUpdated: string;
}

export interface TopicEntry {
  topic: string;
  folder: string;
  problems: TopicProblem[];
}

export interface StatsSnapshot {
  totalSolved: number;
  easy: number;
  medium: number;
  hard: number;
  streak: number;
  lastSubmissionDate?: string;
  dailySubmissions: Record<string, number>;
  topicsIndex: TopicEntry[];
}
