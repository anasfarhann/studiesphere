import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CONTACT_EMAIL, TERMS_VERSION } from "@/lib/site";
import PrivacyPage, { metadata as privacyMeta } from "./privacy/page";
import TermsPage, { metadata as termsMeta } from "./terms/page";

afterEach(cleanup);

describe.each([
  ["terms", TermsPage, termsMeta],
  ["privacy", PrivacyPage, privacyMeta],
])("%s page", (_name, Page, meta) => {
  it("has one h1, no draft label, the plain-English note, the contact link and the last-updated date", () => {
    render(<Page />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByText(/Draft/)).toBeNull();
    expect(screen.getByText("This text is written in plain English. It has not been reviewed by a lawyer and may change.")).toBeTruthy();
    const mail = screen.getAllByRole("link").find((a) => a.getAttribute("href") === `mailto:${CONTACT_EMAIL}`);
    expect(mail).toBeTruthy();
    const time = document.querySelector("time");
    expect(time?.getAttribute("datetime")).toBe(TERMS_VERSION);
    expect(time?.textContent).toBe("9 December 2026");
    expect(screen.getByText(/Last updated/)).toBeTruthy();
  });

  it("links back home and exports a title and description", () => {
    render(<Page />);
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href") === "/")).toBe(true);
    expect(meta.title).toBeTruthy();
    expect(meta.description).toBeTruthy();
  });
});

describe("privacy content", () => {
  it("has an Under 18 heading, says there is no minimum age, and names the storage", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", { name: /Under 18/ })).toBeTruthy();
    expect(screen.getByText(/no minimum age/i)).toBeTruthy();
    expect(screen.getByText(/parent or guardian knows/i)).toBeTruthy();
    expect(screen.getByText(/Singapore/)).toBeTruthy();
    expect(screen.getByText(/Vercel/)).toBeTruthy();
  });
});

describe("terms content", () => {
  it("says payments are not live", () => {
    render(<TermsPage />);
    const section = screen.getByRole("heading", { name: /Free plan now/ }).closest("section")!;
    expect(within(section).getByText(/Payments are not live yet/)).toBeTruthy();
  });
});

describe("privacy page extras", () => {
  it("explains cookies and that sign-in emails are sent through Supabase", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", { level: 2, name: "Cookies and emails" })).toBeTruthy();
    expect(screen.getByText(/keep you signed in/)).toBeTruthy();
    expect(screen.getByText(/light or dark/)).toBeTruthy();
    expect(screen.getByText(/sent through Supabase/)).toBeTruthy();
  });
});
