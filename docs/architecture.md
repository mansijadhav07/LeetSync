---
title: Chrome Extension Architecture Overview
date: 2026-03-17
---

## 1. High-Level System

```
+----------------+        +----------------------+        +------------------+
|  Content Script|<------>| Service Worker (BG) |<------>|  Backend (Node)  |
+----------------+        +----------------------+        +------------------+
          ^                        ^   ^                            |
          |                        |   |                            v
          |                        |   +--------------------> GitHub REST
          |                        +------------------------> Chrome Storage
          v
+----------------+        +----------------------+        +------------------+
|   Popup UI     |<------>|  chrome.runtime API  |<------>|   Options Page   |
+----------------+        +----------------------+        +------------------+
```

## 2. Extension Modules

| Module | Responsibilities | Key Tech |
| --- | --- | --- |
| `content/leetcode-listener.ts` | Attach MutationObserver to submission modal, pull code & metadata from Monaco, serialize payload, push to service worker | DOM APIs, MutationObserver |
| `background/service-worker.ts` | Central brain: state machine for sync queue, streak tracking, GitHub API orchestration, retry policy | chrome.runtime, chrome.storage, fetch |
| `ui/popup` (React) | Dashboard card for GitHub connection, repo selection, streak stats, AI toggle, manual sync | React + TypeScript |
| `ui/options` | Topic mapping customization, AI provider config, manual repo overrides | React |
| `shared/topic-map.ts` | Default topic map + helpers for picking primary topic from tags | TypeScript |
| `shared/github.ts` | Thin wrapper over backend OAuth endpoints + GitHub REST operations (create tree, commit, update README) | TypeScript |
| `backend/server.ts` | Express app handling GitHub OAuth, token exchange, secure storage (cookie session + encrypted at rest), proxy for GitHub API | Node, Express |

## 3. Data Contracts

```ts
interface SubmissionPayload {
  problemId: string;
  title: string;
  slug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tags: string[];
  language: 'cpp' | 'java' | 'python' | 'javascript';
  code: string;
  timestamp: string; // ISO
  runtime: string;
  memory: string;
}

interface RepoConfig {
  repoOwner: string;
  repoName: string;
  defaultBranch: string;
  topicOverrides: Record<string, string>; // custom folder mapping
  aiExplainerEnabled: boolean;
}

interface SyncJob {
  payload: SubmissionPayload;
  status: 'pending' | 'syncing' | 'done' | 'error';
  attempts: number;
  errorMessage?: string;
}
```

## 4. Flow: Accepted Submission → GitHub Commit

1. Content script observes DOM for status node containing "Accepted".
2. Script extracts metadata (title, difficulty, tags, code) via LeetCode page APIs.
3. Payload sent to service worker via `chrome.runtime.sendMessage`.
4. Service worker enqueues `SyncJob` in `chrome.storage.local` queue.
5. Worker pops job, enriches with AI explanation (if enabled) via backend `/ai/explain`.
6. Worker requests access token from backend using stored session cookie (OAuth code flow already completed).
7. Worker builds folder path using `topic-map` (primary topic first tag covered, fallback `misc/`).
8. Worker fetches repo tree via GitHub REST, creates/updates:
   - `solution.<ext>`
   - `README.md` (per-problem template)
   - `topics.md`, `stats.json`, root `README.md`
9. Commit message built as `✅ Solved: {title} ({difficulty}) | Topic: {topic}`.
10. On success update stats, streak, queue entry.
11. Popup listens for `chrome.storage.onChanged` to refresh dashboard.
12. If failure (network/GitHub), job stays in queue with exponential backoff.

## 5. Offline Queue & Retry

- Queue persists in `chrome.storage.local` under `syncQueue`.
- Background alarm (`chrome.alarms`) wakes every 5 minutes to retry failed jobs.
- Exponential backoff: min 1m, max 1h.
- If offline detected (`navigator.onLine === false`), queue paused and resume when `online` event fires.

## 6. Streak Tracking

- `stats.json` keeps `dailySubmissions: Record<string, number>`.
- Service worker updates streak on each success.
- Popup shows badge + last submission timestamp.

## 7. Security & OAuth

- Backend uses GitHub App OAuth. Extension opens `https://backend/auth/github` in new tab.
- Backend stores encrypted refresh tokens in server-side session store (Redis or file-based for dev).
- Extension only stores short-lived session identifier (HttpOnly cookie). No raw tokens in chrome storage.
- All GitHub API calls to go through backend proxy.

## 8. AI Explainer

- Backend exposes `/ai/explain` (OpenAI/Gemini). Requires server-side API key.
- Service worker passes `problem summary` + `code` (trimmed) and receives approach + complexity + key learning text.
- Users can disable feature in popup/options; fallback to template placeholders.

## 9. Files Generated in Repo

```
leetcode-dsa-journey/
├─ README.md          # auto summary
├─ stats.json         # counts + streak
├─ topics.md          # categorized list
├─ arrays/
│  └─ two-sum/
│     ├─ solution.cpp
│     └─ README.md
└─ dynamic-programming/
   └─ house-robber/
```

## 10. Build & Tooling

- Use Vite + React + TypeScript for popup/options to enable components & state mgmt.
- Use `esbuild` script for service worker + content script bundling.
- Monorepo layout with shared `tsconfig.base.json` and `packages/` for backend + extension.

## 11. Testing Strategy

- Unit tests (Vitest) for topic mapping, README generator, stats reducer.
- Integration test stub for backend OAuth flow using supertest.
- Manual E2E instructions via Chrome dev mode + LeetCode sandbox.

## 12. Future Enhancements

- Multi-account support for multiple GitHub repos.
- Import existing LeetCode history via API.
- Slack/Email notifications for streak milestones.
