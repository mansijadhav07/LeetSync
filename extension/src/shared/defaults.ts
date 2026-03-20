import type { GitHubRepoConfig, StatsSnapshot, SyncState } from './types';

export const defaultStatsSnapshot: StatsSnapshot = {
  totalSolved: 0,
  easy: 0,
  medium: 0,
  hard: 0,
  streak: 0,
  lastSubmissionDate: undefined,
  dailySubmissions: {},
  topicsIndex: [],
  recentSubmissions: [],
};

export const defaultSyncState: SyncState = {
  jobs: [],
  lastSuccessful: undefined,
};

export const defaultRepoConfig: GitHubRepoConfig = {
  repoOwner: '',
  repoName: '',
  defaultBranch: 'main',
  aiExplainerEnabled: true,
  aiProvider: 'openai',
  topicOverrides: {
    Array: 'arrays',
    Graph: 'graphs',
    'Dynamic Programming': 'dynamic-programming',
  },
};
