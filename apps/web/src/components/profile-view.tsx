// Profile page (FR1, NFR4, NFR5): a header card (avatar, name, role badge, username), a profile form (display name,
// email, picture) and a security card (change password). Every signed-in user edits only their own data.
import type { Me } from "@app/contracts";
import { Badge, Banner, Button, Card, Field, Input } from "@app/ui";
import type { ChangeEvent, FormEvent } from "react";
import { Avatar } from "./avatar.tsx";

export interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** The two editable details of the profile (FR1.2). */
export interface ProfileForm {
  displayName: string;
  email: string;
}

export interface ProfileViewProps {
  user: Pick<Me, "displayName" | "username" | "email" | "role" | "avatarUrl" | "avatarSource">;
  /** The values in the profile form (display name and email). */
  profile: ProfileForm;
  /** Field errors of the profile form by name: displayName, email. */
  profileErrors: Record<string, string>;
  form: PasswordForm;
  /** Field errors of the password form by name: currentPassword, newPassword, confirmPassword. */
  errors: Record<string, string>;
  avatarError: string | null;
  banner: string | null;
  success: string | null;
  busy: boolean;
  onProfile: (next: ProfileForm) => void;
  onProfileSubmit: (event: FormEvent) => void;
  onForm: (next: PasswordForm) => void;
  onSubmit: (event: FormEvent) => void;
  onAvatarFile: (event: ChangeEvent<HTMLInputElement>) => void;
  onAvatarRemove: () => void;
}

/** The caller's own profile: identity header, editable details and picture, and the change-password form. */
export function ProfileView(p: ProfileViewProps) {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Profile</h1>
      {p.banner ? <Banner tone="error">{p.banner}</Banner> : null}
      {p.success ? (
        <Banner tone="info" data-testid="profile-saved">
          {p.success}
        </Banner>
      ) : null}

      <Card>
        <section
          className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left"
          aria-label="Your account"
          data-testid="profile-header"
        >
          <Avatar name={p.user.displayName} imageUrl={p.user.avatarUrl} size={88} testId="profile-avatar" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate text-xl font-bold" data-testid="profile-name">
              {p.user.displayName}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <Badge data-testid="profile-role">{p.user.role}</Badge>
              <span className="text-sm text-slate-600" data-testid="profile-username">
                @{p.user.username}
              </span>
            </div>
            <p className="truncate text-sm text-slate-600" data-testid="profile-email-display">
              {p.user.email ?? "No email yet"}
            </p>
          </div>
        </section>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <form
            onSubmit={p.onProfileSubmit}
            className="flex flex-col gap-3"
            data-testid="profile-details-form"
          >
            <h2 className="text-lg font-semibold">Profile details</h2>
            <Field controlId="profile-username" label="Username" hint="You cannot change your username.">
              <Input
                id="profile-username"
                value={p.user.username}
                readOnly
                disabled
                data-testid="profile-username-input"
              />
            </Field>
            <Field controlId="profile-display-name" label="Display name" error={p.profileErrors.displayName}>
              <Input
                id="profile-display-name"
                value={p.profile.displayName}
                maxLength={60}
                onChange={(e) => p.onProfile({ ...p.profile, displayName: e.target.value })}
                aria-describedby={p.profileErrors.displayName ? "profile-display-name-error" : undefined}
                data-testid="profile-display-name"
                required
              />
            </Field>
            <Field controlId="profile-email" label="Email" error={p.profileErrors.email}>
              <Input
                id="profile-email"
                type="email"
                autoCapitalize="none"
                autoComplete="email"
                value={p.profile.email}
                onChange={(e) => p.onProfile({ ...p.profile, email: e.target.value })}
                aria-describedby={p.profileErrors.email ? "profile-email-error" : undefined}
                data-testid="profile-email"
                required
              />
            </Field>
            <Field controlId="profile-avatar-file" label="Profile picture" error={p.avatarError ?? undefined}>
              <input
                id="profile-avatar-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={p.busy}
                onChange={p.onAvatarFile}
                className="min-h-11 w-full text-sm"
                data-testid="profile-avatar-file"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={p.busy} data-testid="profile-details-save">
                {p.busy ? "Saving..." : "Save profile"}
              </Button>
              {p.user.avatarUrl ? (
                <Button
                  variant="outline"
                  type="button"
                  disabled={p.busy}
                  onClick={p.onAvatarRemove}
                  data-testid="profile-avatar-remove"
                >
                  Remove picture
                </Button>
              ) : null}
            </div>
          </form>
        </Card>

        <Card>
          <form onSubmit={p.onSubmit} className="flex flex-col gap-3" data-testid="profile-password-form">
            <h2 className="text-lg font-semibold">Security</h2>
            <p className="text-sm text-slate-600">
              Change your password. Only you can do this; your other sessions are signed out.
            </p>
            <Field controlId="profile-current" label="Current password" error={p.errors.currentPassword}>
              <Input
                id="profile-current"
                type="password"
                autoComplete="current-password"
                value={p.form.currentPassword}
                onChange={(e) => p.onForm({ ...p.form, currentPassword: e.target.value })}
                data-testid="profile-current-password"
                required
              />
            </Field>
            <Field
              controlId="profile-new"
              label="New password"
              error={p.errors.newPassword}
              hint="At least 8 characters"
            >
              <Input
                id="profile-new"
                type="password"
                autoComplete="new-password"
                value={p.form.newPassword}
                onChange={(e) => p.onForm({ ...p.form, newPassword: e.target.value })}
                data-testid="profile-new-password"
                required
              />
            </Field>
            <Field controlId="profile-confirm" label="Repeat new password" error={p.errors.confirmPassword}>
              <Input
                id="profile-confirm"
                type="password"
                autoComplete="new-password"
                value={p.form.confirmPassword}
                onChange={(e) => p.onForm({ ...p.form, confirmPassword: e.target.value })}
                data-testid="profile-confirm-password"
                required
              />
            </Field>
            <Button type="submit" disabled={p.busy} data-testid="profile-password-save">
              {p.busy ? "Saving..." : "Change password"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
