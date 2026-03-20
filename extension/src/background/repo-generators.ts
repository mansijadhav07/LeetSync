import type { StatsSnapshot, SubmissionPayload } from '../shared/types';

const difficultyBadge: Record<string, string> = {
  Easy: '🟢 Easy',
  Medium: '🟡 Medium',
  Hard: '🔴 Hard',
};

const formatDate = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(iso));
  } catch (error) {
    console.warn('[leetcode-sync] Failed to format date', error);
    return iso;
  }
};

export const buildStatsJson = (snapshot: StatsSnapshot): string => {
  const payload = {
    total: snapshot.totalSolved,
    easy: snapshot.easy,
    medium: snapshot.medium,
    hard: snapshot.hard,
    streak: snapshot.streak,
    lastSolved: snapshot.lastSubmissionDate ?? null,
  };
  return JSON.stringify(payload, null, 2);
};

export const buildRootReadme = (
  snapshot: StatsSnapshot,
  latestProblem?: SubmissionPayload,
): string => {
  const total = snapshot.totalSolved;
  const difficultyLine = `🟢 ${snapshot.easy} Easy | 🟡 ${snapshot.medium} Medium | 🔴 ${snapshot.hard} Hard`;
  const streak = snapshot.streak > 0 ? `${snapshot.streak} day streak` : 'Streak not started yet';
  const lastSolved = formatDate(snapshot.lastSubmissionDate);

  const topicsTable = buildTopicsTable(snapshot);
  const recentList = buildRecentActivity(snapshot);

  const latestTitle = latestProblem?.title ?? 'your latest victory';
  const hero = `> Automated sync of accepted LeetCode solutions. Most recent: **${latestTitle}**.`;

  return `# 🧗‍♂️ LeetCode DSA Journey\n\n${hero}\n\n` +
    `## 📈 Snapshot\n` +
    `- **Total Solved:** ${total}\n` +
    `- **Difficulty Mix:** ${difficultyLine}\n` +
    `- **Current Streak:** ${streak}\n` +
    `- **Last Submission:** ${lastSolved}\n\n` +
    `## 🧠 Topics Covered\n\n${topicsTable}\n\n` +
    `## 🕒 Recent Activity\n\n${recentList}\n` +
    `---\n` +
    `Generated automatically by the Chrome extension. Keep grinding!\n`;
};

const buildTopicsTable = (snapshot: StatsSnapshot): string => {
  if (snapshot.topicsIndex.length === 0) {
    return '_No topics recorded yet._';
  }

  const header = '| Topic | Problems | Latest |\n| --- | --- | --- |';
  const rows = snapshot.topicsIndex
    .sort((a, b) => a.topic.localeCompare(b.topic))
    .map((topic) => {
      const count = topic.problems.length;
      const latest = topic.problems.reduce((latestProblem, current) => {
        if (!latestProblem) return current;
        return new Date(current.lastUpdated) > new Date(latestProblem.lastUpdated)
          ? current
          : latestProblem;
      }, topic.problems[0]);

      const latestLabel = latest
        ? `${difficultyBadge[latest.difficulty]} · ${formatDate(latest.lastUpdated)}`
        : '—';

      return `| ${topic.topic} | ${count} | ${latestLabel} |`;
    });

  return [header, ...rows].join('\n');
};

const buildRecentActivity = (snapshot: StatsSnapshot): string => {
  if (snapshot.recentSubmissions.length === 0) {
    return '_No submissions synced yet._';
  }

  return snapshot.recentSubmissions
    .map((submission, index) => {
      const date = formatDate(submission.solvedAt);
      const badge = difficultyBadge[submission.difficulty];
      return `${index + 1}. ${date} — ${badge} — [${submission.title}](${submission.problemUrl}) _(${submission.topicLabel})_`;
    })
    .join('\n');
};

export const buildTopicsMarkdown = (snapshot: StatsSnapshot): string => {
  if (snapshot.topicsIndex.length === 0) {
    return '# 📚 Topics\n\n_No problems categorized yet._\n';
  }

  const sections = snapshot.topicsIndex
    .sort((a, b) => a.topic.localeCompare(b.topic))
    .map((topic) => {
      const header = `## ${topic.topic}\n`;
      if (topic.problems.length === 0) {
        return `${header}_No problems yet._`;
      }

      const tableHeader = '| Problem | Difficulty | Language | Last Updated |\n| --- | --- | --- | --- |';
      const rows = topic.problems
        .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
        .map((problem) =>
          `| [${problem.title}](${problem.problemUrl}) | ${difficultyBadge[problem.difficulty]} | ${problem.language} | ${formatDate(problem.lastUpdated)} |`,
        );

      return `${header}${tableHeader}\n${rows.join('\n')}`;
    });

  return ['# 📚 Topics Overview', ...sections].join('\n\n');
};
