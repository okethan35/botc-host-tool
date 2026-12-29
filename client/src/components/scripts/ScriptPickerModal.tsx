import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { summarizeScript } from 'shared';
import type { Role, Script } from 'shared';
import {
  fetchPresetScripts,
  fetchRoleCatalog,
  fetchScriptByCode,
  loadMyScripts,
  rememberScript,
} from '../../lib/scripts';
import type { SavedScriptRef } from '../../lib/scripts';
import { ScriptUpload } from './ScriptUpload';
import { Modal } from '../shared/Modal';
import { Button } from '../shared/Button';

interface ScriptPickerModalProps {
  open: boolean;
  onClose: () => void;
  onPick: (scriptId: string) => void;
  busy?: boolean;
}

/** Chooses which script a new game is dealt from: preset, saved, or by code. */
export function ScriptPickerModal({ open, onClose, onPick, busy = false }: ScriptPickerModalProps) {
  const navigate = useNavigate();
  const [presets, setPresets] = useState<Script[]>([]);
  const [catalog, setCatalog] = useState<Role[]>([]);
  const [mine, setMine] = useState<SavedScriptRef[]>([]);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [{ scripts }, { roles }] = await Promise.all([fetchPresetScripts(), fetchRoleCatalog()]);
        if (cancelled) return;
        setPresets(scripts);
        setCatalog(roles);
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
  }, [open]);

  function describe(script: Script): string {
    const roles = catalog.filter((r) => script.roleIds.includes(r.id));
    const s = summarizeScript(roles);
    const range = s.minPlayers && s.maxPlayers ? `${s.minPlayers}-${s.maxPlayers} players` : 'incomplete';
    return `${script.roleIds.length} roles · ${range}`;
  }

  async function pickByCode() {
    const trimmed = code.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const { script } = await fetchScriptByCode(trimmed);
      rememberScript({ code: script.code!, name: script.name });
      onPick(script.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function pickSaved(ref: SavedScriptRef) {
    setError(null);
    try {
      const { script } = await fetchScriptByCode(ref.code);
      onPick(script.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Choose a script">
      <div className="flex flex-col gap-5">
        {error ? <p className="text-sm text-evil">{error}</p> : null}
        {loading ? <p className="text-sm text-ink/70">Loading…</p> : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/65">Official</h3>
          <ul className="flex flex-col gap-2">
            {presets.map((script) => (
              <li key={script.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(script.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-ink/25 bg-paper/60 px-3 py-2 text-left hover:border-neutral disabled:opacity-50"
                >
                  <span className="font-medium text-ink">{script.name}</span>
                  <span className="text-xs text-ink/65">{describe(script)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {mine.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/65">My saved scripts</h3>
            <ul className="flex flex-col gap-2">
              {mine.map((ref) => (
                <li key={ref.code}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void pickSaved(ref)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-ink/25 bg-paper/60 px-3 py-2 text-left hover:border-neutral disabled:opacity-50"
                  >
                    <span className="font-medium text-ink">{ref.name}</span>
                    <span className="font-mono text-xs text-ink/65">{ref.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/65">Use a script code</h3>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void pickByCode();
            }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. K7QM2P"
              className="min-w-0 flex-1 rounded-lg border border-ink/30 bg-paper px-3 py-2 font-mono uppercase text-ink placeholder:text-ink/40 focus:border-neutral focus:outline-none"
            />
            <Button type="submit" variant="secondary" disabled={busy}>
              Use
            </Button>
          </form>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/65">Upload a script</h3>
          <ScriptUpload onImported={(script, skipped) => navigate(`/scripts/${script.code}`, { state: { skipped } })} />
        </section>

        <div className="border-t border-ink/20 pt-3">
          <Button variant="ghost" className="text-xs" onClick={() => navigate('/scripts')}>
            Build or manage scripts →
          </Button>
        </div>
      </div>
    </Modal>
  );
}
