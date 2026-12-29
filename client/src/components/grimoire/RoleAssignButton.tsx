import { MAX_PLAYERS, MIN_PLAYERS } from 'shared';
import { Button } from '../shared/Button';

interface RoleAssignButtonProps {
  onAssign: () => void;
  disabled?: boolean;
  playerCount: number;
  alreadyDealt: boolean;
}

export function RoleAssignButton({ onAssign, disabled, playerCount, alreadyDealt }: RoleAssignButtonProps) {
  const outOfRange = playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS;
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        onClick={() => {
          if (alreadyDealt && !window.confirm('Deal new roles to everyone? This replaces the roles already assigned.')) return;
          onAssign();
        }}
        disabled={disabled || outOfRange}>
        Assign roles ({playerCount} players)
      </Button>
      {outOfRange ? (
        // Script-agnostic now that a game can be dealt from any script; the
        // server separately rejects scripts too thin for the player count.
        <p className="text-xs text-evil">
          Games support {MIN_PLAYERS}–{MAX_PLAYERS} players.
        </p>
      ) : (
        <p className="text-xs text-ink/65">Shuffles and assigns roles to every seated player.</p>
      )}
    </div>
  );
}
