import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { CONTACT_EMAIL } from "@/lib/site";
import { fakeBucket } from "../../../tests/stubs/fake-supabase";
import { accountCopy } from "./copy";

const ME = "11111111-1111-4111-8111-111111111111";
const EMAIL = "Aisyah@Example.com";
/** The JWT claims' email: up to an hour stale after an email change, so never used for the password check. */
const CLAIMS_EMAIL = "old-address@example.com";
const FRESH = { access_token: "fresh-access", refresh_token: "fresh-refresh" };
const WRONG = { status: "wrong", error: { code: "invalid_credentials" } };

const h = vi.hoisted(() => ({
  verify: vi.fn<(userId: string, email: string, password: string) => Promise<{ status: string; error?: unknown }>>(),
  changePw: vi.fn<(userId: string, email: string, current: string, next: string) => Promise<{ status: string; error?: unknown; session?: unknown }>>(),
  authUser: vi.fn(),
  setSession: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  admin: null as unknown,
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));

vi.mock("@/lib/auth", () => ({ getUser: vi.fn(async () => ({ id: ME, email: CLAIMS_EMAIL })) }));
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: vi.fn(async () => ({ auth: { getUser: h.authUser, updateUser: h.updateUser, signOut: h.signOut, setSession: h.setSession } })),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => h.admin) }));
vi.mock("./verify-password", () => ({ checkCurrentPassword: h.verify, changePasswordWithCurrent: h.changePw }));
vi.mock("next/navigation", () => ({ redirect: h.redirect }));
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers({ origin: "http://evil.example", host: "localhost:3000" })) }));

import { changeEmail, changePassword, deleteAccount, signOutEverywhere } from "./security-actions";

function form(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
}

function adminWith(bucket: ReturnType<typeof fakeBucket>) {
  const deleteUser = vi.fn(async () => ({ data: {}, error: null }));
  h.admin = { storage: bucket.storage, auth: { admin: { deleteUser } } };
  return deleteUser;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://studiesphere.app");
  h.authUser.mockReset().mockResolvedValue({ data: { user: { id: ME, email: EMAIL } }, error: null });
  h.verify.mockReset().mockResolvedValue({ status: "ok" });
  h.changePw.mockReset().mockResolvedValue({ status: "ok", session: FRESH });
  h.setSession.mockReset().mockResolvedValue({ data: {}, error: null });
  h.updateUser.mockReset().mockResolvedValue({ data: {}, error: null });
  h.signOut.mockReset().mockResolvedValue({ error: null });
  h.redirect.mockClear();
  h.admin = null;
});
afterEach(() => vi.unstubAllEnvs());

