import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { formatShortCode, InviteView } from "../src/components/invite-view.tsx";
import { cleanShortCode } from "../src/routes/index.tsx";

const noop = () => undefined;
const join = { joinUrl: "http://localhost:3000/join/abc", shortCode: "ABC234" };

const view = (remainingMs: number | null) =>
  renderToStaticMarkup(
    <InviteView
      state="ready"
      qr="data:image/png;base64,AA"
      join={join}
      remainingMs={remainingMs}
      busy={false}
      onNew={noop}
      onRetry={noop}
    />,
  );

describe("invite popup content (FR1.3)", () => {
  test("shows the QR, the link and the short code in two groups", () => {
    const html = view(14 * 60_000);
    expect(html).toContain('data-testid="c7-qr"');
    expect(html).toContain('value="http://localhost:3000/join/abc"');
    expect(html).toContain("ABC 234");
    expect(html).toContain('data-testid="c7-copy-code"');
  });

  test("FR1.4 once expired the link and the short code are hidden and New code is offered", () => {
    const html = view(0);
    expect(html).toContain("Expired");
    expect(html).not.toContain("ABC 234");
    expect(html).not.toContain("c7-link");
    expect(html).toContain("New code");
  });

  test("formatShortCode groups six characters as 3 + 3", () => {
    expect(formatShortCode("ABC234")).toBe("ABC 234");
    expect(formatShortCode("AB")).toBe("AB");
  });
});

describe("home code input (FR2.4, FR3.2)", () => {
  test("typed codes are cleaned of case, spaces and dashes", () => {
    expect(cleanShortCode(" abc 234 ")).toBe("ABC234");
    expect(cleanShortCode("abc-234")).toBe("ABC234");
  });
});
