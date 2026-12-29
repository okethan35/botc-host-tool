import { Link } from 'react-router';

/**
 * Persistent purple masthead - the "general app chrome / layout shell" the
 * product spec calls out as purple. Page-specific headers (game code, phase,
 * etc.) still live inside each route's own content area below this.
 *
 * The masthead doubles as the way home: it's on every route, so there's always
 * a way back to the landing page without relying on browser navigation.
 */
export function TopBar() {
  return (
    <header className="border-b border-gold/30 bg-chrome">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2">
        <Link
          to="/"
          aria-label="Go to the home screen"
          className="flex items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light/70"
        >
          <span className="text-lg leading-none text-gold-light" aria-hidden>
            ⏱
          </span>
          <span className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-cream">
            Blood on the Clocktower
          </span>
          <span className="hidden text-xs uppercase tracking-widest text-cream/60 sm:inline">
            - Host Companion
          </span>
        </Link>

        <Link
          to="/"
          className="shrink-0 rounded-md border border-gold/40 px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-cream/85 transition-colors hover:bg-gold/20 hover:text-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light/70"
        >
          Home
        </Link>
      </div>
    </header>
  );
}
