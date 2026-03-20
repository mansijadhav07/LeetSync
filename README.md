# LeetCode → GitHub Sync Extension

A polished Chrome extension + Node backend that watches for accepted LeetCode submissions, enriches them with metadata/AI explanations, and auto-commits the results into a recruiter-friendly GitHub repository.

https://github.com/mansijadhav/leetcode_extension

---

## ✨ Feature Highlights

- **Auto-capture accepted submissions** via MutationObserver + Monaco snippets.
- **Topic-aware repo layout** (`arrays/two-sum/solution.cpp`, `topics.md`, `stats.json`, etc.).
- **AI-assisted README generation** (optional OpenAI/Gemini support).
- **Smart queue + offline retry** with background service worker + chrome.alarms.
- **Interactive popup dashboard**: progress, streak, recent activity, sync status, retry button.
- **Settings panel**: GitHub repo selection, AI toggle/provider, custom topic mappings.
- **Secure GitHub OAuth** flow handled entirely by the backend (no tokens in extension storage).

---

## 🧱 Architecture at a Glance

```
LeetCode DOM -> content script -> background queue -> backend OAuth proxy -> GitHub API
                                              ↓
                                   chrome.storage snapshots
                                              ↓
                                     Popup / Options UI
```

- **Extension** (Vite + React + TypeScript, MV3 service worker).
- **Backend** (Express + session store + GitHub REST + optional OpenAI).
- **Shared contracts** keep problem metadata consistent across layers.

See [`docs/architecture.md`](./docs/architecture.md) for the full diagram and data contracts.

---

## ⚙️ Prerequisites

- Node.js 18+
- npm 10+
- GitHub account with permission to create OAuth apps + repos
- OpenAI/Gemini key (optional, for AI explanations)

---

## 📦 Installation

```bash
# Clone
git clone https://github.com/mansijadhav/leetcode_extension.git
cd leetcode_extension

# Install dependencies (workspace-aware)
npm install
```

This installs root tooling plus workspaces (`extension`, `server`). To run commands for individual packages:

```bash
npm run dev:extension   # Vite watch for popup/options/service worker
npm run dev:server      # ts-node-dev watcher for backend
npm run build           # builds both workspaces
```

---

## 🔑 Backend Setup

1. **Create a GitHub OAuth App**
   - Homepage: `http://localhost:8787`
   - Authorization callback URL: `http://localhost:8787/auth/github/callback`

2. **Environment variables**: create `server/.env` (copy `.env.example` once added) with:

```
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_REDIRECT_URI=http://localhost:8787/auth/github/callback
SESSION_SECRET=super-secret
ALLOWED_ORIGINS=chrome-extension://<dev-extension-id>
OPENAI_API_KEY=sk-...        # optional
PORT=8787
```

3. **Run backend**:

```bash
npm run dev:server
```

This exposes:
- `/auth/github/login` OAuth entry
- `/github/push` commit proxy
- `/ai/explain` AI helper (if API key configured)

---

## 🧩 Extension Setup

1. **Create `extension/.env`** (Vite-style) if you need to override the backend URL:

```
VITE_API_BASE=http://localhost:8787
```

2. **Build/serve**:

```bash
npm run dev:extension   # Vite dev server
npm run build -w extension
```

3. **Load into Chrome**:
   - Go to `chrome://extensions`
   - Enable *Developer mode*
   - *Load unpacked* → select `leetcode_extension/extension/dist` (after build) or `extension/dist` depending on bundler output (run `npm run build -w extension` first)

4. **Connect GitHub** through the popup or options page → opens backend OAuth URL → close tab after success.

---

## ▶️ Usage Flow

1. Navigate to any LeetCode problem, solve it, submit.
2. On *Accepted*, content script packages metadata + code and sends to the background.
3. Background queue enriches (AI optional), updates stats preview, calls backend proxy.
4. Backend commits:
   - `leetcode-dsa-journey/<topic>/<slug>/solution.<ext>`
   - Per-problem README
   - Root `README.md`, `topics.md`, `stats.json`
5. Popup refreshes in real-time (stats, streak, recent list). Options page lets you tweak repo+topics.

---

## ✅ End-to-End Test Checklist

| Scenario | Steps | Expected |
| --- | --- | --- |
| **Happy path** | Accepted submission → wait for queue → popup refresh | Repo commits new solution + README, root files updated, stats incremented |
| **Duplicate submission** | Re-run same problem | Existing folder overwritten (no duplicates), README + stats receive timestamp bump |
| **GitHub disconnected** | Disconnect from settings, trigger sync | Sync status shows warning, retry disabled until reconnected |
| **Backend offline** | Stop backend, submit solution | Queue stays pending, popup shows queued count, retry works once backend returns |
| **AI disabled** | Toggle AI off, submit solution | README uses template placeholders (no API call) |
| **Burst submissions** | Submit multiple problems quickly | Queue handles sequential processing; no lost jobs |

> **Note:** Actual LeetCode submission testing requires logging into your account; the repository does not ship automated e2e due to auth constraints. Follow the checklist manually before release.

---

## 🧪 Development Scripts

| Command | Description |
| --- | --- |
| `npm run dev:extension` | Vite watch mode for popup/options + service worker |
| `npm run dev:server` | Hot reload backend (ts-node-dev) |
| `npm run build` | Build both workspaces |
| `npm run lint` | ESLint (needs `npm install`) |
| `npm run format` | Prettier |

> Lint errors currently shown in the IDE are due to missing `npm install`—installing dependencies resolves missing type/module warnings.

---

## 📹 Demo (suggested)

Record a short Loom / GIF covering:
1. Accepting a LeetCode submission.
2. Popup showing new stats & streak.
3. GitHub repo with newly generated folders + README.

---

## 🧼 Release Checklist

- [ ] `npm install` + `npm run lint && npm run build`
- [ ] Backend `.env` configured with production secrets (store outside repo)
- [ ] GitHub OAuth app points to deployed backend URL
- [ ] Verify queue + retry with offline backend scenario
- [ ] Collect screenshots/GIF for Chrome Web Store listing

---

## 📄 License

MIT © 2026
