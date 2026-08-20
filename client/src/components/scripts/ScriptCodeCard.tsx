import { useEffect, useState } from 'react';

interface ScriptCodeCardProps {
  code: string;
}

/**
 * The share code, presented as the takeaway it actually is - a host needs to
 * write this down or send it on, so it gets the same weight the in-game join
 * code gets rather than a caption in the header.
 */
export function ScriptCodeCard({ code }: ScriptCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  // Reset the confirmation if the code changes (e.g. saving a copy).
  useEffect(() => {
    setCopied(false);
    setFailed(false);
  }, [code]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      // Unavailable over plain HTTP on a LAN address, which is exactly how a
      // host might reach this from their phone - so failure is expected here.
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="rounded-xl border-2 border-gold/60 bg-gold/10 p-4 text-center shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/70">Script code</p>

      <p className="mt-2 select-all font-mono text-3xl font-bold tracking-[0.25em] text-ink">{code}</p>

      <button
        type="button"
        onClick={() => void copy()}
        className="mt-3 w-full rounded-lg border border-gold/50 bg-gold/20 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-gold/30"
      >
        {copied ? 'Copied' : 'Copy code'}
      </button>

      <p className="mt-2 text-[11px] leading-snug text-ink/70">
        {failed
          ? 'Copying is blocked here - select the code above instead.'
          : 'Use this to load the script on another device, or share it with another host.'}
      </p>
    </div>
  );
}
