interface ErrorBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-lg border border-evil/40 bg-evil/10 px-3 py-2 text-sm text-evil"
    >
      <span>{message}</span>
      <button type="button" onClick={onDismiss} className="shrink-0 rounded px-2 py-0.5 hover:bg-evil/15">
        Dismiss
      </button>
    </div>
  );
}
