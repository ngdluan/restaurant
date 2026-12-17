import { describe, expect, test } from "bun:test";
import type { ReactElement, ReactNode } from "react";
import { ContrastWarning, Dialog, describedBy, errorId, Field } from "../src/field.tsx";

/** Flatten a React element tree by calling function components, without a DOM. */
function expand(node: ReactNode): ReactElement[] {
  const out: ReactElement[] = [];
  const visit = (n: ReactNode): void => {
    if (Array.isArray(n)) {
      for (const child of n) visit(child);
      return;
    }
    if (!n || typeof n !== "object" || !("type" in n)) return;
    const el = n as ReactElement<{ children?: ReactNode }>;
    if (typeof el.type === "function") {
      visit((el.type as (p: unknown) => ReactNode)(el.props));
      return;
    }
    out.push(el);
    visit(el.props.children);
  };
  visit(node);
  return out;
}
const props = (el: ReactElement) => el.props as Record<string, unknown>;

describe("Dialog is pinned to the viewport (customer-ui-polish FR3)", () => {
  test("it is fixed and centred, and Escape calls onDismiss", () => {
    let dismissed = 0;
    const dialog = expand(
      <Dialog open title="Send 2 items?" onDismiss={() => dismissed++}>
        <p>x</p>
      </Dialog>,
    ).find((e) => e.type === "dialog") as ReactElement;
    const cls = String(props(dialog).className);
    expect(cls).toContain("fixed");
    expect(cls).toContain("inset-0");
    const onKeyDown = props(dialog).onKeyDown as (e: { key: string; stopPropagation(): void }) => void;
    onKeyDown({ key: "Enter", stopPropagation() {} });
    expect(dismissed).toBe(0);
    onKeyDown({ key: "Escape", stopPropagation() {} });
    expect(dismissed).toBe(1);
  });
});

describe("Dialog fits the phone viewport (share-popup-fit)", () => {
  const findDialog = (el: ReactElement) => expand(el).find((e) => e.type === "dialog") as ReactElement;

  test("A (FR1.1, FR1.2): the height is capped by dvh with a vh fallback and it scrolls", () => {
    const cls = String(props(findDialog(<Dialog open title="T" />)).className);
    expect(cls).toContain("supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]");
    expect(cls).toContain("max-h-[90vh]");
    expect(cls).toContain("overflow-y-auto");
  });

  test("B (FR2.1): a close button shows only with onDismiss and calls it", () => {
    let dismissed = 0;
    const withDismiss = expand(<Dialog open title="T" onDismiss={() => dismissed++} />);
    const btn = withDismiss.find((e) => props(e)["data-testid"] === "dialog-close") as ReactElement;
    expect(btn).toBeDefined();
    expect(props(btn)["aria-label"]).toBe("Close");
    (props(btn).onClick as () => void)();
    expect(dismissed).toBe(1);
    const without = expand(<Dialog open title="T" />);
    expect(without.some((e) => props(e)["data-testid"] === "dialog-close")).toBe(false);
  });

  test("C (NFR1): the title keeps its id inside the sticky row", () => {
    const tree = expand(<Dialog open title="T" onDismiss={() => {}} />);
    const h2 = tree.find((e) => props(e).id === "dialog-title") as ReactElement;
    expect(h2.type).toBe("h2");
    const row = tree.find((e) => String(props(e).className ?? "").includes("sticky")) as ReactElement;
    expect(row).toBeDefined();
    expect(expand(row).includes(h2)).toBe(true);
  });
});

describe("U2 Field (NFR10.2)", () => {
  test("the label is tied to the control by htmlFor", () => {
    const tree = expand(
      <Field controlId="username" label="Username">
        <input id="username" />
      </Field>,
    );
    const label = tree.find((e) => e.type === "label");
    expect(props(label as ReactElement).htmlFor).toBe("username");
  });

  test("an error shows under the control in an alert element whose id the control can point to", () => {
    const tree = expand(
      <Field controlId="username" label="Username" error="This username is taken.">
        <input id="username" />
      </Field>,
    );
    const err = tree.find((e) => props(e).id === errorId("username"));
    expect(err).toBeDefined();
    expect(props(err as ReactElement).role).toBe("alert");
    expect(props(err as ReactElement)["data-testid"]).toBe("error-username");
    expect(describedBy("username", "x")).toBe("username-error");
    expect(describedBy("username", null)).toBeUndefined();
  });

  test("no error means no error element", () => {
    const tree = expand(
      <Field controlId="a" label="A">
        <input id="a" />
      </Field>,
    );
    expect(tree.some((e) => props(e).role === "alert")).toBe(false);
  });
});

describe("U2 ContrastWarning (BR12.4)", () => {
  test("shows an icon and text for a low-contrast colour, nothing for a good one", () => {
    expect(ContrastWarning({ color: "#FFFF00" })).not.toBeNull();
    const text = JSON.stringify(expand(ContrastWarning({ color: "#FFFF00" })).map((e) => props(e).children));
    expect(text).toContain("Low contrast");
    expect(ContrastWarning({ color: "#B4532A" })).toBeNull();
  });
});

describe("U2 Dialog", () => {
  test("a native dialog titled by its heading", () => {
    const tree = expand(
      <Dialog title="Session expired — sign in again" open>
        <p>x</p>
      </Dialog>,
    );
    const dialog = tree.find((e) => e.type === "dialog");
    expect(dialog).toBeDefined();
    expect(props(dialog as ReactElement)["aria-labelledby"]).toBe("dialog-title");
    expect(props(dialog as ReactElement).open).toBe(true);
  });
});
