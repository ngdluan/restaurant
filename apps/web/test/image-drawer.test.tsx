import { describe, expect, test } from "bun:test";
import type { AdminDishView, PixabayHit } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { CurrentImages, ImageDrawerBody, submitPixabaySearch } from "../src/components/image-drawer.tsx";
import {
  addFiles,
  addPixabay,
  applyDishImages,
  applySingleImage,
  checkImageFile,
  type DishImageApi,
  draftFromDish,
  draftFromSingle,
  emptyDraft,
  isDirty,
  moveImage,
  removeImage,
  setCover,
} from "../src/lib/image-draft.ts";

const file = (name: string, size = 1000, type = "image/png") => ({ name, size, type }) as File;
const url = (f: File) => `blob:${f.name}`;
const hit = (id: number): PixabayHit => ({
  id,
  tags: `tag ${id}`,
  previewUrl: `https://cdn.pixabay.com/p${id}.jpg`,
  imageUrl: `https://cdn.pixabay.com/i${id}.jpg`,
});
const saved = (n: number) =>
  draftFromDish(
    Array.from({ length: n }, (_, i) => ({ imageId: `s${i}`, imageUrl: `/u/${i}.webp`, imageSrcSet: null })),
  );

describe("FR3 image draft (pure logic of the drawer)", () => {
  test("FR3.1 several files are added at once; a wrong type or a large file is rejected by name", () => {
    const r = addFiles(
      emptyDraft(8),
      [file("a.png"), file("b.gif", 10, "image/gif"), file("c.png", 6 * 1024 * 1024)],
      url,
    );
    expect(r.draft.items.map((i) => i.name)).toEqual(["a.png"]);
    expect(r.errors).toHaveLength(2);
    expect(r.errors[0]).toContain("b.gif");
    expect(r.errors[1]).toContain("c.png");
    expect(checkImageFile({ size: 10, type: "image/webp" })).toBeNull();
  });

  test("FR2.3 the limit is 8: extra files are left out with one message", () => {
    const r = addFiles(saved(7), [file("a.png"), file("b.png")], url);
    expect(r.draft.items).toHaveLength(8);
    expect(r.errors).toEqual(["Only 1 more image can be added (maximum 8)."]);
    expect(addFiles(saved(8), [file("x.png")], url).draft.items).toHaveLength(8);
  });

  test("FR3.2 Pixabay pictures are added as not-yet-saved items holding the URL to import", () => {
    const r = addPixabay(emptyDraft(8), [hit(1), hit(2)]);
    expect(r.draft.items.map((i) => i.pixabayUrl)).toEqual([hit(1).imageUrl, hit(2).imageUrl]);
    expect(r.draft.items.every((i) => i.source === "pixabay")).toBe(true);
  });

  test("single mode (ingredient, category): a new image replaces the current one", () => {
    const one = draftFromSingle("/u/old.webp");
    const next = addFiles(one, [file("new.png")], url).draft;
    expect(next.items).toHaveLength(1);
    expect(next.items[0]?.name).toBe("new.png");
    expect(addPixabay(next, [hit(5)]).draft.items[0]?.source).toBe("pixabay");
  });

  test("FR3.6 set cover moves an image to the front; reorder and remove change only the draft", () => {
    const d = saved(3);
    expect(setCover(d, "s2").items.map((i) => i.key)).toEqual(["s2", "s0", "s1"]);
    expect(setCover(d, "s0")).toBe(d);
    expect(moveImage(d, "s0", 1).items.map((i) => i.key)).toEqual(["s1", "s0", "s2"]);
    expect(moveImage(d, "s0", -1)).toBe(d);
    expect(removeImage(d, "s1").items.map((i) => i.key)).toEqual(["s0", "s2"]);
    expect(d.items).toHaveLength(3);
  });

  test("isDirty: false for the saved state, true after any change", () => {
    const original = [{ imageId: "s0" }, { imageId: "s1" }];
    expect(isDirty(original, saved(2))).toBe(false);
    expect(isDirty(original, setCover(saved(2), "s1"))).toBe(true);
    expect(isDirty(original, removeImage(saved(2), "s0"))).toBe(true);
    expect(isDirty(original, addFiles(saved(2), [file("a.png")], url).draft)).toBe(true);
  });
});

function fakeApi() {
  const calls: string[] = [];
  let images = ["s0", "s1", "s2"];
  const view = () =>
    ({
      images: images.map((imageId) => ({ imageId, imageUrl: "", imageSrcSet: null })),
    }) as unknown as AdminDishView;
  let next = 0;
  const api: DishImageApi = {
    async removeDishImage(_d, id) {
      calls.push(`remove:${id}`);
      images = images.filter((x) => x !== id);
      return view();
    },
    async addDishImage() {
      calls.push("add");
      images = [...images, `n${next++}`];
      return view();
    },
    async orderDishImages(_d, ids) {
      calls.push(`order:${ids.join(",")}`);
      images = ids;
      return view();
    },
    async importPixabay(u) {
      calls.push(`import:${u}`);
      return new Blob(["x"]);
    },
  };
  return { api, calls };
}

