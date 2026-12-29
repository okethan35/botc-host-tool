import type { Nomination } from 'shared';
import { nominationOnBlock } from 'shared';
import { playerName, type NamedPlayer } from '../../lib/playerName';
import { VoteTally } from './VoteTally';

interface VoteHistoryProps {
  nominations: Nomination[];
  players: NamedPlayer[];
  /** The current day; its votes are shown open, earlier days folded away. */
  dayNumber: number;
}

/** Closed votes, by day, with who voted for what. Public information. */
export function VoteHistory({ nominations, players, dayNumber }: VoteHistoryProps) {
  const closed = nominations.filter((n) => n.status === 'closed');
  const days = [...new Set(closed.map((n) => n.dayNumber))].sort((a, b) => b - a);

  return (
    <div className="flex flex-col gap-3">
      {days.map((day) => {
        const onBlock = nominationOnBlock(nominations, day);
        return (
          <details key={day} open={day === dayNumber} className="flex flex-col">
            <summary className="cursor-pointer text-sm text-ink/80">
              <span className="font-semibold">Day {day}</span>:{' '}
              {onBlock ? `${playerName(players, onBlock.nomineeId)} is on the block` : 'nobody is on the block'}
            </summary>
            <ul className="mt-2 flex flex-col gap-2">
              {closed
                .filter((n) => n.dayNumber === day)
                .map((n) => (
                  <li key={n.id} className="rounded-lg border border-ink/25 bg-paper/60 px-3 py-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-sm font-medium text-ink">
                        {playerName(players, n.nomineeId)}
                        {n.nominatorId ? (
                          <span className="font-normal text-ink/65">
                            {' '}
                            nominated by {playerName(players, n.nominatorId)}
                          </span>
                        ) : null}
                      </span>
                      <VoteTally nomination={n} />
                    </div>
                    <p className="mt-1 text-xs text-ink/70">
                      {n.voterIds.length === 0
                        ? 'Nobody voted.'
                        : n.voterIds
                            .map((id) => playerName(players, id) + (n.ghostVoterIds.includes(id) ? ' (dead vote)' : ''))
                            .join(', ')}
                    </p>
                  </li>
                ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
