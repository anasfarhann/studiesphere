import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { accountCopy } from "@/features/account/copy";

vi.mock("@/features/landing/LandingPage", () => ({ LandingPage: () => <main>Landing</main> }));

import Home from "./page";

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

afterEach(cleanup);

// The first toast's region outlives cleanup, so the visit without a notice runs first.
describe("Home", () => {
  it("shows no notice on an ordinary visit", async () => {
    window.history.replaceState(null, "", "/");
    render(await Home({ searchParams: Promise.resolve({}) }), { wrapper: Wrapper });
    expect(screen.getByText("Landing")).toBeInTheDocument();
    expect(screen.queryByText("Your account and files have been deleted.")).toBeNull();
  });

  it("confirms a deleted account once, then drops the notice from the URL", async () => {
    window.history.replaceState(null, "", "/?notice=account-deleted");
    render(await Home({ searchParams: Promise.resolve({ notice: "account-deleted" }) }), { wrapper: Wrapper });
    expect(await screen.findByText(accountCopy.accountDeleted)).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });
});
