import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { polarToCartesian } from 'shared';

export interface RingSeat {
  id: string;
  seatPosition: number;
}

interface RingLayoutProps<T extends RingSeat> {
  players: T[];
  totalSeats: number;
  renderSeat: (player: T, index: number) => ReactNode;
  /** Tallest a rendered seat gets (px), so neighbors never cover each other. */
  seatHeight?: number;
}

const SEAT_WIDTH = 96; // Seat's w-24
const SEAT_GAP = 4;
const MIN_RADIUS = 150;
/** Shrink to fit narrow screens, but stop while names are still legible and scroll instead. */
const MIN_SCALE = 0.7;
/** Height to width of the oval used when a circle would have to shrink too far. */
const OVAL_ASPECT = 1.6;

/** Smallest horizontal radius at which no two seats overlap, for a ring `aspect` times as tall as wide. */
function minRadius(totalSeats: number, width: number, height: number, aspect: number): number {
  const spots = Array.from({ length: totalSeats }, (_, i) => polarToCartesian(i, totalSeats, 1));
  let radius = 0;
  spots.forEach((a, i) => {
    for (const b of spots.slice(i + 1)) {
      // Two seats are clear of each other once either axis separates them.
      radius = Math.max(radius, Math.min(width / Math.abs(a.x - b.x), height / (aspect * Math.abs(a.y - b.y))));
    }
  });
  return radius;
}

/**
 * Pure/presentational ring layout: positions seats in a circle via
 * shared/src/ring-geometry.ts (seat 0 at top, clockwise). Used by the live
 * grimoire's Ring tab and the seat-order editor's live preview - only
 * `renderSeat` differs between them. The server-generated PDF renders its
 * own ring independently (see server/src/services/pdf.ts) since it isn't
 * React, but shares this same `polarToCartesian` geometry function.
 *
 * The ring is as big as it takes for no two seats to overlap. Where that circle
 * is too wide (a phone with a big table) it becomes a tall oval instead.
 *
 * Seats are keyed by player `id`, not `seatPosition` - keying by position
 * would make React reuse a slot's DOM node for whichever player now sits
 * there instead of moving that player's own node, which both breaks the
 * "this player's tile flies to its new spot" animation and is the wrong
 * mental model (the player moved, the slot didn't). The `transform`
 * transition below is what actually produces that flying motion whenever a
 * seat's computed position changes for any reason - reorder via drag,
 * reorder via the seating tab's arrow buttons, or a role/roster update.
 */
export function RingLayout<T extends RingSeat>({
  players,
  totalSeats,
  renderSeat,
  seatHeight = 111,
}: RingLayoutProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(Infinity);
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => setAvailable(container.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const cellWidth = SEAT_WIDTH + SEAT_GAP;
  const cellHeight = seatHeight + SEAT_GAP;
  const circleRadius = Math.max(MIN_RADIUS, minRadius(totalSeats, cellWidth, cellHeight, 1));
  const circleFits = available / (circleRadius * 2 + cellWidth) >= MIN_SCALE;
  const radiusX = circleFits ? circleRadius : minRadius(totalSeats, cellWidth, cellHeight, OVAL_ASPECT);
  const radiusY = circleFits ? circleRadius : radiusX * OVAL_ASPECT;
  const width = radiusX * 2 + cellWidth;
  const height = radiusY * 2 + cellHeight;
  const scale = Math.min(1, Math.max(MIN_SCALE, available / width));

  // Sorted by a stable key (id), NOT seatPosition: visual position comes
  // entirely from the `transform` below, so DOM order doesn't need to match
  // seat order. If it did, React would physically move nodes in the DOM
  // every time seats reorder, and that move landing in the same commit as
  // the transform change is enough to make some browsers skip the CSS
  // transition instead of animating it - sorting by id keeps DOM order
  // stable so only `transform` ever changes, which is what actually
  // animates reliably.
  const seated = [...players].sort((a, b) => a.id.localeCompare(b.id));

  return (
    <div ref={containerRef} className="w-full overflow-x-auto">
      <div
        className="mx-auto overflow-hidden"
        style={{ width: width * scale, height: height * scale }}
      >
        <div
          className="relative origin-top-left"
          style={{ width, height, transform: `scale(${scale})` }}
        >
          <div
            className="absolute rounded-full border-2 border-dashed border-gold/50"
            style={{
              left: width / 2 - radiusX,
              top: height / 2 - radiusY,
              width: radiusX * 2,
              height: radiusY * 2,
            }}
          />
          {seated.map((player, index) => {
            const { x, y } = polarToCartesian(player.seatPosition, totalSeats, 1);
            return (
              <div
                key={player.id}
                className="absolute transition-transform duration-300 ease-in-out"
                style={{
                  transform: `translate(${width / 2 + x * radiusX}px, ${height / 2 + y * radiusY}px) translate(-50%, -50%)`,
                }}
              >
                {renderSeat(player, index)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
