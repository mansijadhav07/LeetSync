import fetch, { RequestInit } from 'node-fetch';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const GITHUB_API = 'https://api.github.com';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';

interface GitHubCommitFile {
  path: string;
  content: string;
  mode?: '100644' | '100755';
}

interface CommitPayload {
  owner: string;
  repo: string;
  branch: string;
  files: GitHubCommitFile[];
  message: string;
}

const isEmptyRepoError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('Git Repository is empty');
};

const githubRequest = async <T>(token: string, path: string, init: RequestInit = {}) => {
  const res = await fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'leetcode-sync-extension',
      ...(init.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API error (${res.status}): ${text}`);
  }

  if (res.status === 204) {
    return null as T;
  }

  return (await res.json()) as T;
};

export const exchangeCodeForToken = async (code: string): Promise<string> => {
  const payload = new URLSearchParams({
    client_id: env.githubClientId,
    client_secret: env.githubClientSecret,
    redirect_uri: env.githubRedirectUri,
    code,
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: payload.toString(),
  });

  const raw = await res.text();

  if (!res.ok) {
    throw new Error(`Failed to exchange GitHub code (${res.status}): ${raw}`);
  }

  const dataFromSearchParams = () => {
    const params = new URLSearchParams(raw);
    return {
      access_token: params.get('access_token') ?? undefined,
      error: params.get('error') ?? undefined,
      error_description: params.get('error_description') ?? undefined,
    };
  };

  const data = ((() => {
    try {
      return JSON.parse(raw) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
    } catch {
      return dataFromSearchParams();
    }
  })()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!data.access_token) {
    throw new Error(
      `GitHub response missing access_token (${data.error ?? 'unknown_error'}: ${
        data.error_description ?? 'no description'
      })`,
    );
  }
  return data.access_token;
};

export const commitFiles = async (token: string, payload: CommitPayload) => {
  const { owner, repo, branch, files, message } = payload;
  if (files.length === 0) {
    throw new Error('No files provided');
  }

  const blobs = await Promise.all(
    files.map((file) =>
      githubRequest<{ sha: string }>(token, `/repos/${owner}/${repo}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({
          content: file.content,
          encoding: 'utf-8',
        }),
      }),
    ),
  );

  const treeEntries = blobs.map((blob, index) => ({
    path: files[index].path,
    mode: files[index].mode ?? '100644',
    type: 'blob',
    sha: blob.sha,
  }));

  let ref: { object: { sha: string } } | null = null;
  try {
    ref = await githubRequest<{ object: { sha: string } }>(
      token,
      `/repos/${owner}/${repo}/git/ref/heads/${branch}`,
    );
  } catch (error) {
    if (!isEmptyRepoError(error)) {
      throw error;
    }

    logger.info('Initializing empty repository with first commit', {
      repo: `${owner}/${repo}`,
      branch,
      files: files.length,
    });

    const initialTree = await githubRequest<{ sha: string }>(token, `/repos/${owner}/${repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ tree: treeEntries }),
    });

    const initialCommit = await githubRequest<{ sha: string }>(
      token,
      `/repos/${owner}/${repo}/git/commits`,
      {
        method: 'POST',
        body: JSON.stringify({
          message,
          tree: initialTree.sha,
          parents: [],
        }),
      },
    );

    await githubRequest(token, `/repos/${owner}/${repo}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({
        ref: `refs/heads/${branch}`,
        sha: initialCommit.sha,
      }),
    });

    logger.info('Committed files to GitHub', {
      repo: `${owner}/${repo}`,
      branch,
      files: files.length,
    });

    return initialCommit.sha;
  }

  const baseCommit = await githubRequest<{ tree: { sha: string } }>(
    token,
    `/repos/${owner}/${repo}/git/commits/${ref.object.sha}`,
  );

  const tree = await githubRequest<{ sha: string }>(token, `/repos/${owner}/${repo}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseCommit.tree.sha,
      tree: treeEntries,
    }),
  });

  const commit = await githubRequest<{ sha: string }>(token, `/repos/${owner}/${repo}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message,
      tree: tree.sha,
      parents: [ref.object.sha],
    }),
  });

  await githubRequest(token, `/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });

  logger.info('Committed files to GitHub', {
    repo: `${owner}/${repo}`,
    branch,
    files: files.length,
  });

  return commit.sha;
};
