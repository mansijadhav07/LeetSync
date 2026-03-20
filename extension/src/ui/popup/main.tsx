import { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../ui/styles.css';
import { useChromeStorage } from '../hooks/useChromeStorage';
import { STORAGE_KEYS } from '../../shared/storage';
import { defaultRepoConfig, defaultStatsSnapshot, defaultSyncState } from '../../shared/defaults';
import OverviewCard from '../components/OverviewCard';
import RecentActivityCard from '../components/RecentActivityCard';
import SyncStatusCard from '../components/SyncStatusCard';

type StatusState = { type: 'idle' | 'success' | 'error'; message: string } | null;

const PopupApp = () => {
  const [stats, , statsReady] = useChromeStorage(
    'local',
    STORAGE_KEYS.statsSnapshot,
    defaultStatsSnapshot,
  );
  const [repoConfig, , repoReady] = useChromeStorage(
    'sync',
    STORAGE_KEYS.repoConfig,
    defaultRepoConfig,
  );
  const [syncState, , syncReady] = useChromeStorage('local', STORAGE_KEYS.syncState, defaultSyncState);

  const ready = statsReady && repoReady && syncReady;
  const [retrying, setRetrying] = useState(false);
  const [manualStatus, setManualStatus] = useState<StatusState>(null);
  const timeoutRef = useRef<number | null>(null);

  const connected = Boolean(repoConfig.repoOwner && repoConfig.repoName);
  const pendingJobs = useMemo(() => {
    return syncState.jobs.filter((job) => job.status === 'pending' || job.status === 'error').length;
  }, [syncState.jobs]);

  const queueStatus: Exclude<StatusState, null> = useMemo(() => {
    if (pendingJobs > 0) {
      return { type: 'idle', message: `${pendingJobs} job(s) in queue` };
    }
    return { type: 'success', message: 'Queue is clear' };
  }, [pendingJobs]);

  const displayStatus = manualStatus ?? queueStatus;

  const repoUrl = connected
    ? `https://github.com/${repoConfig.repoOwner}/${repoConfig.repoName}/tree/${repoConfig.defaultBranch}`
    : undefined;

  const clearManualStatus = () => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setManualStatus(null);
      timeoutRef.current = null;
    }, 4000);
  };

  const handleRetry = async () => {
    setRetrying(true);
    setManualStatus({ type: 'idle', message: 'Triggering sync…' });
    try {
      const response = await chrome.runtime.sendMessage({ type: 'sync:retry' });
      if (response?.status === 'ok') {
        setManualStatus({ type: 'success', message: 'Sync re-run queued' });
      } else {
        throw new Error(response?.message ?? 'Retry failed');
      }
    } catch (error) {
      setManualStatus({
        type: 'error',
        message: (error as Error).message ?? 'Could not retry sync',
      });
    } finally {
      setRetrying(false);
      clearManualStatus();
    }
  };

  if (!ready) {
    return (
      <div className="min-w-[360px] max-w-[380px] min-h-[520px] bg-slate-950 text-white p-4 flex items-center justify-center">
        <div className="animate-spin rounded-full border-2 border-slate-700 border-t-white h-10 w-10" />
      </div>
    );
  }

  return (
    <div className="min-w-[360px] max-w-[400px] bg-slate-950 text-white p-4 space-y-4">
      <OverviewCard stats={stats} />
      {stats.totalSolved === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-300">
          No problems synced yet. Submit an accepted solution on LeetCode to kick things off.
        </div>
      )}
      <RecentActivityCard stats={stats} />
      <SyncStatusCard
        lastSuccessful={syncState.lastSuccessful}
        pendingJobs={pendingJobs}
        onRetry={handleRetry}
        retrying={retrying}
        status={displayStatus.type}
        message={displayStatus.message}
        repoUrl={repoUrl}
        connected={connected}
      />
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<PopupApp />);
