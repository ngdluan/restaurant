import { createFileRoute } from "@tanstack/react-router";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { type ShopForm, ShopFormView } from "../components/shop-form-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, checkLogoFile, fieldErrors, logoErrorText } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useShop } from "../lib/shop.tsx";

export const Route = createFileRoute("/_staff/m8")({ component: ShopScreen });

/** M8: shop name, phone, address, colour and logo. The info and the logo are two independent requests (US1.2). */
function ShopScreen() {
  const { shop, reload } = useShop();
  const [form, setForm] = useState<ShopForm>({
    name: shop.name,
    phone: shop.phone ?? "",
    address: shop.address ?? "",
    primaryColor: shop.primaryColor,
  });
  const [seeded, setSeeded] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [logoError, setLogoError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The form starts from the shop as soon as the root read has answered, once.
  useEffect(() => {
    if (
      seeded ||
      (shop.name === "My Restaurant" && shop.logoUrl === null && shop.phone === null && shop.address === null)
    )
      return;
    setForm({
      name: shop.name,
      phone: shop.phone ?? "",
      address: shop.address ?? "",
      primaryColor: shop.primaryColor,
    });
    setSeeded(true);
  }, [shop, seeded]);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    setFile(null);
    setPreviewUrl(null);
    setLogoError(null);
    if (!next) return;
    const problem = checkLogoFile(next);
    if (problem) {
      setLogoError(problem);
      return;
    }
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setBanner(null);
    setSuccess(null);
    setLogoError(null);
    let infoOk = true;
    let logoOk = true;
    try {
      await adminApi.updateShop(form);
    } catch (e) {
      infoOk = false;
      setErrors(fieldErrors(e));
      if (e instanceof ApiError && e.status === 403) setBanner(FORBIDDEN_TEXT);
      else if (!(e instanceof ApiError && e.status === 400)) setBanner(errorText(e));
    }
    if (file) {
      try {
        await adminApi.setLogo(file);
        setFile(null);
        setPreviewUrl(null);
      } catch (e) {
        logoOk = false;
        setLogoError(logoErrorText(e) ?? errorText(e));
      }
    }
    await reload(); // one re-read of the shop so the theme and the header follow what was saved
    if (infoOk && logoOk) setSuccess("Saved");
    setBusy(false);
  }

  async function removeLogo() {
    setBusy(true);
    setLogoError(null);
    try {
      await adminApi.clearLogo();
      setFile(null);
      setPreviewUrl(null);
      await reload();
    } catch (e) {
      setLogoError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ShopFormView
      form={form}
      errors={errors}
      logoError={logoError}
      logoUrl={shop.logoUrl}
      previewUrl={previewUrl}
      banner={banner}
      success={success}
      busy={busy}
      onForm={setForm}
      onFile={onFile}
      onRemoveLogo={() => void removeLogo()}
      onSubmit={submit}
    />
  );
}
