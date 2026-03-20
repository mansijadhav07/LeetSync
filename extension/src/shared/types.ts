export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type SupportedLanguage = 'cpp' | 'java' | 'python' | 'javascript';

export interface SubmissionPayload {
  problemId: string;
  title: string;
  slug: string;
  difficulty: Difficulty;
  tags: string[];
  primaryTopic: string;
  primaryTopicLabel: string;
  problemUrl: string;
  language: SupportedLanguage;
  code: string;
  runtime: string;
  memory: string;
  timestamp: string;
}

export interface GitHubRepoConfig {
  repoOwner: string;
  repoName: string;
  defaultBranch: string;
  aiExplainerEnabled: boolean;
  aiProvider?: 'openai' | 'gemini';
  topicOverrides: Record<string, string>;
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
  recentSubmissions: RecentSubmission[];
}

export interface SyncJob {
  id: string;
  payload: SubmissionPayload;
  status: 'pending' | 'syncing' | 'done' | 'error';
  attempts: number;
  lastAttemptAt?: string;
  errorMessage?: string;
}

export interface SyncState {
  jobs: SyncJob[];
  lastSuccessful?: string;
}

export interface TopicEntry {
  topic: string;
  folder: string;
  problems: TopicProblem[];
}

export interface TopicProblem {
  title: string;
  slug: string;
  difficulty: Difficulty;
  language: SupportedLanguage;
  lastUpdated: string;
  topicLabel: string;
  problemUrl: string;
}

export interface RecentSubmission {
  title: string;
  slug: string;
  difficulty: Difficulty;
  topicLabel: string;
  problemUrl: string;
  solvedAt: string;
}

export interface AiExplanation {
  approach: string;
  complexity: {
    time: string;
    space: string;
  };
  keyLearning: string;
}

export interface ProblemReadmePayload extends SubmissionPayload {
  explanation: AiExplanation | null;
}
