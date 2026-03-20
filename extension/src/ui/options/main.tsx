import { createRoot } from 'react-dom/client';
import '../../ui/styles.css';
import { useChromeStorage } from '../hooks/useChromeStorage';
import { STORAGE_KEYS } from '../../shared/storage';
import { defaultRepoConfig } from '../../shared/defaults';
import SettingsPanel from '../components/SettingsPanel';

const OptionsApp = () => {
  const [repoConfig, saveRepoConfig, ready] = useChromeStorage(
    'sync',
    STORAGE_KEYS.repoConfig,
    defaultRepoConfig,
  );

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="animate-spin rounded-full border-2 border-slate-700 border-t-white h-10 w-10" />
      </div>
    );
  }

  const handleUpdate = (patch: Partial<typeof repoConfig>) => {
    return saveRepoConfig({ ...repoConfig, ...patch });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <header>
          <h1 className="text-3xl font-heading">LeetCode Sync Settings</h1>
          <p className="text-slate-400">Configure GitHub integration, AI explainer, and topic mappings.</p>
        </header>
        <SettingsPanel repoConfig={repoConfig} onUpdate={handleUpdate} />
      </div>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<OptionsApp />);
