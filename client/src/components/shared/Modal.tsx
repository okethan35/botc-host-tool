import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  /** Leave out for a modal that must be answered: no close button, backdrop or Escape. */
  onClose?: () => void;
  title?: string;
  /** Fully opaque backdrop instead of translucent - for content shown to
   * onlookers (game code, claim QR) where anything bleeding through from
   * the host's own screen behind it (e.g. roles) would defeat the point. */
  opaque?: boolean;
  children: ReactNode;
}

/** Open modals, bottom to top, so Escape only closes the topmost one. */
const openModals: symbol[] = [];

export function Modal({ open, onClose, title, opaque = false, children }: ModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const self = Symbol('modal');
    openModals.push(self);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && openModals[openModals.length - 1] === self) onCloseRef.current?.();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openModals.splice(openModals.indexOf(self), 1);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${opaque ? 'bg-black' : 'bg-black/60'}`}
      onClick={(e) => {
        // A modal can be nested in another one's tree: only this backdrop counts.
        e.stopPropagation();
        onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full text-left max-w-lg overflow-y-auto rounded-xl border border-ink/40 bg-paper-panel p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="min-w-0 break-words text-lg font-semibold text-ink">{title}</h2> : <span />}
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-2 py-1 text-ink/70 hover:bg-paper-deep hover:text-ink"
              aria-label="Close"
            >
              ✕
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
