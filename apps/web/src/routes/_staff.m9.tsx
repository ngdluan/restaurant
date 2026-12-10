import type { BoardAccess } from "@app/contracts";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KitchenAccessView } from "../components/kitchen-access-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";

export const Route = createFileRoute("/_staff/m9")({ component: KitchenAccessScreen });

/** M9: the per-role switch for operating the kitchen board (FR4.2, FR4.3). Loads the table, edits it, saves it with one PUT. */
function KitchenAccessScreen() {
  const [access, setAccess] = useState<BoardAccess | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getKitchenAccess()
      .then((loaded) => {
        if (!cancelled) setAccess(loaded);
      })
      .catch((e: unknown) => {
        if (!cancelled) setBanner(e instanceof ApiError && e.status === 403 ? FORBIDDEN_TEXT : errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    if (!access) return;
    setBusy(true);
    setBanner(null);
    setSuccess(null);
    try {
      setAccess(await adminApi.setKitchenAccess(access));
      setSuccess("Saved");
    } catch (e) {
      setBanner(e instanceof ApiError && e.status === 403 ? FORBIDDEN_TEXT : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KitchenAccessView
      access={access}
      banner={banner}
      success={success}
      busy={busy}
      onToggle={(role, allowed) => {
        setSuccess(null);
        setAccess((current) => (current ? { ...current, [role]: allowed } : current));
      }}
      onSave={() => void save()}
    />
  );
}
