import { useMemo, useState } from 'react';
import type { GitHubRepoConfig } from '../../shared/types';
import { API_BASE } from '../../shared/config';

interface SettingsPanelProps {
  repoConfig: GitHubRepoConfig;
  onUpdate: (patch: Partial<GitHubRepoConfig>) => Promise<void> | void;
}

const providerOptions = [
  {
    value: 'openai',
    label: 'OpenAI',
    description: 'Uses your OPENAI_API_KEY and yields the most verbose answers.',
  },
  {
    value: 'gemini',
    label: 'Gemini',
    description: 'Uses Google Gemini Pro (GEMINI_API_KEY) — great free tier option.',
  },
] as const;

const SettingsPanel = ({ repoConfig, onUpdate }: SettingsPanelProps) => {
  const [newTopic, setNewTopic] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const connected = Boolean(repoConfig.repoOwner && repoConfig.repoName);
  const selectedProvider = repoConfig.aiProvider ?? 'openai';
  const providerDisabled = !repoConfig.aiExplainerEnabled;

  const sortedMappings = useMemo(
    () => Object.entries(repoConfig.topicOverrides ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    [repoConfig.topicOverrides],
  );

  const update = async (patch: Partial<GitHubRepoConfig>) => {
    await onUpdate({ ...patch });
  };

  const handleAddMapping = async () => {
    if (!newTopic.trim() || !newFolder.trim()) return;
    const normalizedTopic = newTopic.trim();
    const overrides = {
      ...repoConfig.topicOverrides,
      [normalizedTopic]: newFolder.trim(),
    };
    await update({ topicOverrides: overrides });
    setNewTopic('');
    setNewFolder('');
  };

  const handleRemoveMapping = async (topic: string) => {
    const { [topic]: _removed, ...rest } = repoConfig.topicOverrides;
    await update({ topicOverrides: rest });
  };

  const handleFolderChange = async (topic: string, folder: string) => {
    await update({ topicOverrides: { ...repoConfig.topicOverrides, [topic]: folder } });
  };

  const handleConnect = () => {
    chrome.tabs.create({ url: `${API_BASE}/auth/github/login` });
  };

  const handleDisconnect = async () => {
    await update({ repoOwner: '', repoName: '' });
  };

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div className="section-title">GitHub</div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-lg font-heading">
              {connected ? `${repoConfig.repoOwner}/${repoConfig.repoName}` : 'Not connected'}
            </p>
            <p className="text-sm text-slate-400">
              {connected ? 'Syncing to this repository' : 'Connect to authorize GitHub access'}
            </p>
          </div>
          <div className="flex gap-2">
            {connected && (
              <button
                className="px-3 py-1 text-sm rounded-lg border border-slate-600 hover:bg-slate-800"
                onClick={handleDisconnect}
              >
                Disconnect
              </button>
            )}
            <button className="px-3 py-1 text-sm rounded-lg bg-white/10" onClick={handleConnect}>
              {connected ? 'Reconnect' : 'Connect'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-slate-400">Owner</span>
            <input
              className="w-full rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1"
              value={repoConfig.repoOwner}
              onChange={(e) => update({ repoOwner: e.currentTarget.value })}
              placeholder="username"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Repository</span>
            <input
              className="w-full rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1"
              value={repoConfig.repoName}
              onChange={(e) => update({ repoName: e.currentTarget.value })}
              placeholder="repo"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Branch</span>
            <input
              className="w-full rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1"
              value={repoConfig.defaultBranch}
              onChange={(e) => update({ defaultBranch: e.currentTarget.value })}
              placeholder="main"
            />
          </label>
        </div>
        {connected && (
          <a
            className="text-sm text-emerald-300 hover:text-emerald-200"
            target="_blank"
            rel="noreferrer"
            href={`https://github.com/${repoConfig.repoOwner}/${repoConfig.repoName}/tree/${repoConfig.defaultBranch}`}
          >
            Open repository ↗
          </a>
        )}
      </section>

      <section className="card space-y-3">
        <div className="section-title">AI Explainer</div>
        <p className="text-sm text-slate-400">
          Automatically generate approach summaries plus time & space complexity per submission.
        </p>
        <label className="flex items-center justify-between text-sm font-medium">
          <span>Enable AI explanations</span>
          <input
            type="checkbox"
            className="h-5 w-5 accent-emerald-400"
            checked={repoConfig.aiExplainerEnabled}
            onChange={(e) => update({ aiExplainerEnabled: e.currentTarget.checked })}
          />
        </label>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm text-slate-400">
            <span>Select provider</span>
            {providerDisabled && <span className="italic">Enable AI to choose provider</span>}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {providerOptions.map((option) => {
              const selected = selectedProvider === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={providerDisabled}
                  onClick={() =>
                    !providerDisabled &&
                    update({ aiProvider: option.value as GitHubRepoConfig['aiProvider'] })
                  }
                  className={[
                    'text-left rounded-xl border px-3 py-2 transition focus:outline-none focus:ring-2 focus:ring-emerald-400',
                    selected
                      ? 'border-emerald-400 bg-emerald-400/10 text-white'
                      : 'border-slate-800 hover:border-slate-600 text-slate-300',
                    providerDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
                  ].join(' ')}
                >
                  <div className="font-semibold">{option.label}</div>
                  <p className="text-xs text-slate-400 mt-1">{option.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card space-y-3">
        <div className="section-title">Topic Mapping</div>
        <p className="text-sm text-slate-400">
          Customize how LeetCode tags map to folders inside <code className="text-xs">leetcode-dsa-journey/</code>.
        </p>
        <div className="space-y-2 max-h-48 overflow-auto pr-1">
          {sortedMappings.length === 0 && (
            <p className="text-sm text-slate-500">No mappings yet. Add your first mapping below.</p>
          )}
          {sortedMappings.map(([topic, folder]) => (
            <div key={topic} className="flex items-center gap-2 text-sm">
              <div className="w-1/3 text-slate-200 truncate" title={topic}>
                {topic}
              </div>
              <input
                className="flex-1 rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1"
                value={folder}
                onChange={(e) => handleFolderChange(topic, e.currentTarget.value)}
              />
              <button
                className="px-2 py-1 text-xs rounded-lg border border-slate-700 hover:border-red-400"
                onClick={() => handleRemoveMapping(topic)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className="flex-1 rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1 text-sm"
            placeholder="Topic (e.g. Array)"
            value={newTopic}
            onChange={(e) => setNewTopic(e.currentTarget.value)}
          />
          <input
            className="flex-1 rounded-lg bg-slate-900/60 border border-slate-700 px-2 py-1 text-sm"
            placeholder="Folder (e.g. arrays)"
            value={newFolder}
            onChange={(e) => setNewFolder(e.currentTarget.value)}
          />
          <button
            className="px-3 py-1 text-sm rounded-lg bg-emerald-500 text-slate-900 font-semibold"
            onClick={handleAddMapping}
          >
            Add
          </button>
        </div>
      </section>
    </div>
  );
};

export default SettingsPanel;
