// One short message handed from one guest screen to the next (C3 -> C4: "Order sent"), kept in this tab only.
const KEY = "guest.flash";

export function setFlash(message: string): void {
  try {
    sessionStorage.setItem(KEY, message);
  } catch {
    // Private mode without storage: the message is only a courtesy.
  }
}

export function takeFlash(): string | null {
  try {
    const message = sessionStorage.getItem(KEY);
    if (message !== null) sessionStorage.removeItem(KEY);
    return message;
  } catch {
    return null;
  }
}
