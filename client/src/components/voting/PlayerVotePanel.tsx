import type { Nomination, PublicPlayer } from 'shared';
import { voteBlockReason } from 'shared';
import { playerName } from '../../lib/playerName';
import { Button } from '../shared/Button';
import { Card } from '../shared/Card';
import { VoteHands } from './VoteHands';
import { VoteTally } from './VoteTally';

interface PlayerVotePanelProps {
  nomination: Nomination;
  players: PublicPlayer[];
  self: PublicPlayer;
  /** Set only for the Butler; private to them. */
  butlerMasterId: string | null;
  onVote: (nominationId: string, raised: boolean) => void;
}

/** The open vote: this player's own hand, then everybody else's. */
export function PlayerVotePanel({ nomination, players, self, butlerMasterId, onVote }: PlayerVotePanelProps) {
  const raised = nomination.voterIds.includes(self.id);
  const blocked = raised ? null : voteBlockReason({ ...self, butlerMasterId }, nomination.voterIds);

  let hint: string | null = null;
  if (blocked === 'ghostVoteUsed') {
    hint = 'You have used your dead vote.';
  } else if (blocked === 'butlerWaiting' && butlerMasterId) {
    hint = `You can only vote if ${playerName(players, butlerMasterId)} is voting.`;
  } else if (!self.alive) {
    hint = raised
      ? 'Your dead vote is spent when the vote closes. Lower your hand to keep it.'
      : 'You are dead: this is your one vote for the rest of the game.';
  }

  return (
    <Card className="flex flex-col gap-3 border-neutral/60">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-semibold text-ink">Vote on {playerName(players, nomination.nomineeId)}</h2>
        <VoteTally nomination={nomination} />
      </div>
      {nomination.nominatorId ? (
        <p className="text-xs text-ink/70">Nominated by {playerName(players, nomination.nominatorId)}</p>
      ) : null}
      <Button
        variant={raised ? 'secondary' : 'primary'}
        className="py-3 text-base"
        disabled={blocked !== null}
        aria-pressed={raised}
        onClick={() => onVote(nomination.id, !raised)}
      >
        {raised ? 'Lower my hand' : 'Raise my hand'}
      </Button>
      {hint ? <p className="text-sm text-ink/75">{hint}</p> : null}
      <VoteHands nomination={nomination} players={players} selfId={self.id} />
    </Card>
  );
}
