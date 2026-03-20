import { defineManifest } from '@crxjs/vite-plugin';

const manifest = defineManifest({
  manifest_version: 3,
  name: 'LeetCode → GitHub Sync',
  description:
    'Detect accepted LeetCode submissions, enrich metadata, and sync into a recruiter-friendly GitHub repo.',
  version: '0.1.0',
  permissions: ['storage', 'alarms', 'scripting', 'notifications', 'tabs'],
  host_permissions: [
    'https://leetcode.com/*',
    'https://*.leetcode.com/*',
    'https://api.github.com/*',
    'http://localhost:8787/*',
  ],
  options_page: 'src/options.html',
  action: {
    default_popup: 'src/popup.html',
    default_title: 'LeetCode Sync Dashboard',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      js: ['src/content/leetcode-listener.ts'],
      matches: ['https://leetcode.com/*'],
      run_at: 'document_idle',
    },
  ],
  web_accessible_resources: [
    {
      resources: ['src/ui/*', 'assets/*'],
      matches: ['*://*/*'],
    },
  ],
});

export default manifest;
