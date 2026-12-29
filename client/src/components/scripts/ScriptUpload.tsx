import { useState } from 'react';
import type { Script } from 'shared';
import { importScript, rememberScript } from '../../lib/scripts';

interface ScriptUploadProps {
  onImported: (script: Script, skipped: string[]) => void;
}

/** Picks a script .json (official script tool, botcscripts.com, etc.) and saves it as a custom script. */
export function ScriptUpload({ onImported }: ScriptUploadProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      let contents: unknown;
      try {
        // file.text() keeps a leading byte-order mark, which JSON.parse rejects.
        contents = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
      } catch {
        throw new Error("That file isn't valid JSON. Export the script as JSON and try again.");
      }
      const { script, ownerToken, skipped } = await importScript(contents, file.name.replace(/\.[^.]+$/, ''));
      rememberScript({ code: script.code!, name: script.name, ownerToken });
      onImported(script, skipped);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-sm text-ink/80">
        {busy ? 'Uploading…' : 'Script file (.json)'}
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // so picking the same file again still fires
            if (file) void upload(file);
          }}
          className="w-full text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-gold/50 file:bg-gold/15 file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-gold/25"
        />
      </label>
      {error ? <p className="text-sm text-evil">{error}</p> : null}
    </div>
  );
}
