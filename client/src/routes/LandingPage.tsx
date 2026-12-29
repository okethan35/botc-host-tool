import { useState } from 'react';
import { useNavigate } from 'react-router';
import { createGame } from '../lib/api';
import { saveSession } from '../lib/session';
import { Button } from '../components/shared/Button';
import { Card } from '../components/shared/Card';
import { ScriptPickerModal } from '../components/scripts/ScriptPickerModal';

export function LandingPage() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(scriptId: string) {
    setCreating(true);
    setError(null);
    try {
      const { gameId, hostToken } = await createGame(scriptId);
      saveSession({ role: 'host', gameId, hostToken });
      navigate(`/host/${gameId}`);
    } catch (err) {
      setError((err as Error).message);
      setPickerOpen(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-6 p-8 text-center">
      <div>
        <h1 className="text-3xl font-bold text-ink">Blood on the Clocktower</h1>
        <p className="mt-1 text-lg text-neutral">Host Companion</p>
      </div>
      <p className="text-sm text-ink/70">
        A host-facing tool for running games in person - tracks roles, seating, and phase state live, and produces a
        printable grimoire reference.
      </p>
      <div className="flex flex-col items-center gap-3">
        <Card className="flex w-full flex-col items-center gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Storyteller</h2>
          <Button onClick={() => setPickerOpen(true)} disabled={creating}>
            {creating ? 'Creating…' : 'Create a game'}
          </Button>
          <button
            type="button"
            onClick={() => navigate('/scripts')}
            className="px-2 py-2.5 text-sm text-neutral underline underline-offset-2 hover:text-ink"
          >
            Build a custom script
          </button>
          {error ? <p className="text-sm text-evil">{error}</p> : null}
        </Card>
        <Card className="flex w-full flex-col items-center gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Player</h2>
          <Button variant="secondary" onClick={() => navigate('/join')}>
            Join a game
          </Button>
        </Card>
      </div>

      <ScriptPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(scriptId) => void handleCreate(scriptId)}
        busy={creating}
      />
    </div>
  );
}
