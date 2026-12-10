/** BR22.8: "Cancel requested (N)" while a session has N pending requests; nothing at 0. */
export function cancelBadgeText(count: number): string {
  return `Cancel requested (${count})`;
}
