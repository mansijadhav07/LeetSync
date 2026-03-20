import type {
  RecentSubmission,
  StatsSnapshot,
  SubmissionPayload,
  TopicEntry,
  TopicProblem,
} from '../shared/types';
import { STORAGE_KEYS } from '../shared/storage';
import { defaultStatsSnapshot } from '../shared/defaults';

const STATS_KEY = STORAGE_KEYS.statsSnapshot;

export class StatsManager {
  async getStatsSnapshot(): Promise<StatsSnapshot> {
    const stored = await this.readSnapshot();
    return structuredClone(stored);
  }

  async computeNextSnapshot(payload: SubmissionPayload): Promise<StatsSnapshot> {
    const snapshot = await this.getStatsSnapshot();
    this.applySubmission(snapshot, payload);
    return snapshot;
  }

  async saveSnapshot(snapshot: StatsSnapshot) {
    await chrome.storage.local.set({ [STATS_KEY]: snapshot });
  }

  private async readSnapshot(): Promise<StatsSnapshot> {
    const data = await chrome.storage.local.get([STATS_KEY]);
    return (data[STATS_KEY] as StatsSnapshot) ?? structuredClone(defaultStatsSnapshot);
  }

  private applySubmission(snapshot: StatsSnapshot, payload: SubmissionPayload) {
    snapshot.totalSolved += 1;
    snapshot[payload.difficulty.toLowerCase() as 'easy' | 'medium' | 'hard'] += 1;

    this.updateDaily(snapshot, payload.timestamp);
    this.updateStreak(snapshot, payload.timestamp);
    this.upsertTopicEntry(snapshot, payload);
    this.upsertRecentSubmissions(snapshot, payload);

    snapshot.lastSubmissionDate = payload.timestamp;
  }

  private updateDaily(snapshot: StatsSnapshot, timestamp: string) {
    const dateKey = timestamp.slice(0, 10);
    snapshot.dailySubmissions[dateKey] = (snapshot.dailySubmissions[dateKey] ?? 0) + 1;
  }

  private updateStreak(snapshot: StatsSnapshot, timestamp: string) {
    const today = new Date(timestamp).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const lastDate = snapshot.lastSubmissionDate?.slice(0, 10);

    if (!lastDate) {
      snapshot.streak = 1;
      return;
    }

    if (lastDate === today) {
      snapshot.streak = Math.max(snapshot.streak, 1);
      return;
    }

    if (lastDate === yesterday) {
      snapshot.streak += 1;
    } else {
      snapshot.streak = 1;
    }
  }

  private upsertTopicEntry(snapshot: StatsSnapshot, payload: SubmissionPayload) {
    const existing = snapshot.topicsIndex.find((entry) => entry.folder === payload.primaryTopic);
    const problem: TopicProblem = {
      title: payload.title,
      slug: payload.slug,
      difficulty: payload.difficulty,
      language: payload.language,
      lastUpdated: payload.timestamp,
      topicLabel: payload.primaryTopicLabel,
      problemUrl: payload.problemUrl,
    };

    if (!existing) {
      const newEntry: TopicEntry = {
        topic: payload.primaryTopicLabel,
        folder: payload.primaryTopic,
        problems: [problem],
      };
      snapshot.topicsIndex.push(newEntry);
    } else {
      const idx = existing.problems.findIndex((p) => p.slug === payload.slug);
      if (idx >= 0) {
        existing.problems[idx] = problem;
      } else {
        existing.problems.push(problem);
      }
    }
  }

  private upsertRecentSubmissions(snapshot: StatsSnapshot, payload: SubmissionPayload) {
    const recent: RecentSubmission = {
      title: payload.title,
      slug: payload.slug,
      difficulty: payload.difficulty,
      topicLabel: payload.primaryTopicLabel,
      problemUrl: payload.problemUrl,
      solvedAt: payload.timestamp,
    };

    const deduped = snapshot.recentSubmissions.filter((entry) => entry.slug !== payload.slug);
    snapshot.recentSubmissions = [recent, ...deduped].slice(0, 5);
  }
}
