// Profile page markup (FR1, NFR4, NFR5): header card, editable details with email, security card.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ProfileView, type ProfileViewProps } from "../src/components/profile-view.tsx";

const noop = () => {};
const USER: ProfileViewProps["user"] = {
  displayName: "Nguyen Van An",
  username: "an.nguyen",
  email: "an@example.test",
  role: "Manager",
  avatarUrl: null,
  avatarSource: null,
};

function render(over: Partial<ProfileViewProps> = {}) {
  return renderToStaticMarkup(
    <ProfileView
      user={USER}
      profile={{ displayName: USER.displayName, email: USER.email ?? "" }}
      profileErrors={{}}
      onProfile={noop}
      onProfileSubmit={noop}
      form={{ currentPassword: "", newPassword: "", confirmPassword: "" }}
      errors={{}}
      avatarError={null}
      banner={null}
      success={null}
      busy={false}
      onForm={noop}
      onSubmit={noop}
      onAvatarFile={noop}
      onAvatarRemove={noop}
      {...over}
    />,
  );
}

describe("Profile page (profile-account-redesign)", () => {
  test("FR1.1 the header shows avatar, name, role badge and username; username is read-only in the form", () => {
    const html = render();
    expect(html).toContain('data-testid="profile-header"');
    expect(html).toContain('data-testid="profile-avatar"');
    expect(html).toContain('data-testid="profile-role"');
    expect(html).toContain("@an.nguyen");
    const username = html.match(/<input[^>]*data-testid="profile-username-input"[^>]*>/)?.[0] ?? "";
    expect(username).toContain("readOnly");
    expect(username).toContain("disabled");
  });

  test("FR1.2 the details form has display name and email inputs with labels, plus Save profile", () => {
    const html = render();
    expect(html).toContain('data-testid="profile-details-form"');
    expect(html).toContain('data-testid="profile-display-name"');
    expect(html).toContain('data-testid="profile-email"');
    expect(html).toContain('value="an@example.test"');
    expect(html).toContain('for="profile-email"');
    expect(html).toContain('data-testid="profile-details-save"');
  });

  test("FR1.6 field errors show next to the email and display name", () => {
    const html = render({
      profileErrors: { email: "This email is already used.", displayName: "Enter 1-60 characters" },
    });
    expect(html).toContain('id="profile-email-error"');
    expect(html).toContain("This email is already used.");
    expect(html).toContain("Enter 1-60 characters");
  });

  test("FR1.4 the security card keeps the change-password form in its own block", () => {
    const html = render();
    expect(html).toContain("Security");
    for (const id of ["profile-current-password", "profile-new-password", "profile-confirm-password"])
      expect(html).toContain(`data-testid="${id}"`);
    expect(html).toContain('data-testid="profile-password-save"');
  });

  test("NFR5 the layout is responsive (stacked on phones, two columns from md) and an account without email says so", () => {
    const html = render({ user: { ...USER, email: null } });
    expect(html).toContain("md:grid-cols-2");
    expect(html).toContain("sm:flex-row");
    expect(html).toContain("No email yet");
  });
});
