import { canSupportPlayerCount, MAX_PLAYERS, MIN_PLAYERS, summarizeScript } from 'shared';
import type { Role, Team } from 'shared';

interface ScriptSummaryPanelProps {
  selectedRoles: Role[];
}

const TEAM_LABELS: { team: Team; label: string }[] = [
  { team: 'townsfolk', label: 'Townsfolk' },
  { team: 'outsider', label: 'Outsiders' },
  { team: 'minion', label: 'Minions' },
  { team: 'demon', label: 'Demons' },
];

/** Live overview of a selection: per-team counts, playable sizes, warnings. */
export function ScriptSummaryPanel({ selectedRoles }: ScriptSummaryPanelProps) {
  const summary = summarizeScript(selectedRoles);
  const counts: Record<Team, number> = {
    townsfolk: summary.townsfolk,
    outsider: summary.outsider,
    minion: summary.minion,
    demon: summary.demon,
  };

  // The supported range can have gaps (7 players needs 0 Outsiders, 6 needs 1),
  // so show each size individually rather than implying a solid range.
  const sizes = [];
  for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n += 1) {
    sizes.push({ n, ok: canSupportPlayerCount(counts, n) });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Selection</h3>
        <p className="mt-1 text-2xl font-semibold text-ink">
          {summary.total} <span className="text-base font-normal text-ink/70">roles</span>
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        {TEAM_LABELS.map(({ team, label }) => (
          <div key={team} className="rounded-lg border border-ink/25 bg-paper/60 px-3 py-2">
            <dt className="text-xs uppercase tracking-wide text-ink/65">{label}</dt>
            <dd className="text-lg font-semibold text-ink">{counts[team]}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink/65">Playable at</h4>
        <div className="mt-2 flex flex-wrap gap-1">
          {sizes.map(({ n, ok }) => (
            <span
              key={n}
              title={ok ? `${n} players supported` : `Not enough roles for ${n} players`}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-xs font-medium ${
                ok ? 'bg-good/15 text-good ring-1 ring-good/40' : 'bg-ink/5 text-ink/30'
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      </div>

      {summary.warnings.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {summary.warnings.map((w) => (
            <li key={w} className="text-xs text-evil">
              {w}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
