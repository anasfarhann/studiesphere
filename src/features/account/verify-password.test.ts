import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ createClient: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), updateUser: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: h.createClient }));

import { changePasswordWithCurrent, checkCurrentPassword, classifySignInError } from "./verify-password";

const session = { access_token: "fresh-access", refresh_token: "fresh-refresh" };

beforeEach(() => {
  h.signInWithPassword.mockReset().mockResolvedValue({ data: { session, user: { email: "a@b.co" } }, error: null });
  h.signOut.mockReset().mockResolvedValue({ error: null });
  h.updateUser.mockReset().mockResolvedValue({ data: { user: {} }, error: null });
  h.createClient.mockReset().mockReturnValue({ auth: { signInWithPassword: h.signInWithPassword, signOut: h.signOut, updateUser: h.updateUser } });
});

describe("classifySignInError", () => {
  it("calls only a credential failure wrong", () => {
    expect(classifySignInError({ code: "invalid_credentials", status: 400 })).toBe("wrong");
    expect(classifySignInError({ message: "Invalid login credentials", status: 400 })).toBe("wrong");
    expect(classifySignInError({ code: "over_request_rate_limit", status: 429 })).toBe("rate_limited");
    expect(classifySignInError({ status: 429, message: "Too many requests" })).toBe("rate_limited");
    expect(classifySignInError(new TypeError("fetch failed"))).toBe("unavailable");
    expect(classifySignInError({ name: "AuthRetryableFetchError", status: 0 })).toBe("unavailable");
    expect(classifySignInError({ code: "unexpected_failure", status: 500 })).toBe("unavailable");
  });
});

describe("checkCurrentPassword", () => {
  it("signs in on a throwaway client that keeps no session, then signs only that session out", async () => {
    expect(await checkCurrentPassword("A@b.co", "hunter22")).toEqual({ status: "ok" });
    expect(h.createClient.mock.calls[0][2].auth).toMatchObject({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ss-password-check" });
    expect(h.signInWithPassword).toHaveBeenCalledWith({ email: "A@b.co", password: "hunter22" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(h.signOut).not.toHaveBeenCalledWith({ scope: "global" });
  });

  it("reports wrong, rate limited and unavailable apart", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "invalid_credentials", status: 400 } });
    expect((await checkCurrentPassword("a@b.co", "nope")).status).toBe("wrong");
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "over_request_rate_limit", status: 429 } });
    expect((await checkCurrentPassword("a@b.co", "x")).status).toBe("rate_limited");
    h.signInWithPassword.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await checkCurrentPassword("a@b.co", "x")).status).toBe("unavailable");
    expect((await checkCurrentPassword("a@b.co", "")).status).toBe("wrong");
    expect((await checkCurrentPassword("", "x")).status).toBe("unavailable");
  });
});

describe("changePasswordWithCurrent", () => {
  it("updates the password on the fresh sign-in's session and hands that session back", async () => {
    expect(await changePasswordWithCurrent("a@b.co", "hunter22", "correct horse")).toEqual({ status: "ok", session });
    expect(h.createClient).toHaveBeenCalledTimes(1);
    expect(h.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
    expect(h.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(h.updateUser.mock.invocationCallOrder[0]);
    // Handed to the cookie session, so not revoked.
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("does not update when the check fails", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "over_request_rate_limit", status: 429 } });
    expect((await changePasswordWithCurrent("a@b.co", "hunter22", "correct horse")).status).toBe("rate_limited");
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("reports a refused update and ends the throwaway session", async () => {
    const error = { code: "reauthentication_needed", status: 400 };
    h.updateUser.mockResolvedValueOnce({ data: { user: null }, error });
    expect(await changePasswordWithCurrent("a@b.co", "hunter22", "correct horse")).toEqual({ status: "update_failed", error });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
