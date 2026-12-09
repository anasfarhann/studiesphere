import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = "src/app";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "loading.tsx") out.push(dir);
  }
  return out;
}

/** The loading.tsx wraps every route below its folder, so it must sit beside exactly one page and no child route. */
describe("loading.tsx covers exactly one page", () => {
  const dirs = walk(root).filter((d) => !d.startsWith(join(root, "dev")));
  it("finds the app's loading files", () => {
    expect(dirs.length).toBeGreaterThanOrEqual(5);
  });
  it.each(dirs)("%s has a page.tsx and no child route segments", (dir) => {
    const entries = readdirSync(dir);
    expect(entries).toContain("page.tsx");
    const children = entries.filter((e) => statSync(join(dir, e)).isDirectory());
    expect(children).toEqual([]);
  });
});
