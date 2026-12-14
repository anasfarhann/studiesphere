import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { en } from "@/i18n/en";
import type { ThemePref } from "@/lib/theme-pref";
import { welcomeCopy } from "./copy";
import { nextRedirectError, RedirectCatcher } from "../../../tests/helpers/redirect";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => createElement("a", { href, ...rest }, children),
}));

import { SettingsView, type SettingsProfile } from "./SettingsView";

const profile: SettingsProfile = {
  display_name: "Aisyah Rahman",
  email: "aisyah@example.com",
  birth_date: "2010-04-03",
  role: "student",
  marketing_opt_in: true,
};

function fakes() {
  return {
    saveProfile: vi.fn<(form: FormData) => Promise<{ error?: string }>>(async () => ({})),
    setThemePref: vi.fn<(pref: ThemePref) => Promise<void>>(async () => {}),
  };
}

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

function renderView(props: Partial<Parameters<typeof SettingsView>[0]> = {}) {
  const actions = fakes();
  render(<SettingsView profile={profile} theme="light" isAdmin={false} actions={actions} {...props} />, { wrapper: Wrapper });
  return actions;
}

const section = (name: string) => screen.getByRole("heading", { level: 2, name }).closest("section") as HTMLElement;

afterEach(() => {
  cleanup();
  refresh.mockClear();
});

