// The QR link is shown on the staff screen only; it is kept in sessionStorage (this tab), never in the URL.
export interface StoredJoin {
  joinUrl: string;
  /** Absent in entries saved before the short code existed; such an entry is replaced by a new code. */
  shortCode?: string;
  expiresAt: string;
}

const key = (sessionId: string) => `join:${sessionId}`;

export function saveJoin(sessionId: string, join: StoredJoin): void {
  sessionStorage.setItem(key(sessionId), JSON.stringify(join));
}

export function loadJoin(sessionId: string): StoredJoin | null {
  const raw = sessionStorage.getItem(key(sessionId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredJoin;
  } catch {
    return null;
  }
}

// Guest side: which session this phone joined (the cookie itself is HttpOnly).
const GUEST_KEY = "guest.session";
export interface GuestSessionInfo {
  sessionId: string;
  label: string;
  /** This device's "Guest N" label (BR20.7); lost labels only cost the "You" marker, never access. */
  deviceLabel?: string;
}

export function saveGuestSession(info: GuestSessionInfo): void {
  localStorage.setItem(GUEST_KEY, JSON.stringify(info));
}

export function loadGuestSession(): GuestSessionInfo | null {
  const raw = localStorage.getItem(GUEST_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GuestSessionInfo;
  } catch {
    return null;
  }
}

export function clearGuestSession(): void {
  localStorage.removeItem(GUEST_KEY);
}
