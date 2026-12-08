import { cleanup, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { adminCopy as c } from "./copy";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => createElement("a", { href, ...rest }, children),
}));

import { AdminView, formatBytes, formatDay } from "./AdminView";
import type { AdminStats, AdminUser } from "./types";

const user = (over: Partial<AdminUser> = {}): AdminUser => ({
  id: "u1",
  email: "aisyah@example.com",
  display_name: "Aisyah Rahman",
  role: "student",
  plan: "free",
  created_at: "2026-12-08T10:00:00Z",
  last_seen_at: "2026-12-07T10:00:00Z",
  storage_bytes: 1536,
  total_count: 1,
  ...over,
});
const stats: AdminStats = { total_users: 120, new_this_week: 7, active_this_week: 31, paying_users: 2 };
const query = { search: "", role: null, plan: null, page: 1 } as const;

afterEach(cleanup);

function renderView(props: Partial<Parameters<typeof AdminView>[0]> = {}) {
  return render(<AdminView users={[user()]} total={1} stats={stats} query={query} {...props} />, {
    wrapper: ({ children }) => <Providers mode="light">{children}</Providers>,
  });
}

describe("formatting", () => {
  it("formats storage", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(3 * 1024 ** 3)).toBe("3.0 GB");
  });
  it("formats a day in Kuala Lumpur", () => {
    expect(formatDay("2026-12-08T10:00:00Z")).toBe("8 Dec 2026");
    expect(formatDay("2026-12-08T17:00:00Z")).toBe("9 Dec 2026");
  });
});

describe("AdminView", () => {
  it("shows the four stat tiles", () => {
    renderView();
    const totals = screen.getByRole("region", { name: c.statsLabel });
    for (const [label, value] of [[c.statTotal, "120"], [c.statNew, "7"], [c.statActive, "31"], [c.statPaying, "2"]]) {
      const tile = within(totals).getByText(label).closest("li")!;
      expect(within(tile).getByText(value)).toBeTruthy();
    }
  });

  it("shows the columns and a formatted row", () => {
    renderView();
    for (const h of [c.colName, c.colEmail, c.colRole, c.colPlan, c.colSignedUp, c.colLastActive, c.colStorage]) {
      expect(screen.getByRole("columnheader", { name: h })).toBeTruthy();
    }
    const row = screen.getByRole("row", { name: /aisyah@example.com/ });
    expect(within(row).getByText("1.5 KB")).toBeTruthy();
    expect(within(row).getByText("8 Dec 2026")).toBeTruthy();
    expect(within(row).getByText("7 Dec 2026")).toBeTruthy();
    expect(within(row).getByText("Student")).toBeTruthy();
  });

  it("says Never when the user was never active", () => {
    renderView({ users: [user({ last_seen_at: null })] });
    expect(screen.getByText(c.never)).toBeTruthy();
  });

  it("has a GET form holding the current search", () => {
    const { container } = renderView({ query: { ...query, search: "aisyah", role: "teacher" } });
    const form = container.querySelector("form")!;
    expect(form.getAttribute("method")?.toLowerCase()).toBe("get");
    expect(form.getAttribute("action")).toBe("/app/settings/admin");
    expect((screen.getByLabelText(c.searchLabel) as HTMLInputElement).value).toBe("aisyah");
    expect(form.querySelector<HTMLInputElement>('input[name="q"]')).toBeTruthy();
    expect(form.querySelector<HTMLInputElement>('input[name="role"]')?.value).toBe("teacher");
  });

  it("has no paging links on a single page", () => {
    renderView();
    expect(screen.queryByRole("link", { name: c.next })).toBeNull();
    expect(screen.queryByRole("link", { name: c.previous })).toBeNull();
  });

  it("links to the next page, keeping the filters, when there are more rows", () => {
    renderView({ total: 120, query: { search: "a b", role: "student", plan: null, page: 1 } });
    const next = screen.getByRole("link", { name: c.next });
    expect(next.getAttribute("href")).toBe("/app/settings/admin?q=a+b&role=student&page=2");
    expect(screen.queryByRole("link", { name: c.previous })).toBeNull();
    expect(screen.getByText("Showing 1 to 1 of 120 users")).toBeTruthy();
  });

  it("links back on page 2 and not forward on the last page", () => {
    renderView({ total: 60, query: { ...query, page: 2 } });
    expect(screen.getByRole("link", { name: c.previous }).getAttribute("href")).toBe("/app/settings/admin");
    expect(screen.queryByRole("link", { name: c.next })).toBeNull();
  });

  it("shows an empty state", () => {
    renderView({ users: [], total: 0 });
    expect(screen.getByText(c.empty)).toBeTruthy();
  });

  it("past the last page: says so, links to page 1 with filters, and has no Previous/Next", () => {
    renderView({ users: [], total: 0, query: { search: "a", role: "student", plan: null, page: 7 } });
    expect(screen.getByText(c.emptyPage)).toBeTruthy();
    expect(screen.queryByText(c.empty)).toBeNull();
    expect(screen.getByRole("link", { name: c.firstPage }).getAttribute("href")).toBe("/app/settings/admin?q=a&role=student");
    expect(screen.queryByRole("link", { name: c.previous })).toBeNull();
    expect(screen.queryByRole("link", { name: c.next })).toBeNull();
  });
});
