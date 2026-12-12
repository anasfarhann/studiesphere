import { describe, expect, it } from "vitest";
import { isToken, joinPath, shareUrl, tokenFromInput } from "./share-link";

const tok = "a".repeat(32) + "0123456789abcdef".repeat(2);

describe("share links", () => {
  it("builds the join path and full link", () => {
    expect(joinPath(tok)).toBe(`/app/join/${tok}`);
    expect(shareUrl("https://studiesphere.app/", tok)).toBe(`https://studiesphere.app/app/join/${tok}`);
  });

  it("reads a token from a link, a path or the token itself", () => {
    expect(tokenFromInput(`  https://x.vercel.app/app/join/${tok}  `)).toBe(tok);
    expect(tokenFromInput(`/app/join/${tok.toUpperCase()}?from=qr`)).toBe(tok);
    expect(tokenFromInput(tok.toUpperCase())).toBe(tok);
    expect(tokenFromInput("https://example.com/app/join/abc")).toBeNull();
    expect(tokenFromInput("")).toBeNull();
    expect(isToken(tok)).toBe(true);
    expect(isToken("nope")).toBe(false);
  });
});
