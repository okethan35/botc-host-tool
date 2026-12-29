import type { Nomination } from 'shared';

interface VoteTallyProps {
  nomination: Nomination;
}

/** "3 of 4 votes", colored once the majority threshold is met. */
export function VoteTally({ nomination }: VoteTallyProps) {
  const count = nomination.voterIds.length;
  const passed = count >= nomination.votesNeeded;
  return (
    <span className={`whitespace-nowrap text-sm font-semibold ${passed ? 'text-evil' : 'text-ink/75'}`}>
      {count} {count === 1 ? 'vote' : 'votes'}
      <span className="font-normal text-ink/65"> / {nomination.votesNeeded} needed</span>
    </span>
  );
}
