import { useState } from 'react';
import { getRoleIconPath } from 'shared';

interface RoleIconProps {
  roleName: string;
  /** From an uploaded script, for characters without a built-in icon. */
  iconUrl?: string | null;
  size?: number;
  className?: string;
}

/** Renders nothing if no icon is mapped for this role (e.g. future non-TB scripts) - never a broken-image box. */
export function RoleIcon({ roleName, iconUrl, size = 32, className = '' }: RoleIconProps) {
  const path = getRoleIconPath(roleName) ?? iconUrl;
  // Uploaded icons live on someone else's server and may be gone.
  const [failedPath, setFailedPath] = useState<string | null>(null);
  if (!path || path === failedPath) return null;

  return (
    <img
      src={path}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailedPath(path)}
      className={`shrink-0 rounded-full border border-gold/40 bg-paper-deep object-cover ${className}`}
    />
  );
}
