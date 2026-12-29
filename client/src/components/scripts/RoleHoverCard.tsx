import { useEffect, useState } from 'react';
import type { Role } from 'shared';
import { RoleIcon } from '../shared/RoleIcon';

export interface HoveredRole {
  role: Role;
  /** Viewport coords the hover started at, so the card can show immediately. */
  x: number;
  y: number;
}

interface RoleHoverCardProps {
  hovered: HoveredRole | null;
}

const CARD_WIDTH = 300;
const CURSOR_OFFSET = 16;

function nightSummary(role: Role): string {
  const first = role.firstNightOrder !== null;
  const other = role.otherNightOrder !== null;
  if (first && other) return 'Wakes every night';
  if (first) return 'Wakes on the first night';
  if (other) return 'Wakes on nights after the first';
  return 'Never wakes at night';
}

/**
 * Floating role summary that tracks the cursor while a role chip is hovered.
 * Rendered as a single fixed-position card driven by pointer coordinates
 * rather than one popover per chip, so 138 chips don't each carry a listener
 * stack. Flips across the cursor near the viewport edges so it never
 * overflows off-screen.
 */
export function RoleHoverCard({ hovered }: RoleHoverCardProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!hovered) {
      setPos(null);
      return;
    }
    // Seed from where the hover began - waiting for the next pointermove
    // would leave the card invisible for anyone who stops moving on hover.
    setPos({ x: hovered.x, y: hovered.y });

    function onMove(e: PointerEvent) {
      setPos({ x: e.clientX, y: e.clientY });
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [hovered]);

  if (!hovered || !pos) return null;
  const { role } = hovered;

  // Keep the card inside the viewport: flip left/up when close to an edge.
  const flipX = pos.x + CURSOR_OFFSET + CARD_WIDTH > window.innerWidth;
  const left = flipX ? pos.x - CURSOR_OFFSET - CARD_WIDTH : pos.x + CURSOR_OFFSET;
  const flipY = pos.y > window.innerHeight * 0.6;
  const top = flipY ? undefined : pos.y + CURSOR_OFFSET;
  const bottom = flipY ? window.innerHeight - pos.y + CURSOR_OFFSET : undefined;

  return (
    <div
      role="tooltip"
      aria-live="polite"
      style={{ left, top, bottom, width: CARD_WIDTH }}
      className="pointer-events-none fixed z-50 rounded-xl border border-gold/50 bg-paper-panel p-3 shadow-xl"
    >
      <div className="flex items-center gap-2">
        <RoleIcon roleName={role.name} iconUrl={role.iconUrl} size={36} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{role.name}</p>
          <p className="text-[11px] uppercase tracking-wide text-ink/60">
            {role.team} · {nightSummary(role)}
          </p>
        </div>
      </div>

      <p className="mt-2 text-sm leading-snug text-ink">{role.abilityText}</p>

      {role.faqText ? (
        <p className="mt-2 border-t border-ink/20 pt-2 text-xs leading-snug text-ink/75">{role.faqText}</p>
      ) : null}

      {role.setupEffect ? (
        <p className="mt-2 text-xs font-medium text-neutral">Changes the role counts at setup.</p>
      ) : null}
    </div>
  );
}
