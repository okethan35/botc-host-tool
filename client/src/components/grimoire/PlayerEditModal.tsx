import { useEffect, useState } from 'react';
import { sortBySeat } from 'shared';
import type { Alignment, Player, Role } from 'shared';
import { Modal } from '../shared/Modal';
import { Button } from '../shared/Button';
import { HostNotesField } from './HostNotesField';
import { ConvertPhantomButton } from './ConvertPhantomButton';

interface PlayerEditModalProps {
  player: Player | null;
  players: Player[];
  roles: Role[];
  claimUrl?: string;
  onClose: () => void;
  onUpdateNotes: (playerId: string, notes: string) => void;
  onSetAlive: (playerId: string, alive: boolean) => void;
  onSetAlignment: (playerId: string, alignment: Alignment) => void;
  onSetRole: (playerId: string, roleId: string | null) => void;
  onSetGhostVote: (playerId: string, used: boolean) => void;
  onSetButlerMaster: (playerId: string, masterId: string | null) => void;
  onRemove: (playerId: string) => void;
  onConvertToReal: (playerId: string) => void;
}

export function PlayerEditModal({
  player,
  players,
  roles,
  claimUrl,
  onClose,
  onUpdateNotes,
  onSetAlive,
  onSetAlignment,
  onSetRole,
  onSetGhostVote,
  onSetButlerMaster,
  onRemove,
  onConvertToReal,
}: PlayerEditModalProps) {
  const [notes, setNotes] = useState(player?.hostNotes ?? '');

  useEffect(() => {
    setNotes(player?.hostNotes ?? '');
  }, [player?.id, player?.hostNotes]);

  if (!player) return null;

  const role = roles.find((r) => r.id === player.roleId);
  const believedRole = roles.find((r) => r.id === player.believedRoleId);
  const isButler = (believedRole ?? role)?.name === 'Butler';

  return (
    <Modal open={Boolean(player)} onClose={onClose} title={player.displayName}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={player.alive ? 'secondary' : 'primary'}
            onClick={() => onSetAlive(player.id, !player.alive)}
          >
            Mark {player.alive ? 'dead' : 'alive'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => onSetAlignment(player.id, player.alignment === 'good' ? 'evil' : 'good')}
          >
            Set {player.alignment === 'good' ? 'evil' : 'good'}
          </Button>
          {!player.alive ? (
            <Button variant="secondary" onClick={() => onSetGhostVote(player.id, !player.ghostVoteUsed)}>
              {player.ghostVoteUsed ? 'Give dead vote back' : 'Mark dead vote used'}
            </Button>
          ) : null}
        </div>

        <label className="flex flex-col gap-1 text-sm text-ink/80">
          Role
          <select
            value={player.roleId ?? ''}
            onChange={(e) => onSetRole(player.id, e.target.value || null)}
            className="rounded-lg border border-ink/40 bg-paper px-3 py-2 text-ink focus:border-neutral focus:outline-none"
          >
            <option value="">(none)</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.team})
              </option>
            ))}
          </select>
          {believedRole ? (
            <span className="text-xs text-ink/70">
              This player has been told they are the <strong>{believedRole.name}</strong> - only you can see that
              they're actually the {role?.name}.
            </span>
          ) : null}
        </label>

        {isButler ? (
          <label className="flex flex-col gap-1 text-sm text-ink/80">
            Butler&apos;s master
            <select
              value={player.butlerMasterId ?? ''}
              onChange={(e) => onSetButlerMaster(player.id, e.target.value || null)}
              className="rounded-lg border border-ink/40 bg-paper px-3 py-2 text-ink focus:border-neutral focus:outline-none"
            >
              <option value="">(not set, can vote freely)</option>
              {sortBySeat(players)
                .filter((p) => p.id !== player.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
            </select>
            <span className="text-xs text-ink/70">
              While alive, they can only vote while their master&apos;s hand is up. Update this each night. Only you and
              they can see it.
            </span>
          </label>
        ) : null}

        <HostNotesField value={notes} onChange={setNotes} />
        <Button variant="secondary" onClick={() => onUpdateNotes(player.id, notes)}>
          Save notes
        </Button>

        {!player.hasDevice || claimUrl ? (
          <ConvertPhantomButton player={player} claimUrl={claimUrl} onConvert={onConvertToReal} />
        ) : null}

        <div className="mt-2 border-t border-ink/30 pt-3">
          <Button variant="danger" onClick={() => {
              if (window.confirm(`Remove ${player.displayName} from this game? This can't be undone.`)) {
                onRemove(player.id);
              }
            }}>
            Remove player
          </Button>
        </div>
      </div>
    </Modal>
  );
}