describe("changeEmail", () => {
  const good = { email: " new@example.com ", current_password: "hunter22" };

  it("refuses a wrong current password without updating", async () => {
    h.verify.mockResolvedValue(WRONG);
    expect(await changeEmail(form(good))).toEqual({ error: "Current password is incorrect" });
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("says a rate limit or an outage is that, not a wrong password", async () => {
    h.verify.mockResolvedValueOnce({ status: "rate_limited", error: { status: 429 } });
    expect(await changeEmail(form(good))).toEqual({ error: en.rateLimited });
    h.verify.mockResolvedValueOnce({ status: "unavailable", error: new TypeError("fetch failed") });
    expect(await changeEmail(form(good))).toEqual({ error: en.networkError });
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("checks the password of the account's current email from Supabase, not the token's or a form field", async () => {
    await changeEmail(form({ ...good, email: CLAIMS_EMAIL }));
    expect(h.verify).toHaveBeenCalledWith(ME, EMAIL, "hunter22");
  });

  it("returns an error and changes nothing when the account cannot be read", async () => {
    h.authUser.mockResolvedValueOnce({ data: { user: null }, error: { name: "AuthRetryableFetchError", status: 0 } });
    expect(await changeEmail(form(good))).toEqual({ error: en.networkError });
    h.authUser.mockResolvedValueOnce({ data: { user: { id: "someone-else", email: EMAIL } }, error: null });
    expect(await changeEmail(form(good))).toEqual({ error: en.authGenericError });
    expect(h.verify).not.toHaveBeenCalled();
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("checks the password of the session's own email, never a form field", async () => {
    await changeEmail(form({ ...good, current_email: "victim@example.com" }));
    expect(h.verify).toHaveBeenCalledWith(ME, EMAIL, "hunter22");
  });

  it("refuses an invalid email or the current one", async () => {
    expect(await changeEmail(form({ ...good, email: "not-an-email" }))).toEqual({ error: en.invalidEmail });
    expect(await changeEmail(form({ ...good, email: " aisyah@EXAMPLE.com " }))).toEqual({ error: accountCopy.emailSame });
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("asks Supabase to confirm the new email, with a link back to the canonical site", async () => {
    expect(await changeEmail(form(good))).toEqual({});
    expect(h.updateUser).toHaveBeenCalledWith({ email: "new@example.com" }, { emailRedirectTo: "https://studiesphere.app/auth/callback" });
  });

  it("maps a Supabase error to friendly copy", async () => {
    h.updateUser.mockResolvedValue({ data: null, error: { code: "email_address_invalid", message: "raw" } });
    expect(await changeEmail(form(good))).toEqual({ error: en.invalidEmail });
  });
});

describe("changePassword", () => {
  const good = { current_password: "hunter22", new_password: "correct horse", confirm_password: "correct horse" };

  it("refuses a wrong current password", async () => {
    h.changePw.mockResolvedValue(WRONG);
    expect(await changePassword(form(good))).toEqual({ error: "Current password is incorrect" });
    expect(h.changePw).toHaveBeenCalledWith(ME, EMAIL, "hunter22", "correct horse");
    expect(h.setSession).not.toHaveBeenCalled();
  });

  it("returns an error and changes nothing when the account cannot be read", async () => {
    h.authUser.mockResolvedValueOnce({ data: { user: null }, error: new TypeError("fetch failed") });
    expect(await changePassword(form(good))).toEqual({ error: en.networkError });
    expect(h.changePw).not.toHaveBeenCalled();
    expect(h.setSession).not.toHaveBeenCalled();
  });

  it("says a rate limit or an outage is that, not a wrong password", async () => {
    h.changePw.mockResolvedValueOnce({ status: "rate_limited", error: { status: 429 } });
    expect(await changePassword(form(good))).toEqual({ error: en.rateLimited });
    h.changePw.mockResolvedValueOnce({ status: "unavailable", error: new TypeError("fetch failed") });
    expect(await changePassword(form(good))).toEqual({ error: en.networkError });
  });

  it("needs 8 or more characters, a different password and a matching confirmation", async () => {
    expect(await changePassword(form({ ...good, new_password: "short12", confirm_password: "short12" }))).toEqual({ error: accountCopy.passwordTooShort });
    expect(await changePassword(form({ ...good, new_password: "hunter22", confirm_password: "hunter22" }))).toEqual({ error: en.samePassword });
    expect(await changePassword(form({ ...good, confirm_password: "correct horsf" }))).toEqual({ error: en.passwordsDontMatch });
    expect(h.changePw).not.toHaveBeenCalled();
  });

  it("changes the password through the fresh sign-in, never the cookie session, and keeps this browser signed in", async () => {
    expect(await changePassword(form({ ...good, new_password: "12345678", confirm_password: "12345678" }))).toEqual({});
    expect(h.changePw).toHaveBeenCalledWith(ME, EMAIL, "hunter22", "12345678");
    expect(h.updateUser).not.toHaveBeenCalled();
    expect(h.setSession).toHaveBeenCalledWith(FRESH);
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.redirect).not.toHaveBeenCalled();
  });

  it("says to sign in again on this device when the new session could not be stored", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = { name: "AuthSessionMissingError", message: "Auth session missing!" };
    h.setSession.mockResolvedValueOnce({ data: { session: null, user: null }, error });
    expect(await changePassword(form(good))).toEqual({ notice: accountCopy.passwordChangedSignInAgain });
    expect(consoleError).toHaveBeenCalledWith(expect.any(String), error);
    h.setSession.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await changePassword(form(good))).toEqual({ notice: accountCopy.passwordChangedSignInAgain });
    consoleError.mockRestore();
  });

  it("explains a re-authentication demand honestly and maps other refusals", async () => {
    h.changePw.mockResolvedValueOnce({ status: "update_failed", error: { code: "reauthentication_needed" } });
    expect(await changePassword(form(good))).toEqual({ error: accountCopy.reauthNeeded });
    h.changePw.mockResolvedValueOnce({ status: "update_failed", error: { code: "same_password" } });
    expect(await changePassword(form(good))).toEqual({ error: en.samePassword });
    expect(h.setSession).not.toHaveBeenCalled();
  });
});

describe("signOutEverywhere", () => {
  it("revokes every session, then goes home", async () => {
    await expect(signOutEverywhere()).rejects.toThrow("NEXT_REDIRECT /");
    expect(h.signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(h.redirect).toHaveBeenCalledWith("/");
  });

  it("reports a failure and stays", async () => {
    h.signOut.mockResolvedValue({ error: { message: "offline" } });
    expect(await signOutEverywhere()).toEqual({ error: accountCopy.signOutFailed });
    expect(h.redirect).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  const good = { confirm_email: "  aisyah@example.COM ", current_password: "hunter22" };
  const many = () => {
    const files: Record<string, number> = { "22222222-2222-4222-8222-222222222222/keep.png": 1 };
    for (let i = 0; i < 150; i++) files[`${ME}/f${String(i).padStart(3, "0")}.png`] = 1;
    for (let i = 0; i < 120; i++) files[`${ME}/page/sub/g${String(i).padStart(3, "0")}.png`] = 1;
    return files;
  };

  it("requires the typed email to match the account email", async () => {
    const deleteUser = adminWith(fakeBucket(many()));
    expect(await deleteAccount(form({ ...good, confirm_email: "someone@example.com" }))).toEqual({ error: accountCopy.deleteEmailMismatch });
    expect(h.verify).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("refuses a wrong current password and deletes nothing", async () => {
    const bucket = fakeBucket(many());
    const deleteUser = adminWith(bucket);
    h.verify.mockResolvedValue(WRONG);
    expect(await deleteAccount(form(good))).toEqual({ error: "Current password is incorrect" });
    expect(h.verify).toHaveBeenCalledWith(ME, EMAIL, "hunter22");
    expect(bucket.list).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("compares the typed email with the account's current email from Supabase, not the token's", async () => {
    const deleteUser = adminWith(fakeBucket({}));
    expect(await deleteAccount(form({ ...good, confirm_email: CLAIMS_EMAIL }))).toEqual({ error: accountCopy.deleteEmailMismatch });
    expect(h.verify).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("returns an error and deletes nothing when the account cannot be read", async () => {
    const bucket = fakeBucket(many());
    const deleteUser = adminWith(bucket);
    h.authUser.mockResolvedValueOnce({ data: { user: null }, error: new TypeError("fetch failed") });
    expect(await deleteAccount(form(good))).toEqual({ error: en.networkError });
    expect(h.verify).not.toHaveBeenCalled();
    expect(bucket.list).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("says a rate limit or an outage is that, and deletes nothing", async () => {
    const bucket = fakeBucket(many());
    const deleteUser = adminWith(bucket);
    h.verify.mockResolvedValueOnce({ status: "rate_limited", error: { status: 429 } });
    expect(await deleteAccount(form(good))).toEqual({ error: en.rateLimited });
    h.verify.mockResolvedValueOnce({ status: "unavailable", error: new TypeError("fetch failed") });
    expect(await deleteAccount(form(good))).toEqual({ error: en.networkError });
    expect(bucket.list).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("returns an error when the admin client is not configured", async () => {
    h.admin = null;
    expect(await deleteAccount(form(good))).toEqual({ error: accountCopy.deleteUnavailable.replace("{email}", CONTACT_EMAIL) });
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("removes every file under the user's folder in batches of 100, deletes the user, signs out and goes home with a notice", async () => {
    const bucket = fakeBucket(many());
    const deleteUser = adminWith(bucket);
    await expect(deleteAccount(form(good))).rejects.toThrow("NEXT_REDIRECT /?notice=account-deleted");
    expect(bucket.storageFrom).toHaveBeenCalledWith("attachments");
    for (const [, o] of bucket.list.mock.calls) expect(o.limit).toBe(100);
    expect(bucket.list).toHaveBeenCalledWith(ME, expect.objectContaining({ offset: 100 }));
    expect(bucket.list).toHaveBeenCalledWith(`${ME}/page/sub`, expect.objectContaining({ offset: 100 }));
    const batches = bucket.remove.mock.calls.map(([paths]) => paths);
    expect(batches.map((b) => b.length)).toEqual([100, 100, 70]);
    expect(batches.flat().every((p) => p.startsWith(`${ME}/`))).toBe(true);
    expect([...bucket.store.keys()]).toEqual(["22222222-2222-4222-8222-222222222222/keep.png"]);
    expect(deleteUser).toHaveBeenCalledWith(ME);
    expect(h.signOut).toHaveBeenCalled();
    expect(h.redirect).toHaveBeenCalledWith("/?notice=account-deleted");
  });

  it("deletes a user with no files", async () => {
    const deleteUser = adminWith(fakeBucket({}));
    await expect(deleteAccount(form(good))).rejects.toThrow("NEXT_REDIRECT /");
    expect(deleteUser).toHaveBeenCalledWith(ME);
  });

  it("stops before deleting the user when a list fails", async () => {
    const bucket = fakeBucket(many(), { failListAt: `${ME}/page/sub` });
    const deleteUser = adminWith(bucket);
    expect(await deleteAccount(form(good))).toEqual({ error: accountCopy.deleteStorageFailed });
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.redirect).not.toHaveBeenCalled();
  });

  it("stops before deleting the user when a removal fails", async () => {
    const bucket = fakeBucket(many(), { failRemoveBatch: 2 });
    const deleteUser = adminWith(bucket);
    expect(await deleteAccount(form(good))).toEqual({ error: accountCopy.deleteStorageFailed });
    expect(bucket.remove).toHaveBeenCalledTimes(2);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("stops when a file is still there after removal", async () => {
    const bucket = fakeBucket(many());
    bucket.remove.mockImplementation(async (paths: string[]) => ({ data: paths.slice(1).map((name) => ({ name })), error: null }));
    const deleteUser = adminWith(bucket);
    expect(await deleteAccount(form(good))).toEqual({ error: accountCopy.deleteStorageFailed });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("reports a failed user deletion and stays signed in", async () => {
    const deleteUser = adminWith(fakeBucket({}));
    deleteUser.mockResolvedValue({ data: null, error: { message: "nope" } } as never);
    expect(await deleteAccount(form(good))).toEqual({ error: accountCopy.deleteFailed });
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.redirect).not.toHaveBeenCalled();
  });
});
