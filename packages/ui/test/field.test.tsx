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
