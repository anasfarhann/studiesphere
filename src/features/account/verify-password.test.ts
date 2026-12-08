import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ createClient: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), updateUser: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: h.createClient }));

import { changePasswordWithCurrent, checkCurrentPassword, classifySignInError } from "./verify-password";

const session = { access_token: "fresh-access", refresh_token: "fresh-refresh" };
const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  h.signInWithPassword.mockReset().mockResolvedValue({ data: { session, user: { id: ME, email: "a@b.co" } }, error: null });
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
    expect(await checkCurrentPassword(ME, "A@b.co", "hunter22")).toEqual({ status: "ok" });
    expect(h.createClient.mock.calls[0][2].auth).toMatchObject({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ss-password-check" });
    expect(h.signInWithPassword).toHaveBeenCalledWith({ email: "A@b.co", password: "hunter22" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(h.signOut).not.toHaveBeenCalledWith({ scope: "global" });
  });

  it("calls a sign-in that lands on another account wrong, and ends that session", async () => {
    // The session's email may be stale, and the old address may now belong to someone else.
    h.signInWithPassword.mockResolvedValueOnce({ data: { session, user: { id: OTHER, email: "a@b.co" } }, error: null });
    expect((await checkCurrentPassword(ME, "a@b.co", "their-password")).status).toBe("wrong");
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("reports wrong, rate limited and unavailable apart", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "invalid_credentials", status: 400 } });
    expect((await checkCurrentPassword(ME, "a@b.co", "nope")).status).toBe("wrong");
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "over_request_rate_limit", status: 429 } });
    expect((await checkCurrentPassword(ME, "a@b.co", "x")).status).toBe("rate_limited");
    h.signInWithPassword.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await checkCurrentPassword(ME, "a@b.co", "x")).status).toBe("unavailable");
    expect((await checkCurrentPassword(ME, "a@b.co", "")).status).toBe("wrong");
    expect((await checkCurrentPassword(ME, "", "x")).status).toBe("unavailable");
  });
});

describe("changePasswordWithCurrent", () => {
  it("updates the password on the fresh sign-in's session and hands that session back", async () => {
    expect(await changePasswordWithCurrent(ME, "a@b.co", "hunter22", "correct horse")).toEqual({ status: "ok", session });
    expect(h.createClient).toHaveBeenCalledTimes(1);
    expect(h.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
    expect(h.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(h.updateUser.mock.invocationCallOrder[0]);
    // Handed to the cookie session, so not revoked.
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("does not update when the check fails", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "over_request_rate_limit", status: 429 } });
    expect((await changePasswordWithCurrent(ME, "a@b.co", "hunter22", "correct horse")).status).toBe("rate_limited");
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("never changes the password of another account the email signed into", async () => {
    h.signInWithPassword.mockResolvedValueOnce({ data: { session, user: { id: OTHER, email: "a@b.co" } }, error: null });
    expect(await changePasswordWithCurrent(ME, "a@b.co", "their-password", "correct horse")).toEqual({ status: "wrong" });
    expect(h.updateUser).not.toHaveBeenCalled();
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("reports a refused update and ends the throwaway session", async () => {
    const error = { code: "reauthentication_needed", status: 400 };
    h.updateUser.mockResolvedValueOnce({ data: { user: null }, error });
    expect(await changePasswordWithCurrent(ME, "a@b.co", "hunter22", "correct horse")).toEqual({ status: "update_failed", error });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
