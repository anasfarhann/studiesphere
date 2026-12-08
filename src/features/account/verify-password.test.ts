import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ createClient: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: h.createClient }));

import { verifyCurrentPassword } from "./verify-password";

beforeEach(() => {
  h.signInWithPassword.mockReset().mockResolvedValue({ data: { session: { access_token: "x" }, user: { email: "a@b.co" } }, error: null });
  h.signOut.mockReset().mockResolvedValue({ error: null });
  h.createClient.mockReset().mockReturnValue({ auth: { signInWithPassword: h.signInWithPassword, signOut: h.signOut } });
});

describe("verifyCurrentPassword", () => {
  it("signs in on a throwaway client that keeps no session, then signs only that session out", async () => {
    expect(await verifyCurrentPassword("A@b.co", "hunter22")).toBe(true);
    const options = h.createClient.mock.calls[0][2];
    expect(options.auth).toMatchObject({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ss-password-check" });
    expect(h.signInWithPassword).toHaveBeenCalledWith({ email: "A@b.co", password: "hunter22" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("is false for a wrong password, a thrown request or an empty input", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "invalid_credentials" } });
    expect(await verifyCurrentPassword("a@b.co", "nope")).toBe(false);
    h.signInWithPassword.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await verifyCurrentPassword("a@b.co", "x")).toBe(false);
    expect(await verifyCurrentPassword("", "x")).toBe(false);
    expect(await verifyCurrentPassword("a@b.co", "")).toBe(false);
    expect(h.signOut).not.toHaveBeenCalledWith({ scope: "global" });
  });
});
