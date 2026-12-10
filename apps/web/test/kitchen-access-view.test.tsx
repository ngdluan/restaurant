import { afterEach, describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { KitchenAccessView } from "../src/components/kitchen-access-view.tsx";
import { adminApi } from "../src/lib/admin.ts";
import { ACCESS_REFRESH_MS } from "../src/lib/kitchen-access.ts";

const noop = () => {};
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ACCESS = { Waiter: true, Kitchen: true, Manager: false, SuperAdmin: true };

describe("M9 kitchen access (FR4)", () => {
  test("FR4.2 the screen lists the four roles with a checkbox each, set from the saved switches", () => {
    const html = renderToStaticMarkup(
      <KitchenAccessView
        access={ACCESS}
        banner={null}
        success={null}
        busy={false}
        onToggle={noop}
        onSave={noop}
      />,
    );
    for (const role of ["Waiter", "Kitchen", "Manager", "SuperAdmin"])
      expect(html).toContain(`data-testid="m9-role-${role}"`);
    // Manager is off: its checkbox is not checked, the others are.
    expect(html.match(/checked=""/g)).toHaveLength(3);
    expect(html).toMatch(/<input[^>]*data-testid="m9-role-Manager"/);
    expect(html).not.toMatch(/checked=""[^>]*data-testid="m9-role-Manager"/);
    expect(html).toContain('data-testid="m9-save"');
  });

  test("FR4.2 while the switches load the form is not shown; a saved notice and an error banner show in place", () => {
    const loading = renderToStaticMarkup(
      <KitchenAccessView
        access={null}
        banner={null}
        success={null}
        busy={false}
        onToggle={noop}
        onSave={noop}
      />,
    );
    expect(loading).toContain("Loading...");
    expect(loading).not.toContain("m9-form");
    const saved = renderToStaticMarkup(
      <KitchenAccessView
        access={ACCESS}
        banner={null}
        success="Saved"
        busy={false}
        onToggle={noop}
        onSave={noop}
      />,
    );
    expect(saved).toContain('data-testid="m9-saved"');
    const failed = renderToStaticMarkup(
      <KitchenAccessView
        access={ACCESS}
        banner="Nope"
        success={null}
        busy={false}
        onToggle={noop}
        onSave={noop}
      />,
    );
    expect(failed).toContain("Nope");
  });

  test("FR4.3 saving sends one PUT /api/admin/kitchen-access with the four switches and no Idempotency-Key", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response(JSON.stringify(ACCESS), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;
    const saved = await adminApi.setKitchenAccess(ACCESS);
    expect(saved).toEqual(ACCESS);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe("/api/admin/kitchen-access");
    expect(seen[0]?.init.method).toBe("PUT");
    expect(JSON.parse(String(seen[0]?.init.body))).toEqual(ACCESS);
    const headers = (seen[0]?.init.headers ?? {}) as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeUndefined();
  });

  test("FR4.7 a board that missed the event re-reads its own switch at least every 30 seconds", () => {
    expect(ACCESS_REFRESH_MS).toBe(30_000);
  });
});
