import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { reloginOutcome, SessionExpiredView } from "../src/components/session-expired-dialog.tsx";

const noop = () => {};
const view = (over: Partial<Parameters<typeof SessionExpiredView>[0]> = {}) =>
  renderToStaticMarkup(
    <SessionExpiredView
      open
      username=""
      password=""
      error={null}
      busy={false}
      onUsername={noop}
      onPassword={noop}
      onSubmit={noop}
      {...over}
    />,
  );

describe("U2 session-expired dialog (AC1.1.4, BR14.1)", () => {
  test("a native dialog titled 'Session expired — sign in again' with username and password fields", () => {
    const html = view();
    expect(html).toContain("<dialog");
    expect(html).toContain("Session expired — sign in again");
    expect(html).toContain('data-testid="relogin-username"');
    expect(html).toContain('data-testid="relogin-password"');
    expect(html).toContain('for="relogin-username"');
    expect(html).not.toContain("Wrong username or password");
  });

  test("a wrong password shows the message and keeps the dialog open", () => {
    const html = view({ error: "Wrong username or password" });
    expect(html).toContain("Wrong username or password");
    expect(html).toContain("<dialog");
  });

  test("while signing in the button is disabled", () => {
    expect(view({ busy: true })).toContain("disabled");
  });

  test("the same account resumes the page, another account reloads for its role", () => {
    expect(reloginOutcome({ staffAccountId: "a" }, { staffAccountId: "a" })).toBe("resume");
    expect(reloginOutcome({ staffAccountId: "a" }, { staffAccountId: "b" })).toBe("reload");
  });
});
