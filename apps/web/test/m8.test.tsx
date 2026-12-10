import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ShopFormView } from "../src/components/shop-form-view.tsx";

const noop = () => {};
const render = (over: Partial<Parameters<typeof ShopFormView>[0]> = {}) =>
  renderToStaticMarkup(
    <ShopFormView
      form={{ name: "Test Restaurant", phone: "", address: "", primaryColor: "#B4532A" }}
      errors={{}}
      logoError={null}
      logoUrl={null}
      previewUrl={null}
      banner={null}
      success={null}
      busy={false}
      onForm={noop}
      onFile={noop}
      onRemoveLogo={noop}
      onSubmit={noop}
      {...over}
    />,
  );

describe("U2 M8 shop profile form (US1.2)", () => {
  test("has the four fields, the Upload area and Save, each with a test id and a label", () => {
    const html = render();
    for (const id of ["m8-name", "m8-phone", "m8-address", "m8-color", "m8-logo", "m8-save"])
      expect(html).toContain(`data-testid="${id}"`);
    for (const id of ["m8-name", "m8-phone", "m8-address", "m8-color", "m8-logo"])
      expect(html).toContain(`for="${id}"`);
    expect(html).toContain('value="Test Restaurant"');
    expect(html).not.toContain("m8-remove-logo");
  });

  test("AC1.2.2 field errors sit under their field; a logo error sits under the Upload area", () => {
    const html = render({
      errors: { name: "Name is required", phone: "Phone has invalid characters" },
      logoError: "Logo must be a JPEG, PNG, WebP or SVG image up to 2 MB",
    });
    expect(html).toContain('id="m8-name-error"');
    expect(html).toContain("Name is required");
    expect(html).toContain('id="m8-phone-error"');
    expect(html).toContain('id="m8-logo-error"');
    expect(html).toContain("up to 2 MB");
  });

  test("AC1.2.4 BR12.4 a low-contrast colour shows a warning with text, and Save stays enabled", () => {
    const html = render({ form: { name: "N", phone: "", address: "", primaryColor: "#FFFF00" } });
    expect(html).toContain('data-testid="contrast-warning"');
    expect(html).toContain("Low contrast");
    expect(html).not.toMatch(/data-testid="m8-save"[^>]*disabled/);
    expect(render()).not.toContain("contrast-warning");
  });

  test("the preview shows the picked file, else the current logo, and Remove logo appears only with a logo", () => {
    const withLogo = render({ logoUrl: "/uploads/logo-x.png?v=1" });
    expect(withLogo).toContain('src="/uploads/logo-x.png?v=1"');
    expect(withLogo).toContain("m8-remove-logo");
    const previewing = render({ logoUrl: "/uploads/logo-x.png?v=1", previewUrl: "blob:abc" });
    expect(previewing).toContain('src="blob:abc"');
    expect(previewing).not.toContain('src="/uploads/logo-x.png');
  });

  test("while saving the buttons are disabled", () => {
    expect(render({ busy: true })).toContain("disabled");
  });
});
