import type { StatsSnapshot } from '../../shared/types';
import DifficultyBadge from './DifficultyBadge';
import { formatTimestamp } from '../utils/format';

interface RecentActivityCardProps {
  stats: StatsSnapshot;
}

const RecentActivityCard = ({ stats }: RecentActivityCardProps) => {
  const items = stats.recentSubmissions.slice(0, 5);

  return (
    <section className="card space-y-3">
      <header className="section-title">Recent Activity</header>
      {items.length === 0 ? (
        <p className="text-sm text-slate-400">No problems synced yet. Solve your first challenge!</p>
      ) : (
        <ul className="space-y-2">
          {items.map((submission) => (
            <li
              key={submission.slug}
              className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/40 px-3 py-2"
            >
              <div>
                <p className="font-medium text-slate-100">{submission.title}</p>
                <p className="text-xs text-slate-400">
                  {submission.topicLabel} • {formatTimestamp(submission.solvedAt)}
                </p>
              </div>
              <DifficultyBadge difficulty={submission.difficulty} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default RecentActivityCard;
