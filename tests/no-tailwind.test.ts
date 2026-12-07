import { describe, expect, it } from "vitest";
import { MIGRATED, checkFile, checkSource, matchGlob } from "./no-tailwind";

const flagged = [
  `<div className="p-4 bg-ink" />`,
  `<div className={"p-4"} />`,
  "<div className={'p-4'} />",
  "<div className={`p-4`} />",
  `<div className={cond ? "a" : "b"} />`,
  `<div className={cond && "a"} />`,
  `<div className={clsx("a")} />`,
  `<div className={cx("p-4", styles.a)} />`,
  `<div className={styles.a + " p-4"} />`,
  `<div className={["p-4", styles.a].join(" ")} />`,
  "<div className={`${styles.a} p-4`} />",
  `<div className={styles.a + ${"`"}x${"`"}} />`,
];
const allowed = [
  `<div className={styles.card} />`,
  `<div className={[styles.a, styles.b].join(" ")} />`,
  `<div className={styles.a + " " + styles.b} />`,
  "<div className={`${styles.a} ${styles.b}`} />",
  `<div className={cond ? styles.a : styles.b} />`,
  `<div className={cond ? styles.a : undefined} data-x="y" />`,
];

describe("styling guard", () => {
  it.each(flagged)("flags %s", (src) => expect(checkSource(src).length).toBeGreaterThan(0));
  it.each(allowed)("allows %s", (src) => expect(checkSource(src)).toEqual([]));
  it("flags colour literals", () => {
    expect(checkSource(`<p style={{ color: "#fff" }} />`)).toHaveLength(1);
    expect(checkSource(`const c = "rgb(0,0,0)";`)).toHaveLength(1);
  });
  it("allows the Orbit S logo", () => {
    expect(checkFile("src/ui/Logo.tsx")).toEqual([]);
  });
});

describe("glob matcher", () => {
  it("matches single-segment and recursive patterns", () => {
    expect(matchGlob("src/ui/*.tsx")).toContain("src/ui/Logo.tsx");
    expect(matchGlob("src/ui/*.tsx").every((f) => f.split("/").length === 3)).toBe(true);
    expect(matchGlob("src/**/*.tsx")).toEqual(expect.arrayContaining(["src/ui/Logo.tsx", "src/app/layout.tsx"]));
    expect(matchGlob("src/**/*.tsx").some((f) => f.split("/").length > 3)).toBe(true);
    expect(matchGlob("src/nothing/**/*.tsx")).toEqual([]);
  });
});

describe("migrated files", () => {
  it.each(MIGRATED)("%s matches at least one file", (g) => expect(matchGlob(g).length).toBeGreaterThan(0));
  it("are all clean", () => {
    for (const g of MIGRATED) for (const f of matchGlob(g)) expect(checkFile(f), f).toEqual([]);
  });
});
