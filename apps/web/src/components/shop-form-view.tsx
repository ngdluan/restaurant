import { Banner, Button, Card, ContrastWarning, Field, Input } from "@app/ui";
import type { ChangeEvent, FormEvent } from "react";

export interface ShopForm {
  name: string;
  phone: string;
  address: string;
  primaryColor: string;
}

/** Presentational M8 form; the route owns the state and the two independent requests (info, logo). */
export function ShopFormView({
  form,
  errors,
  logoError,
  logoUrl,
  previewUrl,
  banner,
  success,
  busy,
  onForm,
  onFile,
  onRemoveLogo,
  onSubmit,
}: {
  form: ShopForm;
  errors: Record<string, string>;
  logoError: string | null;
  logoUrl: string | null;
  previewUrl: string | null;
  banner: string | null;
  success: string | null;
  busy: boolean;
  onForm: (next: ShopForm) => void;
  onFile: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveLogo: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const shown = previewUrl ?? logoUrl;
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Shop profile</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {success ? (
        <Banner tone="info" data-testid="m8-saved">
          {success}
        </Banner>
      ) : null}
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="m8-form">
          <Field controlId="m8-name" label="Shop name" error={errors.name}>
            <Input
              id="m8-name"
              value={form.name}
              maxLength={80}
              onChange={(e) => onForm({ ...form, name: e.target.value })}
              aria-describedby={errors.name ? "m8-name-error" : undefined}
              data-testid="m8-name"
              required
            />
          </Field>
          <Field controlId="m8-phone" label="Phone" error={errors.phone}>
            <Input
              id="m8-phone"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => onForm({ ...form, phone: e.target.value })}
              aria-describedby={errors.phone ? "m8-phone-error" : undefined}
              data-testid="m8-phone"
            />
          </Field>
          <Field controlId="m8-address" label="Address" error={errors.address}>
            <Input
              id="m8-address"
              value={form.address}
              onChange={(e) => onForm({ ...form, address: e.target.value })}
              aria-describedby={errors.address ? "m8-address-error" : undefined}
              data-testid="m8-address"
            />
          </Field>
          <Field controlId="m8-color" label="Primary colour" error={errors.primaryColor}>
            <div className="flex items-center gap-3">
              <input
                id="m8-color"
                type="color"
                className="h-11 w-16 cursor-pointer rounded border border-border"
                value={/^#[0-9a-f]{6}$/i.test(form.primaryColor) ? form.primaryColor : "#b4532a"}
                onChange={(e) => onForm({ ...form, primaryColor: e.target.value })}
                data-testid="m8-color"
              />
              <span className="text-sm" data-testid="m8-color-value">
                {form.primaryColor}
              </span>
            </div>
          </Field>
          <ContrastWarning color={form.primaryColor} />
          <Field controlId="m8-logo" label="Logo" error={logoError} hint="PNG, JPEG, WebP or SVG, up to 2 MB">
            <div className="flex flex-wrap items-center gap-3">
              {shown ? (
                <img
                  src={shown}
                  alt=""
                  width={64}
                  height={64}
                  className="rounded object-contain"
                  data-testid="m8-logo-preview"
                />
              ) : null}
              <input
                id="m8-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="min-h-11 text-sm"
                onChange={onFile}
                aria-describedby={logoError ? "m8-logo-error" : undefined}
                data-testid="m8-logo"
              />
              {logoUrl ? (
                <Button variant="outline" onClick={onRemoveLogo} disabled={busy} data-testid="m8-remove-logo">
                  Remove logo
                </Button>
              ) : null}
            </div>
          </Field>
          <Button type="submit" disabled={busy} data-testid="m8-save">
            Save
          </Button>
        </form>
      </Card>
    </main>
  );
}
