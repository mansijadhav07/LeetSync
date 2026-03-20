import { formatTimestamp } from '../utils/format';

interface SyncStatusCardProps {
  lastSuccessful?: string;
  pendingJobs: number;
  onRetry: () => void;
  retrying: boolean;
  status?: 'idle' | 'success' | 'error';
  message?: string;
  repoUrl?: string;
  connected: boolean;
}

const statusColors: Record<Exclude<SyncStatusCardProps['status'], undefined>, string> = {
  idle: 'text-slate-400',
  success: 'text-emerald-400',
  error: 'text-red-400',
};

const SyncStatusCard = ({
  lastSuccessful,
  pendingJobs,
  onRetry,
  retrying,
  status = 'idle',
  message,
  repoUrl,
  connected,
}: SyncStatusCardProps) => {
  return (
    <section className="card space-y-3">
      <header className="section-title">Sync Status</header>
      {!connected && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          Connect your GitHub account in settings to enable syncing.
        </div>
      )}
      <div className="flex items-center justify-between text-sm">
        <div>
          <p className="text-slate-400">Last sync</p>
          <p className="text-base text-white">{formatTimestamp(lastSuccessful)}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-400">Pending jobs</p>
          <p className="text-base text-white">{pendingJobs}</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className={`text-sm ${statusColors[status]}`}>{message}</div>
        <div className="flex gap-2">
          {repoUrl && (
            <a
              className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-900/60"
              href={repoUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open repo ↗
            </a>
          )}
          <button
            className="rounded-lg bg-emerald-500 px-3 py-1 text-sm font-semibold text-slate-900 disabled:opacity-50"
            onClick={onRetry}
            disabled={retrying || !connected}
          >
            {retrying ? 'Retrying…' : 'Retry sync'}
          </button>
        </div>
      </div>
    </section>
  );
};

export default SyncStatusCard;
