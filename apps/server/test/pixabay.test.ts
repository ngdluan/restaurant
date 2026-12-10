// Pixabay proxy: search and import with a fake `fetch` (no network, no real key).
import { afterEach, describe, expect, test } from "bun:test";
import { DISH_IMAGE_MAX_BYTES } from "@app/contracts";
import { makePng } from "../../../packages/core/test/image-fixtures.ts";
import type { FetchFn } from "../src/pixabay.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
afterEach(() => h.close());

const KEY = "pixabay-test-key-0123456789";
const IMG = "https://cdn.pixabay.com/photo/2020/01/01/00/00/pho-1_640.jpg";

interface Seen {
  url: string;
  init: RequestInit;
}

function fakeFetch(handler: (url: string) => Response | Promise<Response>): { fn: FetchFn; seen: Seen[] } {
  const seen: Seen[] = [];
  return {
    seen,
    fn: async (url, init) => {
      seen.push({ url, init });
      return handler(url);
    },
  };
}

const apiBody = {
  totalHits: 2,
  hits: [
    { id: 1, tags: "pho, soup", previewURL: "https://cdn.pixabay.com/photo/p1_150.jpg", webformatURL: IMG },
    {
      id: 2,
      tags: "evil",
      previewURL: "https://evil.example/p.jpg",
      webformatURL: "https://evil.example/i.jpg",
    },
  ],
};

const search = (cookie: string, query: string) =>
  h.call("GET", `/api/admin/images/pixabay${query}`, { cookie });
const importImage = (cookie: string, url: unknown) =>
  h.call("POST", "/api/admin/images/pixabay/import", { cookie, key: null, body: { url } });

describe("GET /admin/images/pixabay (FR3.5)", () => {
  test("FR3.5 a search uses the server key, returns only Pixabay-hosted hits and never leaks the key", async () => {
    const f = fakeFetch(() => Response.json(apiBody));
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    const res = await search(await h.login("manager"), "?q=pho&page=2");
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain(KEY);
    const body = JSON.parse(text) as { hits: { id: number }[]; totalHits: number };
    expect(body.hits.map((x) => x.id)).toEqual([1]); // the hit on another host is dropped
    expect(body.totalHits).toBe(2);
    const sent = new URL(f.seen[0]?.url ?? "");
    expect(sent.origin + sent.pathname).toBe("https://pixabay.com/api/");
    expect(sent.searchParams.get("key")).toBe(KEY);
    expect(sent.searchParams.get("q")).toBe("pho");
    expect(sent.searchParams.get("page")).toBe("2");
  });

  test("NFR1 NFR5 without PIXABAY_API_KEY the answer is a clear 502 and Pixabay is never called", async () => {
    const f = fakeFetch(() => Response.json(apiBody));
    h = await createHarness({ pixabay: { apiKey: null, fetchFn: f.fn } });
    const res = await search(await h.login("manager"), "?q=pho");
    expect(res.status).toBe(502);
    expect(((await res.json()) as { code: string }).code).toBe("IMAGE_SEARCH_UNAVAILABLE");
    expect(f.seen).toEqual([]);
  });

  test("NFR5 a failing or unusable Pixabay answer is a 502, a bad query is 400, Waiter is 403", async () => {
    let mode: "down" | "junk" = "down";
    const f = fakeFetch(() =>
      mode === "down" ? new Response("no", { status: 500 }) : new Response("<html>", { status: 200 }),
    );
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    const manager = await h.login("manager");
    expect((await search(manager, "?q=pho")).status).toBe(502);
    mode = "junk";
    expect((await search(manager, "?q=pho")).status).toBe(502);
    expect((await search(manager, "?q=")).status).toBe(400);
    expect((await search(manager, "?q=pho&page=0")).status).toBe(400);
    expect((await search(await h.login("waiter"), "?q=pho")).status).toBe(403);
  });
});

describe("POST /admin/images/pixabay/import (FR3.3, NFR1)", () => {
  test("FR3.3 an image on a Pixabay host is downloaded and answered as its real type", async () => {
    const png = makePng(32, 32);
    const f = fakeFetch(() => new Response(png, { status: 200, headers: { "content-type": "text/plain" } }));
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    const res = await importImage(await h.login("manager"), IMG);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png"); // from the content, not from the header
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(png);
    expect(f.seen[0]?.url).toBe(IMG);
    expect(f.seen[0]?.init.redirect).toBe("manual");
  });

  test("NFR1 SSRF: a foreign host, http, credentials, a lookalike host and a redirect to elsewhere are all refused", async () => {
    const f = fakeFetch(
      () => new Response(null, { status: 302, headers: { location: "https://internal.example/secret.png" } }),
    );
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    const manager = await h.login("manager");
    for (const url of [
      "https://evil.example/a.png",
      "http://cdn.pixabay.com/a.png",
      "https://user:pass@cdn.pixabay.com/a.png",
      "https://cdn.pixabay.com.evil.example/a.png",
      "https://evilpixabay.com/a.png",
      "https://127.0.0.1/a.png",
      "not a url",
    ]) {
      expect((await importImage(manager, url)).status, url).toBe(400);
    }
    expect(f.seen).toEqual([]); // none of them reached the network
    const redirected = await importImage(manager, IMG);
    expect(redirected.status).toBe(400); // the redirect target is checked like the first URL
    expect(f.seen).toHaveLength(1);
  });

  test("NFR1 content that is not an image, or larger than 5 MB, is refused", async () => {
    let body: BodyInit = "<html>not an image</html>";
    const f = fakeFetch(() => new Response(body, { status: 200 }));
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    const manager = await h.login("manager");
    expect((await importImage(manager, IMG)).status).toBe(400);
    const big = new Uint8Array(DISH_IMAGE_MAX_BYTES + 1);
    big.set(makePng(8, 8));
    body = big;
    expect((await importImage(manager, IMG)).status).toBe(400);
  });

  test("NFR5 Pixabay being down on import is a 502; Kitchen is 403", async () => {
    const f = fakeFetch(() => new Response("x", { status: 503 }));
    h = await createHarness({ pixabay: { apiKey: KEY, fetchFn: f.fn } });
    expect((await importImage(await h.login("manager"), IMG)).status).toBe(502);
    expect((await importImage(await h.login("kitchen"), IMG)).status).toBe(403);
  });
});
