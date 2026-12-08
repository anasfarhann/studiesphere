import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ getMyProfile: vi.fn(), rpc: vi.fn(), notFound: vi.fn() }));
vi.mock("@/features/account/profile", () => ({ getMyProfile: h.getMyProfile }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ rpc: h.rpc })) }));
vi.mock("next/navigation", () => ({
  notFound: h.notFound.mockImplementation(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

import { loadAdmin, parseAdminQuery, requireAdmin } from "./queries";

beforeEach(() => {
  h.getMyProfile.mockReset();
  h.rpc.mockReset();
  h.notFound.mockClear();
});

describe("requireAdmin", () => {
  it("calls notFound for a non-admin", async () => {
    h.getMyProfile.mockResolvedValue({ is_admin: false });
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.notFound).toHaveBeenCalled();
  });

  it("returns the profile of an admin", async () => {
    h.getMyProfile.mockResolvedValue({ is_admin: true, id: "a" });
    await expect(requireAdmin()).resolves.toMatchObject({ id: "a" });
  });
});

describe("parseAdminQuery", () => {
  it("defaults", () => {
    expect(parseAdminQuery({})).toEqual({ search: "", role: null, plan: null, page: 1 });
  });
  it("drops an unknown role and a negative page", () => {
    expect(parseAdminQuery({ role: "wizard", page: "-3" })).toMatchObject({ role: null, page: 1 });
  });
  it("keeps a known role, plan and page, trims and caps search at 80", () => {
    const q = parseAdminQuery({ role: "teacher", plan: "free", page: "3", q: `  ${"x".repeat(100)}  ` });
    expect(q).toEqual({ search: "x".repeat(80), role: "teacher", plan: "free", page: 3 });
  });
  it("sends anything but a plain in-range page number to page 1", () => {
    for (const page of ["99999999999", "1e30", "2.5", " 3 ", "0", "10001", "+2"]) expect(parseAdminQuery({ page }).page).toBe(1);
    expect(parseAdminQuery({ page: "10000" }).page).toBe(10000);
  });
  it("treats 'any', repeated and non-numeric values as unset", () => {
    expect(parseAdminQuery({ role: "any", plan: "any", page: "abc" })).toEqual({ search: "", role: null, plan: null, page: 1 });
    expect(parseAdminQuery({ role: ["teacher", "parent"], page: ["2"] })).toMatchObject({ role: "teacher", page: 2 });
  });
});

describe("loadAdmin", () => {
  const row = { id: "u", email: "a@b.co", display_name: null, role: null, plan: "free", created_at: "2026-12-01T00:00:00Z", last_seen_at: null, storage_bytes: 0, total_count: 120 };
  const stats = { total_users: 120, new_this_week: 3, active_this_week: 9, paying_users: 0 };

  it("passes the page size and offset to admin_list_users", async () => {
    h.rpc.mockImplementation(async (fn: string) => (fn === "admin_stats" ? { data: [stats], error: null } : { data: [row], error: null }));
    const out = await loadAdmin({ search: "ai", role: "student", plan: null, page: 3 });
    expect(h.rpc).toHaveBeenCalledWith("admin_list_users", { p_search: "ai", p_role: "student", p_plan: null, p_limit: 50, p_offset: 100 });
    expect(out).toEqual({ users: [row], total: 120, stats });
  });

  it("reports total 0 when no rows match", async () => {
    h.rpc.mockImplementation(async (fn: string) => (fn === "admin_stats" ? { data: [stats], error: null } : { data: [], error: null }));
    expect((await loadAdmin({ search: "", role: null, plan: null, page: 1 })).total).toBe(0);
  });

  it("throws when an RPC fails", async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: "insufficient_privilege" } });
    await expect(loadAdmin({ search: "", role: null, plan: null, page: 1 })).rejects.toThrow(/insufficient_privilege/);
  });
});
