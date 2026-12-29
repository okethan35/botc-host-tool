import type { Nomination, OwnRoleReveal, PublicGame, PublicPlayer } from 'shared';
import { RoleCard } from './RoleCard';
import { PublicBoard } from './PublicBoard';
import { PlayerVotePanel } from '../voting/PlayerVotePanel';
import { VoteHistory } from '../voting/VoteHistory';
import { Card } from '../shared/Card';

interface PlayerViewProps {
  game: PublicGame;
  players: PublicPlayer[];
  selfId: string;
  ownRole: OwnRoleReveal | null;
  nominations: Nomination[];
  onVote: (nominationId: string, raised: boolean) => void;
}

export function PlayerView({ game, players, selfId, ownRole, nominations, onVote }: PlayerViewProps) {
  const open = nominations.find((n) => n.status === 'open');
  const self = players.find((p) => p.id === selfId);
  const masterName = players.find((p) => p.id === ownRole?.butlerMasterId)?.displayName;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      {open && self ? (
        <PlayerVotePanel
          nomination={open}
          players={players}
          self={self}
          butlerMasterId={ownRole?.butlerMasterId ?? null}
          onVote={onVote}
        />
      ) : null}
      <RoleCard ownRole={ownRole} butlerMasterName={masterName} />
      <PublicBoard game={game} players={players} selfId={selfId} />
      {nominations.some((n) => n.status === 'closed') ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-ink/80">Votes</h2>
          <VoteHistory nominations={nominations} players={players} dayNumber={game.nightNumber} />
        </Card>
      ) : null}
    </div>
  );
}
