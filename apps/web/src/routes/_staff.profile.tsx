import { createFileRoute } from "@tanstack/react-router";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { type PasswordForm, type ProfileForm, ProfileView } from "../components/profile-view.tsx";
import { adminApi, checkDishImageFile, dishImageErrorText, fieldErrors } from "../lib/admin.ts";
import { errorText } from "../lib/api.ts";
import { useReloadMe, useStaff } from "../lib/staff.ts";

export const Route = createFileRoute("/_staff/profile")({ component: ProfileScreen });

const BLANK: PasswordForm = { currentPassword: "", newPassword: "", confirmPassword: "" };

/** Profile: every signed-in user edits their own name, email, picture and password (FR1, FR3, FR4). */
function ProfileScreen() {
  const me = useStaff();
  const reloadMe = useReloadMe();
  const [form, setForm] = useState<PasswordForm>(BLANK);
  const [profile, setProfile] = useState<ProfileForm>({ displayName: me.displayName, email: me.email ?? "" });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setErrors({});
    setProfileErrors({});
    setAvatarError(null);
    setBanner(null);
    setSuccess(null);
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    reset();
    setBusy(true);
    try {
      const updated = await adminApi.updateProfile(profile);
      setProfile({ displayName: updated.displayName, email: updated.email ?? "" });
      reloadMe(); // the user menu and header read the same account
      setSuccess("Profile saved.");
    } catch (error) {
      const fields = fieldErrors(error);
      if (Object.keys(fields).length > 0) setProfileErrors(fields);
      else setBanner(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    reset();
    if (form.newPassword !== form.confirmPassword) {
      setErrors({ confirmPassword: "The two passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      await adminApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(BLANK);
      setSuccess("Password changed. Your other sessions were signed out.");
    } catch (error) {
      const fields = fieldErrors(error);
      if (Object.keys(fields).length > 0) setErrors(fields);
      else setBanner(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    reset();
    if (!file) return;
    const problem = checkDishImageFile(file);
    if (problem) {
      setAvatarError(problem);
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      await adminApi.setAvatar(file);
      reloadMe();
      setSuccess("Picture updated.");
    } catch (error) {
      setAvatarError(dishImageErrorText(error) ?? errorText(error));
    } finally {
      input.value = "";
      setBusy(false);
    }
  }

  async function removeAvatar() {
    reset();
    setBusy(true);
    try {
      await adminApi.clearAvatar();
      reloadMe();
      setSuccess("Picture removed.");
    } catch (error) {
      setBanner(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProfileView
      user={me}
      profile={profile}
      profileErrors={profileErrors}
      onProfile={setProfile}
      onProfileSubmit={(event) => void saveProfile(event)}
      form={form}
      errors={errors}
      avatarError={avatarError}
      banner={banner}
      success={success}
      busy={busy}
      onForm={setForm}
      onSubmit={(event) => void changePassword(event)}
      onAvatarFile={(event) => void uploadAvatar(event)}
      onAvatarRemove={() => void removeAvatar()}
    />
  );
}
