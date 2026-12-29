import { useState } from 'react';
import type { Game, Nomination, Player } from 'shared';
import { sortBySeat } from 'shared';
import { playerName } from '../../lib/playerName';
import { Button } from '../shared/Button';
import { Card } from '../shared/Card';
import { VoteHands } from './VoteHands';
import { VoteHistory } from './VoteHistory';
import { VoteTally } from './VoteTally';

interface HostVotingPanelProps {
  game: Game;
  players: Player[];
  nominations: Nomination[];
  onOpen: (nominatorId: string | null, nomineeId: string) => void;
  onClose: (nominationId: string) => void;
  onCancel: (nominationId: string) => void;
  onVote: (nominationId: string, playerId: string, raised: boolean) => void;
  onSetGhostVote: (playerId: string, used: boolean) => void;
}

/** Voting tab: open a nomination, watch or correct the hands, then lock it in. */
export function HostVotingPanel({
  game,
  players,
  nominations,
  onOpen,
  onClose,
  onCancel,
  onVote,
  onSetGhostVote,
}: HostVotingPanelProps) {
  const current = nominations.find((n) => n.status === 'open');
  const dead = sortBySeat(players).filter((p) => !p.alive);

  return (
    <div className="flex flex-col gap-4">
      {current ? (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-lg font-semibold text-ink">Vote on {playerName(players, current.nomineeId)}</h3>
            <VoteTally nomination={current} />
          </div>
          <p className="text-xs text-ink/70">
            Players vote on their phones. Tap a name to raise or lower a hand for them.
          </p>
          <VoteHands
            nomination={current}
            players={players}
            onToggle={(playerId, raised) => onVote(current.id, playerId, raised)}
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onClose(current.id)}>Close vote</Button>
            <Button variant="ghost" onClick={() => onCancel(current.id)}>
              Cancel nomination
            </Button>
          </div>
        </Card>
      ) : game.phase === 'day' ? (
        <NominationForm game={game} players={players} nominations={nominations} onOpen={onOpen} />
      ) : (
        <p className="text-sm text-ink/70">Nominations open during the day.</p>
      )}

      <VoteHistory nominations={nominations} players={players} dayNumber={game.nightNumber} />

      {dead.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink/80">Dead votes</h3>
          <ul className="flex flex-col gap-1.5">
            {dead.map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-ink/25 bg-paper-panel/60 px-3 py-1.5 text-sm"
              >
                <span className="min-w-0 truncate text-ink">
                  {player.displayName}{' '}
                  <span className="text-xs text-ink/65">{player.ghostVoteUsed ? 'vote used' : '1 vote left'}</span>
                </span>
                <Button
                  variant="secondary"
                  className="shrink-0 text-xs"
                  onClick={() => onSetGhostVote(player.id, !player.ghostVoteUsed)}
                >
                  {player.ghostVoteUsed ? 'Give vote back' : 'Mark used'}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function NominationForm({
  game,
  players,
  nominations,
  onOpen,
}: Pick<HostVotingPanelProps, 'game' | 'players' | 'nominations' | 'onOpen'>) {
  const [nominatorId, setNominatorId] = useState('');
  const [nomineeId, setNomineeId] = useState('');
  const sorted = sortBySeat(players);
  const today = nominations.filter((n) => n.dayNumber === game.nightNumber);

  // Notes rather than blocks: some characters bend these rules, so it's the host's call.
  function nominatorNote(p: Player): string {
    if (!p.alive) return ' (dead)';
    return today.some((n) => n.nominatorId === p.id) ? ' (already nominated today)' : '';
  }
  function nomineeNote(p: Player): string {
    if (today.some((n) => n.nomineeId === p.id)) return ' (already nominated today)';
    return p.alive ? '' : ' (dead)';
  }

  const selectClass =
    'w-full rounded-lg border border-ink/40 bg-paper px-3 py-2 text-ink focus:border-neutral focus:outline-none';

  return (
    <Card>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (nomineeId) onOpen(nominatorId || null, nomineeId);
        }}
      >
        <h3 className="text-sm font-semibold text-ink/80">New nomination</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm text-ink/80">
            Nominated by
            <select value={nominatorId} onChange={(e) => setNominatorId(e.target.value)} className={selectClass}>
              <option value="">(not recorded)</option>
              {sorted.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                  {nominatorNote(p)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink/80">
            Nominee
            <select value={nomineeId} onChange={(e) => setNomineeId(e.target.value)} className={selectClass}>
              <option value="">Choose a player</option>
              {sorted.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                  {nomineeNote(p)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button type="submit" disabled={!players.some((p) => p.id === nomineeId)} className="self-start">
          Open vote
        </Button>
      </form>
    </Card>
  );
}
