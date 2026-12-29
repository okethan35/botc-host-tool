import { useMemo, useState } from 'react';
import type { Role, Team } from 'shared';
import { RoleIcon } from '../shared/RoleIcon';
import { TextField } from '../shared/TextField';
import { RoleHoverCard } from './RoleHoverCard';
import type { HoveredRole } from './RoleHoverCard';

interface ScriptBuilderProps {
  roles: Role[];
  selectedIds: Set<string>;
  onToggle: (roleId: string) => void;
  onBulk: (roleIds: string[], selected: boolean) => void;
  readOnly?: boolean;
}

const TEAM_SECTIONS: { team: Team; label: string }[] = [
  { team: 'townsfolk', label: 'Townsfolk' },
  { team: 'outsider', label: 'Outsiders' },
  { team: 'minion', label: 'Minions' },
  { team: 'demon', label: 'Demons' },
];

/** The role picker: four team sections of toggleable chips, with search. */
export function ScriptBuilder({ roles, selectedIds, onToggle, onBulk, readOnly = false }: ScriptBuilderProps) {
  const [query, setQuery] = useState('');
  const [hovered, setHovered] = useState<HoveredRole | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) => r.name.toLowerCase().includes(q) || r.abilityText.toLowerCase().includes(q),
    );
  }, [roles, query]);

  return (
    <div className="flex flex-col gap-5">
      <TextField
        label="Search roles"
        placeholder="Name or ability text…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {TEAM_SECTIONS.map(({ team, label }) => {
        const teamRoles = filtered.filter((r) => r.team === team);
        if (teamRoles.length === 0) return null;
        const teamIds = teamRoles.map((r) => r.id);
        const allSelected = teamIds.every((id) => selectedIds.has(id));
        const selectedCount = teamIds.filter((id) => selectedIds.has(id)).length;

        return (
          <section key={team} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink/70">
                {label}{' '}
                <span className="font-normal text-ink/50">
                  ({selectedCount}/{teamRoles.length})
                </span>
              </h3>
              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => onBulk(teamIds, !allSelected)}
                  className="px-2 py-2 text-xs text-neutral underline underline-offset-2 hover:text-ink"
                >
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
              ) : null}
            </div>

            <ul className="flex flex-wrap gap-2">
              {teamRoles.map((role) => {
                const selected = selectedIds.has(role.id);
                return (
                  <li key={role.id}>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => onToggle(role.id)}
                      aria-pressed={selected}
                      aria-label={`${role.name} - ${role.abilityText}`}
                      onPointerEnter={(e) => setHovered({ role, x: e.clientX, y: e.clientY })}
                      onPointerLeave={() => setHovered((h) => (h?.role.id === role.id ? null : h))}
                      onFocus={(e) => {
                        // Keyboard focus has no cursor - anchor to the chip.
                        const r = e.currentTarget.getBoundingClientRect();
                        setHovered({ role, x: r.left + r.width / 2, y: r.bottom });
                      }}
                      onBlur={() => setHovered((h) => (h?.role.id === role.id ? null : h))}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors disabled:cursor-default ${
                        selected
                          ? 'border-neutral bg-neutral/15 text-ink'
                          : 'border-ink/25 bg-paper/60 text-ink/75 hover:border-ink/50 hover:text-ink'
                      }`}
                    >
                      <RoleIcon roleName={role.name} iconUrl={role.iconUrl} size={22} />
                      <span className="font-medium">{role.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {filtered.length === 0 ? (
        <p className="text-sm text-ink/70">No roles match “{query}”.</p>
      ) : null}

      <RoleHoverCard hovered={hovered} />
    </div>
  );
}
