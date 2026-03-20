import type { StatsSnapshot } from '../../shared/types';
import DifficultyBadge from './DifficultyBadge';

interface OverviewCardProps {
  stats: StatsSnapshot;
}

const OverviewCard = ({ stats }: OverviewCardProps) => {
  return (
    <section className="card space-y-4">
      <header className="section-title">Overview</header>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-4xl font-heading">{stats.totalSolved}</p>
          <p className="text-sm text-slate-400">Problems solved</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-heading">{stats.streak}</p>
          <p className="text-sm text-slate-400">Day streak 🔥</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="space-y-1">
          <DifficultyBadge difficulty="Easy" />
          <p className="text-xl font-heading">{stats.easy}</p>
        </div>
        <div className="space-y-1">
          <DifficultyBadge difficulty="Medium" />
          <p className="text-xl font-heading">{stats.medium}</p>
        </div>
        <div className="space-y-1">
          <DifficultyBadge difficulty="Hard" />
          <p className="text-xl font-heading">{stats.hard}</p>
        </div>
      </div>
    </section>
  );
};

export default OverviewCard;
