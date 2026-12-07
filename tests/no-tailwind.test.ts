import { describe, expect, it } from "vitest";
import { MIGRATED, checkFile, checkSource, migratedFiles } from "./no-tailwind";

describe("styling guard", () => {
  it("flags string-literal class names", () => {
    expect(checkSource(`<div className="p-4 bg-ink" />`)).toHaveLength(1);
    expect(checkSource("<div className={'p-4'} />")).toHaveLength(1);
    expect(checkSource("<div className={`p-4`} />")).toHaveLength(1);
    expect(checkSource(`<div className={cx("p-4", styles.a)} />`)).toHaveLength(1);
  });
  it("flags colour literals", () => {
    expect(checkSource(`<p style={{ color: "#fff" }} />`)).toHaveLength(1);
    expect(checkSource(`const c = "rgb(0,0,0)";`)).toHaveLength(1);
  });
  it("allows CSS Module references", () => {
    expect(checkSource(`<div className={styles.card} />`)).toHaveLength(0);
    expect(checkSource(`<div className={[styles.a, styles.b].join(" ")} />`)).toHaveLength(0);
  });
  it("allows the Orbit S logo", () => {
    expect(checkFile("src/ui/Logo.tsx")).toEqual([]);
  });
  it("every migrated file is clean", () => {
    for (const f of migratedFiles()) expect(checkFile(f), f).toEqual([]);
    expect(Array.isArray(MIGRATED)).toBe(true);
  });
});
