import { Request, Response } from 'express';
import type { Session } from 'express-session';
import { z } from 'zod';
import { asyncHandler } from '../utils/async-handler';
import { commitFiles } from '../services/github.service';

const fileSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
  mode: z.enum(['100644', '100755']).optional(),
});

const pushSchema = z.object({
  repoOwner: z.string().min(1),
  repoName: z.string().min(1),
  defaultBranch: z.string().min(1),
  files: z.array(fileSchema).min(1),
  commitMessage: z.string().min(1),
});

const updateStatsSchema = z.object({
  repoOwner: z.string().min(1),
  repoName: z.string().min(1),
  defaultBranch: z.string().min(1),
  statsJson: z.string().min(1),
  rootReadme: z.string().min(1),
  topicsMd: z.string().min(1),
  commitMessage: z.string().min(1),
});

type GitHubSession = Session & {
  githubToken?: string;
};

const requireGitHubToken = (req: Request) => {
  const session = req.session as GitHubSession;
  return session.githubToken;
};

export const pushFiles = asyncHandler(async (req: Request, res: Response) => {
  const parsed = pushSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const token = requireGitHubToken(req);
  if (!token) {
    return res.status(401).json({ error: 'GitHub authentication missing' });
  }

  const { repoOwner, repoName, defaultBranch, files, commitMessage } = parsed.data;
  const commitSha = await commitFiles(token, {
    owner: repoOwner,
    repo: repoName,
    branch: defaultBranch,
    files,
    message: commitMessage,
  });

  return res.json({ status: 'ok', commitSha });
});

export const updateStats = asyncHandler(async (req: Request, res: Response) => {
  const parsed = updateStatsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const token = requireGitHubToken(req);
  if (!token) {
    return res.status(401).json({ error: 'GitHub authentication missing' });
  }

  const { repoOwner, repoName, defaultBranch, statsJson, rootReadme, topicsMd, commitMessage } =
    parsed.data;

  const commitSha = await commitFiles(token, {
    owner: repoOwner,
    repo: repoName,
    branch: defaultBranch,
    message: commitMessage,
    files: [
      { path: 'leetcode-dsa-journey/stats.json', content: statsJson },
      { path: 'leetcode-dsa-journey/README.md', content: rootReadme },
      { path: 'leetcode-dsa-journey/topics.md', content: topicsMd },
    ],
  });

  return res.json({ status: 'ok', commitSha });
});