describe("FR3.6 changes are applied on Save, in order", () => {
  test("nothing changed means no call at all", async () => {
    const { api, calls } = fakeApi();
    const r = await applyDishImages(
      "d",
      [{ imageId: "s0" }, { imageId: "s1" }, { imageId: "s2" }],
      saved(3),
      api,
    );
    expect(r).toBeNull();
    expect(calls).toEqual([]);
  });

  test("removes first, then adds files and Pixabay pictures, then sets the final order with the new cover", async () => {
    const { api, calls } = fakeApi();
    let draft = removeImage(saved(3), "s1");
    draft = addFiles(draft, [file("a.png")], url).draft;
    draft = addPixabay(draft, [hit(9)]).draft;
    const newFile = draft.items[2];
    if (!newFile) throw new Error("no new file");
    draft = setCover(draft, newFile.key);
    const progress: number[] = [];
    await applyDishImages("d", [{ imageId: "s0" }, { imageId: "s1" }, { imageId: "s2" }], draft, api, (p) =>
      progress.push(p.done),
    );
    expect(calls).toEqual(["remove:s1", "add", `import:${hit(9).imageUrl}`, "add", "order:n0,s0,s2,n1"]);
    expect(progress).toEqual([0, 1, 2]);
  });

  test("a failing step stops the sequence and is thrown", async () => {
    const { api, calls } = fakeApi();
    api.addDishImage = async () => {
      throw new Error("boom");
    };
    const draft = addFiles(saved(3), [file("a.png")], url).draft;
    await expect(
      applyDishImages("d", [{ imageId: "s0" }, { imageId: "s1" }, { imageId: "s2" }], draft, api),
    ).rejects.toThrow("boom");
    expect(calls).toEqual([]);
  });

  test("single image: a file sets, an empty draft clears, an unchanged one does nothing", async () => {
    const calls: string[] = [];
    const api = {
      set: async () => void calls.push("set"),
      clear: async () => void calls.push("clear"),
      importPixabay: async () => new Blob(["x"]),
    };
    expect(await applySingleImage(true, draftFromSingle("/u/a.webp"), api)).toBe(false);
    expect(await applySingleImage(true, draftFromSingle(null), api)).toBe(true);
    expect(await applySingleImage(false, draftFromSingle(null), api)).toBe(false);
    expect(
      await applySingleImage(false, addFiles(draftFromSingle(null), [file("a.png")], url).draft, api),
    ).toBe(true);
    expect(await applySingleImage(false, addPixabay(draftFromSingle(null), [hit(1)]).draft, api)).toBe(true);
    expect(calls).toEqual(["clear", "set", "set"]);
  });
});

describe("FR3 image drawer markup", () => {
  const render = (draft = saved(3)) =>
    renderToStaticMarkup(
      <ImageDrawerBody draft={draft} onDraft={() => {}} suggestedQuery="Beef Pho" idPrefix="t" />,
    );

  test("two tabs, the file input takes several files and only JPEG, PNG, WebP", () => {
    const html = render();
    expect(html).toContain('data-testid="t-tab-upload"');
    expect(html).toContain('data-testid="t-tab-pixabay"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toMatch(/<input[^>]*multiple/);
  });

  test("the Pixabay search box is pre-filled from the name", () => {
    expect(render()).toContain('value="Beef Pho"');
  });

  test("Current images lists each image once, the first is the Cover, and the count is shown", () => {
    const html = render();
    expect(html).toContain("(3/8)");
    expect(html.match(/data-testid="t-cover-label"/g)).toHaveLength(1);
    for (const id of ["s0", "s1", "s2"]) {
      expect(html).toContain(`data-testid="t-remove-${id}"`);
      expect(html).toContain(`data-testid="t-cover-${id}"`);
    }
  });

  test("set-as-cover and move-earlier are disabled on the cover; move-later on the last", () => {
    const html = render();
    const tag = (id: string) => html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
    expect(tag("t-cover-s0")).toContain('disabled=""');
    expect(tag("t-up-s0")).toContain('disabled=""');
    expect(tag("t-down-s2")).toContain('disabled=""');
    expect(tag("t-cover-s1")).not.toContain('disabled=""');
  });

  test("an empty draft says so; single mode has no cover or order controls and a one-file input", () => {
    expect(render(emptyDraft(8))).toContain("No images yet.");
    const single = renderToStaticMarkup(
      <CurrentImages draft={draftFromSingle("/u/a.webp")} onDraft={() => {}} idPrefix="s" />,
    );
    expect(single).not.toContain("s-cover-");
    expect(single).toContain('data-testid="s-remove-saved"');
    const body = renderToStaticMarkup(
      <ImageDrawerBody draft={draftFromSingle(null)} onDraft={() => {}} suggestedQuery="" idPrefix="s" />,
    );
    expect(body).not.toMatch(/<input[^>]*multiple/);
  });

  test("a full dish (8) disables the file input; unsaved items are marked", () => {
    const full = render(saved(8));
    expect(full).toContain("maximum of 8 images");
    expect(full).toMatch(
      /<input[^>]*disabled=""[^>]*data-testid="t-file-input"|<input[^>]*data-testid="t-file-input"[^>]*disabled=""/,
    );
    const withNew = render(addFiles(saved(1), [file("a.png")], url).draft);
    expect(withNew).toContain("Not saved yet");
  });

  test("upload progress is announced while saving", () => {
    const html = renderToStaticMarkup(
      <ImageDrawerBody
        draft={saved(1)}
        onDraft={() => {}}
        suggestedQuery=""
        idPrefix="t"
        progress={{ done: 1, total: 3 }}
      />,
    );
    expect(html).toContain("Uploading images: 1 of 3");
  });
});

describe("FR1.2 / FR4.1 Pixabay search submit does not reach an enclosing form", () => {
  test("the submit handler stops the event from bubbling and runs the search exactly once", () => {
    const calls = { preventDefault: 0, stopPropagation: 0, search: 0 };
    submitPixabaySearch(
      {
        preventDefault: () => {
          calls.preventDefault += 1;
        },
        stopPropagation: () => {
          calls.stopPropagation += 1;
        },
      },
      () => {
        calls.search += 1;
      },
    );
    expect(calls).toEqual({ preventDefault: 1, stopPropagation: 1, search: 1 });
  });
});
