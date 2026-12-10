import { describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { ACTION_ICONS, IconButton } from "../src/index.ts";

// IconButton is a pure function component: calling it yields a <Button> element whose props we inspect (no DOM).
function render(props: Parameters<typeof IconButton>[0]) {
  const el = IconButton(props) as ReactElement<Record<string, unknown> & { children: unknown[] }>;
  return el.props;
}

describe("IconButton", () => {
  test("icon-only: aria-label and title carry the label, no visible text, icon size, 44px target", () => {
    const p = render({ icon: ACTION_ICONS.edit.icon, label: "Edit" });
    expect(p["aria-label"]).toBe("Edit");
    expect(p.title).toBe("Edit");
    expect(p.size).toBe("icon");
    const [icon, text] = p.children as [ReactElement<Record<string, unknown>>, unknown];
    expect(icon.props["aria-hidden"]).toBe("true");
    expect(icon.props.size).toBe(18);
    expect(text).toBeNull();
  });

  test("showLabel renders the short text next to the icon with default size", () => {
    const p = render({ icon: ACTION_ICONS.withdraw.icon, label: "Withdraw", showLabel: true });
    expect(p["aria-label"]).toBe("Withdraw");
    expect(p.size).toBe("default");
    expect((p.children as unknown[])[1]).toBe("Withdraw");
  });

  test("passes aria-pressed, disabled and data-testid through", () => {
    const p = render({
      icon: ACTION_ICONS.hide.icon,
      label: "Hide",
      "aria-pressed": true,
      disabled: true,
      "data-testid": "x-1",
    } as Parameters<typeof IconButton>[0]);
    expect(p["aria-pressed"]).toBe(true);
    expect(p.disabled).toBe(true);
    expect(p["data-testid"]).toBe("x-1");
  });

  test("every ACTION_ICONS entry has an icon and a non-empty label", () => {
    for (const [name, entry] of Object.entries(ACTION_ICONS)) {
      expect(entry.icon, name).toBeDefined();
      expect(entry.label.length, name).toBeGreaterThan(0);
    }
  });
});
