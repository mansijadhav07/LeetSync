import type { Difficulty } from '../../shared/types';

interface DifficultyBadgeProps {
  difficulty: Difficulty;
}

const difficultyClass: Record<Difficulty, string> = {
  Easy: 'badge-easy',
  Medium: 'badge-medium',
  Hard: 'badge-hard',
};

const DifficultyBadge = ({ difficulty }: DifficultyBadgeProps) => (
  <span className={`badge ${difficultyClass[difficulty]}`}>{difficulty}</span>
);

export default DifficultyBadge;
