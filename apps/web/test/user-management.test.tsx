import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { Avatar } from "../src/components/avatar.tsx";
import { ProfileView } from "../src/components/profile-view.tsx";
import { UserMenu, UserMenuPanel } from "../src/components/user-menu.tsx";
import { visibleSetupNav } from "../src/lib/staff.ts";

const noop = () => {};
const USER = { displayName: "Nguyen Van An", role: "Manager" as const, avatarUrl: null, avatarSource: null };

describe("user menu and avatar (FR5.1, FR4.2)", () => {
  test("FR5.1 the top menu shows an avatar button; the old name-and-role text and Log out button are gone", () => {
    const html = renderToStaticMarkup(<UserMenu user={USER} onProfile={noop} onLogOut={noop} />);
    expect(html).toContain('data-testid="user-menu-button"');
    expect(html).toContain('aria-label="Account menu for Nguyen Van An"');
    expect(html).not.toContain('data-testid="staff-user"');
    expect(html).not.toContain(">Nguyen Van An · Manager<");
    // Closed by default: the menu content is not rendered yet.
    expect(html).not.toContain('data-testid="logout"');
  });

  test("FR5.1 the open menu holds the name, the role, a Profile link and Log out", () => {
    const html = renderToStaticMarkup(<UserMenuPanel user={USER} onProfile={noop} onLogOut={noop} />);
    expect(html).toContain('data-testid="user-menu-name"');
    expect(html).toContain("Nguyen Van An");
    expect(html).toContain("Manager");
    expect(html).toContain('data-testid="menu-profile"');
    expect(html).toContain('data-testid="logout"');
    expect(html).toContain("Log out");
  });

  test("FR4.2 without a picture the avatar is a round badge with the initials; with one it is the image", () => {
    const initials = renderToStaticMarkup(<Avatar name="Nguyen Van An" testId="a" />);
    expect(initials).toContain('data-avatar="initials"');
    expect(initials).toContain(">NA<");
    expect(initials).toMatch(/background-color:#[0-9a-f]{6}/);
    const image = renderToStaticMarkup(<Avatar name="Nguyen Van An" imageUrl="/uploads/avatar-x.webp" />);
    expect(image).toContain('data-avatar="image"');
    expect(image).toContain('src="/uploads/avatar-x.webp"');
    expect(image).not.toContain(">NA<");
  });

  test("FR2.2 FR1.4 the top menu follows permissions: Users replaces Kitchen access and shows only with a user permission", () => {
    const all = visibleSetupNav(["menu.manage", "tables.manage", "shop.manage", "users.manage"]).map(
      (n) => n.label,
    );
    expect(all).toEqual(["Menu", "Ingredients", "Table setup", "Shop", "Users"]);
    expect(all).not.toContain("Kitchen access");
    expect(visibleSetupNav(["kitchen.operate"])).toEqual([]);
    expect(visibleSetupNav(["permissions.manage"]).map((n) => n.testId)).toEqual(["nav-m9"]);
  });

  test("FR5.1 the layout wires the avatar menu and no longer renders the old staff-user text or logout button", () => {
    const layout = readFileSync(join(import.meta.dir, "../src/routes/_staff.tsx"), "utf8");
    expect(layout).toContain("<UserMenu");
    expect(layout).not.toContain('data-testid="staff-user"');
    expect(layout).not.toContain("Kitchen access");
  });
});

describe("Profile (FR3, FR4)", () => {
  const blank = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const profile = (over: Partial<Parameters<typeof ProfileView>[0]> = {}) =>
    renderToStaticMarkup(
      <ProfileView
        user={{ ...USER, username: "an.nguyen", email: "an@example.test" }}
        profile={{ displayName: USER.displayName, email: "an@example.test" }}
        profileErrors={{}}
        onProfile={noop}
        onProfileSubmit={noop}
        form={blank}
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

  test("FR3.1 FR3.2 the profile shows name and role and the current and new password fields", () => {
    const html = profile();
    expect(html).toContain('data-testid="profile-name"');
    expect(html).toContain("Nguyen Van An");
    expect(html).toContain('data-testid="profile-role"');
    for (const id of ["profile-current-password", "profile-new-password", "profile-confirm-password"])
      expect(html).toContain(`data-testid="${id}"`);
    expect(html).toContain('data-testid="profile-password-save"');
    expect(html).toContain('data-testid="profile-avatar-file"');
    expect(html).toContain('data-avatar="initials"');
    // Nothing to remove while there is no picture.
    expect(html).not.toContain('data-testid="profile-avatar-remove"');
  });

  test("FR4.4 a user with a picture can remove it; field errors show under their fields", () => {
    const html = profile({
      user: {
        ...USER,
        username: "an.nguyen",
        email: "an@example.test",
        avatarUrl: "/uploads/avatar-x-w400.webp",
        avatarSource: "uploaded",
      },
      errors: { currentPassword: "The current password is incorrect." },
      avatarError: "Image must be JPEG, PNG or WebP.",
    });
    expect(html).toContain('data-testid="profile-avatar-remove"');
    expect(html).toContain("The current password is incorrect.");
    expect(html).toContain("Image must be JPEG, PNG or WebP.");
  });
});
