import type {
  AiExplanation,
  GitHubRepoConfig,
  StatsSnapshot,
  SubmissionPayload,
  SyncJob,
  SyncState,
} from '../shared/types';
import { buildProblemReadme } from './readme-builder';
import { StatsManager } from './stats-manager';
import { inferPrimaryTopic } from '../shared/topic-map';
import { buildRootReadme, buildStatsJson, buildTopicsMarkdown } from './repo-generators';

const API_BASE = 'http://localhost:8787';
const SYNC_STATE_KEY = 'syncState';
const REPO_CONFIG_KEY = 'repoConfig';
const MAX_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 60_000;
const REPO_ROOT = 'leetcode-dsa-journey';

const statsManager = new StatsManager();

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('syncQueueFlush', { periodInMinutes: 5 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'syncQueueFlush') {
    processQueue();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'submission:accepted') {
    enqueueSubmission(message.payload as SubmissionPayload);
  }
  if (message?.type === 'sync:retry') {
    processQueue()
      .then(() => sendResponse?.({ status: 'ok' }))
      .catch((error: Error) => sendResponse?.({ status: 'error', message: error.message }));
    return true;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[SYNC_STATE_KEY]) {
    void processQueue();
  }
});

const getSyncState = async (): Promise<SyncState> => {
  const data = await chrome.storage.local.get([SYNC_STATE_KEY]);
  return (data[SYNC_STATE_KEY] as SyncState) ?? { jobs: [] };
};

const setSyncState = async (state: SyncState) => {
  await chrome.storage.local.set({ [SYNC_STATE_KEY]: state });
};

const getRepoConfig = async (): Promise<GitHubRepoConfig | null> => {
  const data = await chrome.storage.sync.get([REPO_CONFIG_KEY]);
  return (data[REPO_CONFIG_KEY] as GitHubRepoConfig) ?? null;
};

const enqueueSubmission = async (payload: SubmissionPayload) => {
  const state = await getSyncState();
  const job: SyncJob = {
    id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    payload,
    status: 'pending',
    attempts: 0,
  };
  state.jobs.push(job);
  await setSyncState(state);
  await processQueue();
};

const processQueue = async () => {
  const repoConfig = await getRepoConfig();
  if (!repoConfig) return;

  const state = await getSyncState();
  const nextJob = state.jobs.find((job) => job.status === 'pending' || job.status === 'error');
  if (!nextJob) return;

  if (!navigator.onLine) {
    console.warn('[leetcode-sync] offline, delaying queue processing');
    return;
  }

  nextJob.status = 'syncing';
  nextJob.attempts += 1;
  nextJob.lastAttemptAt = new Date().toISOString();
  await setSyncState(state);

  try {
    const enrichedPayload = applyTopicOverride(nextJob.payload, repoConfig.topicOverrides);
    const explanation = repoConfig.aiExplainerEnabled
      ? await requestAiExplanation(enrichedPayload, repoConfig.aiProvider)
      : null;

    const nextSnapshot = await statsManager.computeNextSnapshot(enrichedPayload);

    await syncToGitHub(enrichedPayload, repoConfig, explanation, nextSnapshot);
    await statsManager.saveSnapshot(nextSnapshot);

    nextJob.status = 'done';
    state.lastSuccessful = new Date().toISOString();
    await setSyncState({ ...state, jobs: state.jobs.filter((job) => job.id !== nextJob.id) });

    chrome.runtime.sendMessage({ type: 'sync:updated' });
  } catch (error) {
    console.error('[leetcode-sync] Sync failed', error);
    nextJob.status = 'error';
    nextJob.errorMessage = (error as Error).message;

    if (nextJob.attempts >= MAX_ATTEMPTS) {
      console.error('[leetcode-sync] Max attempts reached, dropping job');
      nextJob.status = 'done';
    } else {
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, nextJob.attempts - 1);
      setTimeout(() => void processQueue(), delay);
    }

    await setSyncState(state);
  }
};

const applyTopicOverride = (
  payload: SubmissionPayload,
  overrides: GitHubRepoConfig['topicOverrides'],
): SubmissionPayload => {
  const inferred = inferPrimaryTopic(payload.tags, overrides);
  return {
    ...payload,
    primaryTopic: inferred?.folder ?? payload.primaryTopic,
    primaryTopicLabel: inferred?.topicLabel ?? payload.primaryTopicLabel,
  };
};

const requestAiExplanation = async (
  payload: SubmissionPayload,
  provider: GitHubRepoConfig['aiProvider'],
): Promise<AiExplanation | null> => {
  try {
    const res = await fetch(`${API_BASE}/ai/explain`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: payload.title,
        tags: payload.tags,
        code: payload.code,
        difficulty: payload.difficulty,
        provider: provider ?? 'openai',
      }),
    });
    if (!res.ok) throw new Error('Failed to fetch AI explanation');
    return (await res.json()) as AiExplanation;
  } catch (err) {
    console.warn('[leetcode-sync] AI explanation unavailable', err);
    return null;
  }
};

const syncToGitHub = async (
  payload: SubmissionPayload,
  repoConfig: GitHubRepoConfig,
  explanation: AiExplanation | null,
  snapshot: StatsSnapshot,
) => {
  const { repoOwner, repoName, defaultBranch } = repoConfig;
  const folderPath = `${REPO_ROOT}/${payload.primaryTopic}/${payload.slug}`;
  const languageExt = getFileExtension(payload.language);

  const readmeContent = buildProblemReadme({ ...payload, explanation });
  const rootReadme = buildRootReadme(snapshot, payload);
  const statsJson = buildStatsJson(snapshot);
  const topicsMd = buildTopicsMarkdown(snapshot);
  const files = [
    {
      path: `${folderPath}/solution.${languageExt}`,
      content: payload.code,
    },
    {
      path: `${folderPath}/README.md`,
      content: readmeContent,
    },
    {
      path: `${REPO_ROOT}/README.md`,
      content: rootReadme,
    },
    {
      path: `${REPO_ROOT}/stats.json`,
      content: statsJson,
    },
    {
      path: `${REPO_ROOT}/topics.md`,
      content: topicsMd,
    },
  ];

  const commitMessage = `feat: add ${payload.title} (${payload.difficulty}) [${payload.primaryTopic}]`;

  const res = await fetch(`${API_BASE}/github/push`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repoOwner,
      repoName,
      defaultBranch,
      files,
      commitMessage,
    }),
  });

  if (!res.ok) {
    const details = await res.text();
    throw new Error(`GitHub sync failed (${res.status}): ${details}`);
  }
};

const getFileExtension = (language: SubmissionPayload['language']) => {
  switch (language) {
    case 'cpp':
      return 'cpp';
    case 'java':
      return 'java';
    case 'python':
      return 'py';
    case 'javascript':
    default:
      return 'js';
  }
};

chrome.runtime.onMessageExternal.addListener((message) => {
  if (message?.type === 'repoConfig:update') {
    chrome.storage.sync.set({ [REPO_CONFIG_KEY]: message.payload });
  }
});

void processQueue();
