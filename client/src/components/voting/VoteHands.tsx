import type { Nomination, PublicPlayer } from 'shared';
import { voteCountingOrder } from 'shared';

type Voter = Pick<PublicPlayer, 'id' | 'displayName' | 'seatPosition' | 'alive' | 'ghostVoteUsed'>;

interface VoteHandsProps {
  nomination: Nomination;
  players: Voter[];
  selfId?: string;
  /** Host only: makes each row a button that moves that player's hand. */
  onToggle?: (playerId: string, raised: boolean) => void;
}

function status(player: Voter, raised: boolean): string {
  if (raised) return player.alive ? 'Voting' : 'Voting (dead vote)';
  if (player.alive) return 'Not voting';
  return player.ghostVoteUsed ? 'Dead, no vote left' : 'Dead, 1 vote left';
}

/** Everyone's hand, live, in counting order (clockwise, nominee last). */
export function VoteHands({ nomination, players, selfId, onToggle }: VoteHandsProps) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {voteCountingOrder(players, nomination.nomineeId).map((player) => {
        const raised = nomination.voterIds.includes(player.id);
        const cannotVote = !raised && !player.alive && player.ghostVoteUsed;
        const classes = `flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
          raised ? 'border-neutral bg-neutral/15' : 'border-ink/25 bg-paper/60'
        } ${cannotVote ? 'opacity-50' : ''}`;
        const content = (
          <>
            <span className="min-w-0 truncate font-medium text-ink">
              {player.displayName}
              {player.id === selfId ? <span className="font-normal text-ink/65"> (you)</span> : null}
            </span>
            <span className={`shrink-0 text-xs ${raised ? 'font-semibold text-neutral' : 'text-ink/65'}`}>
              {raised ? <span aria-hidden>✋ </span> : null}
              {status(player, raised)}
            </span>
          </>
        );
        return (
          <li key={player.id}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={raised}
                disabled={cannotVote}
                onClick={() => onToggle(player.id, !raised)}
                className={`${classes} enabled:hover:border-neutral disabled:cursor-not-allowed`}
              >
                {content}
              </button>
            ) : (
              <div className={classes}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