describe("SettingsView", () => {
  it("has one h1 Settings and the sections in order", () => {
    renderView();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Profile",
      "Account and security",
      "Appearance",
      "Plan",
      "Help and legal",
    ]);
  });

  it("renders the account slot inside Account and security", () => {
    renderView({ accountSection: <p>Account slot</p> });
    expect(within(section("Account and security")).getByText("Account slot")).toBeInTheDocument();
  });

  it("shows the birth date and email as text, not inputs", () => {
    renderView();
    const p = within(section("Profile"));
    expect(p.getByText("3 April 2010")).toBeInTheDocument();
    expect(p.getByText("aisyah@example.com")).toBeInTheDocument();
    expect(p.queryByLabelText(en.birthDateLabel)).not.toBeInTheDocument();
    expect(document.querySelector('input[name="birth_date"]')).toBeNull();
  });

  it("keeps the email-updates opt-in so consent can be withdrawn, ticked as saved", () => {
    renderView();
    const box = within(section("Profile")).getByRole("checkbox", { name: welcomeCopy.updatesLabel });
    expect(box).toBeChecked();
    expect(document.querySelector('[name="marketing_opt_in"]')).not.toBeNull();
  });

  it("keeps the profile to name, role, birth date, email and the updates opt-in: the other welcome questions are not asked again", () => {
    renderView();
    const p = within(section("Profile"));
    expect(p.queryByLabelText(welcomeCopy.schoolLabel)).not.toBeInTheDocument();
    expect(p.queryByLabelText(welcomeCopy.levelLabel)).not.toBeInTheDocument();
    expect(p.queryByText(welcomeCopy.subjectsLabel)).not.toBeInTheDocument();
    expect(p.queryByText(welcomeCopy.heardFromLabel)).not.toBeInTheDocument();
    for (const name of ["school", "level", "subjects", "heard_from"]) {
      expect(document.querySelector(`[name="${name}"]`)).toBeNull();
    }
  });

  it("shows Not set without a birth date", () => {
    renderView({ profile: { ...profile, birth_date: null } });
    expect(within(section("Profile")).getByText("Not set")).toBeInTheDocument();
  });

  it("saves the profile form and confirms with a toast", async () => {
    const actions = renderView();
    const name = screen.getByLabelText(en.nameLabel);
    await userEvent.clear(name);
    await userEvent.type(name, "Aisyah R");
    await userEvent.click(within(screen.getByRole("radiogroup", { name: en.roleLabel })).getByRole("radio", { name: en.roleTeacher }));
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(actions.saveProfile).toHaveBeenCalledTimes(1);
    const sent = actions.saveProfile.mock.calls[0][0];
    expect(sent.get("display_name")).toBe("Aisyah R");
    expect(sent.get("role")).toBe("teacher");
    expect(sent.has("birth_date")).toBe(false);
    expect((await screen.findAllByText("Profile saved")).length).toBeGreaterThan(0);
  });

  it("refuses an empty name on the client and shows a server error", async () => {
    const actions = renderView();
    await userEvent.clear(screen.getByLabelText(en.nameLabel));
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(actions.saveProfile).not.toHaveBeenCalled();
    expect(screen.getAllByText(en.nameRequired).length).toBeGreaterThan(0);

    actions.saveProfile.mockResolvedValueOnce({ error: "Nope" });
    await userEvent.type(screen.getByLabelText(en.nameLabel), "A");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Nope")).toBeInTheDocument();
  });

  it("keeps the edits and shows a message when the save action throws", async () => {
    const actions = renderView();
    actions.saveProfile.mockRejectedValueOnce(new Error("Failed to fetch"));
    const name = screen.getByLabelText(en.nameLabel);
    await userEvent.clear(name);
    await userEvent.type(name, "Aisyah R");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText(en.settingsSaveFailed)).toBeInTheDocument();
    expect(screen.getByLabelText(en.nameLabel)).toHaveValue("Aisyah R");
    expect(await screen.findByRole("button", { name: "Save profile" })).toBeEnabled();
  });

  it("leaves a redirect from the profile save (e.g. session ended) to Next.js and shows no error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const onCatch = vi.fn();
    const actions = fakes();
    actions.saveProfile.mockRejectedValueOnce(nextRedirectError("/login"));
    render(
      <RedirectCatcher onCatch={onCatch}>
        <SettingsView profile={profile} theme="light" isAdmin={false} actions={actions} />
      </RedirectCatcher>,
      { wrapper: Wrapper },
    );
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await vi.waitFor(() => expect(onCatch).toHaveBeenCalledWith(expect.objectContaining({ digest: "NEXT_REDIRECT;push;/login;307;" })));
    expect(screen.queryByText(en.settingsSaveFailed)).toBeNull();
    consoleError.mockRestore();
  });

  it("leaves a redirect from the theme save to Next.js and shows no error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const onCatch = vi.fn();
    const actions = fakes();
    actions.setThemePref.mockRejectedValueOnce(nextRedirectError("/login"));
    render(
      <RedirectCatcher onCatch={onCatch}>
        <SettingsView profile={profile} theme="light" isAdmin={false} actions={actions} />
      </RedirectCatcher>,
      { wrapper: Wrapper },
    );
    await userEvent.click(within(section("Appearance")).getByRole("radio", { name: "Dark" }));
    await vi.waitFor(() => expect(onCatch).toHaveBeenCalledWith(expect.objectContaining({ digest: "NEXT_REDIRECT;push;/login;307;" })));
    expect(screen.queryByText(en.settingsThemeFailed)).toBeNull();
    consoleError.mockRestore();
  });

  it("offers Light, Dark and Match device with the current one selected, and saves a change", async () => {
    const actions = renderView({ theme: "system" });
    const a = within(section("Appearance"));
    expect(a.getByRole("radio", { name: "Light" })).not.toBeChecked();
    expect(a.getByRole("radio", { name: "Dark" })).not.toBeChecked();
    expect(a.getByRole("radio", { name: "Match device" })).toBeChecked();
    await userEvent.click(a.getByRole("radio", { name: "Dark" }));
    expect(actions.setThemePref).toHaveBeenCalledWith("dark");
    expect(a.getByRole("radio", { name: "Dark" })).toBeChecked();
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("says the plan is Free and paid plans are coming", () => {
    renderView();
    const p = within(section("Plan"));
    expect(p.getByText("Free")).toBeInTheDocument();
    expect(p.getByText(/paid plans are coming/i)).toBeInTheDocument();
  });

  it("links the terms, privacy and contact email", () => {
    renderView();
    const h = within(section("Help and legal"));
    const hrefs = h.getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/terms", "/privacy", "mailto:anasfarhan00@gmail.com"]));
  });

  it("links to each section, Admin only for admins", () => {
    renderView();
    const nav = screen.getByRole("navigation", { name: "Settings sections" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Profile", "Account and security", "Appearance", "Plan", "Help and legal"]);
    expect(links.map((l) => l.getAttribute("href")?.replace(/^.*#/, "#"))).toEqual(["#settings-profile", "#settings-account", "#settings-appearance", "#settings-plan", "#settings-help"]);
    // Each link points at a section heading that is on the page.
    for (const l of links) expect(document.getElementById(l.getAttribute("href")!.replace(/^.*#/, ""))?.tagName).toBe("H2");
    cleanup();
    renderView({ isAdmin: true });
    const admin = within(screen.getByRole("navigation", { name: "Settings sections" })).getByRole("link", { name: "Admin" });
    expect(admin.getAttribute("href")).toMatch(/#settings-admin$/);
  });

  it("shows the Admin section only to admins", () => {
    renderView();
    expect(screen.queryByRole("heading", { level: 2, name: "Admin" })).not.toBeInTheDocument();
    cleanup();
    renderView({ isAdmin: true });
    const link = within(section("Admin")).getByRole("link");
    expect(link).toHaveAttribute("href", "/app/settings/admin");
  });
});
