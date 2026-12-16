// Default avatar (FR4.2): a round badge with the first letters of the display name on a background colour that is
// stable for that name. Shared by the web (drawing) and the tests.

/** Up to two initials: first letter of the first and of the last word, upper-cased; "?" for an empty name. */
export function avatarInitials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return "?";
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const letters = [first, last].flatMap((w) => (w ? [Array.from(w)[0] ?? ""] : []));
  return letters.join("").toLocaleUpperCase();
}

/** Background colours with enough contrast for white text. */
export const AVATAR_COLORS = [
  "#b45309",
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#be123c",
  "#4d7c0f",
  "#c2410c",
  "#0e7490",
] as const;

/** The same name always gives the same colour (a small string hash over the trimmed, lower-cased name). */
export function avatarColor(displayName: string): string {
  const key = displayName.trim().toLocaleLowerCase();
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}
