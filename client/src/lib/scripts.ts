import type { Role, Script, ScriptSummary } from 'shared';

const API_BASE = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:4000';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function fetchRoleCatalog(): Promise<{ roles: Role[] }> {
  return request<{ roles: Role[] }>('/roles');
}

export function fetchPresetScripts(): Promise<{ scripts: Script[] }> {
  return request<{ scripts: Script[] }>('/scripts');
}

export function fetchScriptByCode(code: string): Promise<{ script: Script }> {
  return request<{ script: Script }>(`/scripts/${encodeURIComponent(code.toUpperCase())}`);
}

export function createScript(
  name: string,
  roleIds: string[],
): Promise<{ script: Script; ownerToken: string; summary: ScriptSummary }> {
  return request('/scripts', { method: 'POST', body: JSON.stringify({ name, roleIds }) });
}

export function updateScript(
  code: string,
  ownerToken: string,
  name: string,
  roleIds: string[],
): Promise<{ script: Script; summary: ScriptSummary }> {
  return request(`/scripts/${encodeURIComponent(code.toUpperCase())}`, {
    method: 'PUT',
    body: JSON.stringify({ ownerToken, name, roleIds }),
  });
}

/** Saves an uploaded script file; `skipped` names the characters it couldn't use. */
export function importScript(
  script: unknown,
  fallbackName: string,
): Promise<{ script: Script; ownerToken: string; skipped: string[] }> {
  return request('/scripts/import', { method: 'POST', body: JSON.stringify({ script, fallbackName }) });
}

// ---------------------------------------------------------------------------
// "My scripts" - a local index of scripts this browser saved or opened.
// The scripts themselves live server-side; this only records which codes to
// list, plus the ownerToken that permits overwriting in place.
// ---------------------------------------------------------------------------

export interface SavedScriptRef {
  code: string;
  name: string;
  /** Present only for scripts saved from this browser; without it, edits fork a copy. */
  ownerToken?: string;
}

const INDEX_KEY = 'botc:myScripts';

export function loadMyScripts(): SavedScriptRef[] {
  const raw = localStorage.getItem(INDEX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as SavedScriptRef[];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s?.code === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds or updates an entry, keyed by code. Newest first. */
export function rememberScript(ref: SavedScriptRef): void {
  const existing = loadMyScripts().filter((s) => s.code !== ref.code);
  // Never downgrade a known ownerToken to undefined by re-opening via code.
  const prior = loadMyScripts().find((s) => s.code === ref.code);
  const merged = { ...ref, ownerToken: ref.ownerToken ?? prior?.ownerToken };
  localStorage.setItem(INDEX_KEY, JSON.stringify([merged, ...existing].slice(0, 50)));
}

export function forgetScript(code: string): void {
  localStorage.setItem(INDEX_KEY, JSON.stringify(loadMyScripts().filter((s) => s.code !== code)));
}
