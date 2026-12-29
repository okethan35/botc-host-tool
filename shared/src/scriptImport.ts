import type { SetupEffect, Team } from './types/role';

/** A homebrew character defined inside an uploaded script file. */
export interface ImportedRole {
  name: string;
  team: Team;
  abilityText: string;
  firstNightOrder: number | null;
  otherNightOrder: number | null;
  reminderText: string;
  iconUrl: string | null;
  setupEffect: SetupEffect | null;
}

export interface ParsedScriptFile {
  name: string | null;
  /** Ids of catalog roles the file refers to. */
  catalogRoleIds: string[];
  homebrew: ImportedRole[];
  /** Entries that can't be dealt here: Travellers, Fabled, Loric, unknown ids. */
  skipped: string[];
}

const TEAMS: readonly string[] = ['townsfolk', 'outsider', 'minion', 'demon'];
/** The official format caps a file at 201 entries. */
const MAX_ENTRIES = 201;

/** "Lil' Monsta", "lil_monsta" and "lilmonsta" all name the same character. */
export function normalizeRoleKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function nightOrder(value: unknown): number | null {
  const order = Math.round(Number(value));
  return order > 0 && order < 10000 ? order : null;
}

function iconUrl(value: unknown): string | null {
  const url = text(Array.isArray(value) ? value[0] : value, 2000);
  return url.startsWith('https://') ? url : null;
}

function reminder(first: string, other: string): string {
  if (first && other && first !== other) return `First night: ${first}\nOther nights: ${other}`;
  return first || other;
}

/** Reads the bracketed setup note on an ability, e.g. "[+1 Outsider]". */
function setupEffect(ability: string): SetupEffect | null {
  const match = /\[([+-]\d) outsiders?\]/i.exec(ability);
  if (!match) return null;
  const delta = Number(match[1]);
  return {
    type: 'countDelta',
    hostChoosable: false,
    params: { targetTeam: 'outsider', min: delta, max: delta, offsetTeam: 'townsfolk' },
  };
}

/**
 * Reads the standard script file format (a JSON array of character ids and/or
 * full character definitions, with an optional `_meta` entry) as exported by
 * the official script tool and community script sites. Throws with a readable
 * message if it isn't one.
 */
export function parseScriptFile(input: unknown, catalog: { id: string; name: string; abilityText: string }[]): ParsedScriptFile {
  if (!Array.isArray(input)) {
    throw new Error('That is not a script file. It should be a JSON list of characters.');
  }
  if (input.length > MAX_ENTRIES) {
    throw new Error(`That script has too many entries (max ${MAX_ENTRIES}).`);
  }

  const catalogByKey = new Map(catalog.map((r) => [normalizeRoleKey(r.name), r]));
  const catalogRoleIds = new Set<string>();
  const homebrew = new Map<string, ImportedRole>();
  const skipped = new Set<string>();
  let name: string | null = null;

  for (const entry of input as unknown[]) {
    const fields = (typeof entry === 'object' && entry !== null ? entry : { id: entry }) as Record<string, unknown>;
    const id = text(fields.id, 100);
    if (id === '_meta') {
      name = text(fields.name, 60) || null;
      continue;
    }

    const roleName = text(fields.name, 40);
    const team = text(fields.team, 20).toLowerCase();
    const abilityText = text(fields.ability, 1000);

    // An official id settles it. A shared name alone doesn't: homebrew can reuse
    // an official name, so a fully defined character keeps its own ability.
    const namesake = catalogByKey.get(normalizeRoleKey(roleName));
    const isOwnVersion =
      TEAMS.includes(team) &&
      abilityText !== '' &&
      normalizeRoleKey(abilityText) !== normalizeRoleKey(namesake?.abilityText ?? '');
    const official = catalogByKey.get(normalizeRoleKey(id)) ?? (isOwnVersion ? undefined : namesake);
    if (official) {
      catalogRoleIds.add(official.id);
      continue;
    }

    if (!roleName || !abilityText || !TEAMS.includes(team)) {
      skipped.add(roleName || id || 'unnamed entry');
      continue;
    }
    homebrew.set(normalizeRoleKey(roleName) || roleName, {
      name: roleName,
      team: team as Team,
      abilityText,
      firstNightOrder: nightOrder(fields.firstNight),
      otherNightOrder: nightOrder(fields.otherNight),
      reminderText: reminder(text(fields.firstNightReminder, 1000), text(fields.otherNightReminder, 1000)),
      iconUrl: iconUrl(fields.image),
      setupEffect: setupEffect(abilityText),
    });
  }

  return { name, catalogRoleIds: [...catalogRoleIds], homebrew: [...homebrew.values()], skipped: [...skipped] };
}
