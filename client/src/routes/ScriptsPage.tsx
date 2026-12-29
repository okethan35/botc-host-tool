import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { Role, Script } from 'shared';
import {
  createScript,
  fetchPresetScripts,
  fetchRoleCatalog,
  fetchScriptByCode,
  forgetScript,
  loadMyScripts,
  rememberScript,
  updateScript,
} from '../lib/scripts';
import type { SavedScriptRef } from '../lib/scripts';
import { ScriptBuilder } from '../components/scripts/ScriptBuilder';
import { ScriptSummaryPanel } from '../components/scripts/ScriptSummaryPanel';
import { ScriptUpload } from '../components/scripts/ScriptUpload';
import { ScriptCodeCard } from '../components/scripts/ScriptCodeCard';
import { Button } from '../components/shared/Button';
import { Card } from '../components/shared/Card';
import { TextField } from '../components/shared/TextField';

/** URL segment standing in for "an unsaved script", never a real code. */
const NEW_SCRIPT_PATH = 'new';

/**
 * Script library + builder. `/scripts` lists presets and locally-known saved
 * scripts; `/scripts/:code` opens one for editing (or viewing, for presets).
 */
export function ScriptsPage() {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  /** Set when we got here by uploading a file: characters it couldn't use. */
  const skipped = (location.state as { skipped?: string[] } | null)?.skipped;

  const [catalog, setCatalog] = useState<Role[]>([]);
  const [presets, setPresets] = useState<Script[]>([]);
  const [mine, setMine] = useState<SavedScriptRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editor state - only meaningful once a script is open or being created.
  const [name, setName] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openScript, setOpenScript] = useState<Script | null>(null);
  /** Homebrew roles from the open script; kept while editing so they can be re-added. */
  const [customRoles, setCustomRoles] = useState<Role[]>([]);
  const [ownerToken, setOwnerToken] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [loadCode, setLoadCode] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ roles }, { scripts }] = await Promise.all([fetchRoleCatalog(), fetchPresetScripts()]);
        if (cancelled) return;
        setCatalog(roles);
        setPresets(scripts);
        setMine(loadMyScripts());
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Open the script named in the URL. `/scripts/new` is a sentinel, not a
  // code - it must not trigger a lookup, and must not clobber a selection
  // startFrom() just seeded (e.g. "customize this preset").
  useEffect(() => {
    if (code === NEW_SCRIPT_PATH) return;
    if (!code) {
      setOpenScript(null);
      setCustomRoles([]);
      setSelectedIds(new Set());
      setName('');
      setOwnerToken(undefined);
      setSavedCode(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setError(null);
      try {
        const { script } = await fetchScriptByCode(code);
        if (cancelled) return;
        setOpenScript(script);
        setCustomRoles(script.customRoles);
        setMine(loadMyScripts());
        setName(script.name);
        setSelectedIds(new Set(script.roleIds));
        setSavedCode(script.code);
        setOwnerToken(loadMyScripts().find((s) => s.code === script.code)?.ownerToken);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const availableRoles = useMemo(() => [...catalog, ...customRoles], [catalog, customRoles]);
  const selectedRoles = useMemo(
    () => availableRoles.filter((r) => selectedIds.has(r.id)),
    [availableRoles, selectedIds],
  );

  const toggle = useCallback((roleId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(roleId)) next.delete(roleId);
      else next.add(roleId);
      return next;
    });
  }, []);

  const bulk = useCallback((roleIds: string[], selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of roleIds) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  function startFrom(script: Script | null) {
    setOpenScript(null);
    setCustomRoles([]);
    setSavedCode(null);
    setOwnerToken(undefined);
    setName(script ? `${script.name} (copy)` : '');
    setSelectedIds(new Set(script?.roleIds ?? []));
    setError(null);
    navigate(`/scripts/${NEW_SCRIPT_PATH}`);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const roleIds = [...selectedIds];
      const canEditInPlace = savedCode && ownerToken && openScript && !openScript.isPreset;

      if (canEditInPlace) {
        const { script } = await updateScript(savedCode, ownerToken, name, roleIds);
        rememberScript({ code: script.code!, name: script.name, ownerToken });
        setMine(loadMyScripts());
        setOpenScript(script);
      } else {
        const { script, ownerToken: token } = await createScript(name, roleIds);
        rememberScript({ code: script.code!, name: script.name, ownerToken: token });
        setMine(loadMyScripts());
        setOwnerToken(token);
        setSavedCode(script.code);
        setOpenScript(script);
        navigate(`/scripts/${script.code}`, { replace: true });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadByCode() {
    const trimmed = loadCode.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const { script } = await fetchScriptByCode(trimmed);
      rememberScript({ code: script.code!, name: script.name });
      setMine(loadMyScripts());
      setLoadCode('');
      navigate(`/scripts/${script.code}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) {
    return <p className="p-8 text-center text-sm text-ink/70">Loading roles…</p>;
  }

  const isEditing = Boolean(code);
  const isPreset = openScript?.isPreset ?? false;

  // ---- Library view -------------------------------------------------------
  if (!isEditing) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-ink">Scripts</h1>
          <Button onClick={() => startFrom(null)}>New script</Button>
        </div>
        {error ? <p className="text-sm text-evil">{error}</p> : null}

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Official</h2>
          <ul className="grid gap-2 sm:grid-cols-3">
            {presets.map((script) => (
              <li key={script.id}>
                <Card className="flex h-full flex-col gap-2">
                  <span className="font-medium text-ink">{script.name}</span>
                  <span className="text-xs text-ink/65">{script.roleIds.length} roles</span>
                  <div className="mt-auto flex gap-2 pt-2">
                    <Button variant="secondary" className="text-xs" onClick={() => startFrom(script)}>
                      Customize
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">My saved scripts</h2>
          {mine.length === 0 ? (
            <p className="text-sm text-ink/70">
              None yet. Build one and save it - you&apos;ll get a code to reuse it later or share it.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {mine.map((ref) => (
                <li
                  key={ref.code}
                  className="flex items-center justify-between gap-3 rounded-lg border border-ink/25 bg-paper-panel/60 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/scripts/${ref.code}`)}
                    className="flex flex-col text-left"
                  >
                    <span className="font-medium text-ink">{ref.name}</span>
                    <span className="font-mono text-xs text-ink/65">
                      {ref.code}
                      {ref.ownerToken ? '' : ' (view only)'}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    className="text-xs"
                    onClick={() => {
                      forgetScript(ref.code);
                      setMine(loadMyScripts());
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Upload a script</h2>
          <p className="text-sm text-ink/70">
            Use the JSON file from the official script tool or a site like botcscripts.com. Homebrew characters work too.
          </p>
          <ScriptUpload onImported={(script, skipped) => navigate(`/scripts/${script.code}`, { state: { skipped } })} />
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Load by code</h2>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void handleLoadByCode();
            }}
          >
            <TextField
              label="Script code"
              placeholder="e.g. K7QM2P"
              value={loadCode}
              onChange={(e) => setLoadCode(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <Button type="submit" variant="secondary">
              Load
            </Button>
          </form>
        </section>
      </div>
    );
  }

  // ---- Builder view -------------------------------------------------------
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" className="text-xs" onClick={() => navigate('/scripts')}>
          ← All scripts
        </Button>
        {isPreset ? <span className="text-xs uppercase tracking-wide text-ink/60">Official script</span> : null}
      </div>

      {isPreset ? (
        <p className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-ink/80">
          This is an official script and can&apos;t be edited. Use <strong>Save as new script</strong> to
          make your own version.
        </p>
      ) : null}
      {error ? <p className="text-sm text-evil">{error}</p> : null}
      {skipped ? (
        <div className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-ink/80">
          <p>Script uploaded and saved. Pick it under &quot;My saved scripts&quot; when you create a game.</p>
          {skipped.length > 0 ? (
            <p className="mt-1">
              Left out, because this app can&apos;t deal them: <strong>{skipped.join(', ')}</strong>. Travellers, Fabled
              and Loric aren&apos;t supported, so run those by hand.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* On a phone the code and totals come before the long role list, and Save stays in reach. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_18rem]">
        <div className="flex flex-col gap-4">
          <TextField
            label="Script name"
            placeholder="My custom script"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <ScriptBuilder
            roles={availableRoles}
            selectedIds={selectedIds}
            onToggle={toggle}
            onBulk={bulk}
          />
        </div>

        <aside className="contents lg:sticky lg:top-4 lg:flex lg:flex-col lg:gap-4 lg:self-start">
          <div className="order-first flex flex-col gap-4 lg:order-none">
            {savedCode ? <ScriptCodeCard code={savedCode} /> : null}
            <Card>
              <ScriptSummaryPanel selectedRoles={selectedRoles} />
            </Card>
          </div>
          <Button className="sticky bottom-3 z-10 py-3 shadow-lg disabled:bg-[#c3a4ea] lg:static lg:py-2 lg:shadow-none" onClick={() => void handleSave()} disabled={saving || selectedIds.size === 0}>
            {saving
              ? 'Saving…'
              : savedCode && ownerToken && !isPreset
                ? 'Save changes'
                : 'Save as new script'}
          </Button>
        </aside>
      </div>
    </div>
  );
}
