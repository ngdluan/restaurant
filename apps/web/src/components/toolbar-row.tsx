import type * as React from "react";

/**
 * The one-line toolbar of an admin screen for panels that have no search box (tab list on the left, action on the
 * right). Same classes as the toolbar inside `QueryTable`, so every screen lines up.
 */
export function ToolbarRow({ lead, children }: { lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-slot="toolbar">
      {lead}
      {children}
    </div>
  );
}
