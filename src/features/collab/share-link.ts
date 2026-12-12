/** Invite tokens are 64 lowercase hex characters (two random UUIDs without dashes). */
const TOKEN = /^[0-9a-f]{64}$/;

/** Join path for an invite token. */
export function joinPath(token: string): string {
  return `/app/join/${token}`;
}

/** The full invite link, as copied and shown in the QR code. */
export function shareUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}${joinPath(token)}`;
}

/**
 * The token in whatever was pasted: a full invite link (any host, so a preview link works too), a path, or the
 * token alone. Null when nothing in it looks like a token.
 */
export function tokenFromInput(input: string): string | null {
  const text = input.trim();
  if (TOKEN.test(text.toLowerCase())) return text.toLowerCase();
  const m = /\/app\/join\/([0-9a-fA-F]{64})(?:[/?#]|$)/.exec(text);
  return m ? m[1].toLowerCase() : null;
}

export const isToken = (s: string) => TOKEN.test(s);

/** Owner plus up to four others. */
export const MAX_PEOPLE = 5;
