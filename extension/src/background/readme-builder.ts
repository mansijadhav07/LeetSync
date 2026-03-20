import type { ProblemReadmePayload } from '../shared/types';

const difficultyBadge: Record<string, string> = {
  Easy: '🟢 Easy',
  Medium: '🟡 Medium',
  Hard: '🔴 Hard',
};

export const buildProblemReadme = (payload: ProblemReadmePayload): string => {
  const { title, problemUrl, difficulty, tags, explanation } = payload;

  const approach = explanation?.approach ??
    'Describe the main algorithmic idea, data structures used, and why it works.';
  const complexityTime = explanation?.complexity.time ?? 'O(?)';
  const complexitySpace = explanation?.complexity.space ?? 'O(?)';
  const keyLearning =
    explanation?.keyLearning ?? 'Capture the main takeaway or pitfall avoided.';

  const tagsList = tags.join(', ') || 'Uncategorized';

  return `# ${title} \n\n${difficultyBadge[difficulty]}\n\n` +
    `## 🧠 Approach\n\n${approach}\n\n` +
    `## ⚡ Complexity\n\n- **Time:** ${complexityTime}\n- **Space:** ${complexitySpace}\n\n` +
    `## 🏷 Tags\n\n${tagsList}\n\n` +
    `## 🔗 Problem Link\n\n[View on LeetCode](${problemUrl})\n\n` +
    `## 💡 Key Learning\n\n${keyLearning}\n`;
};
