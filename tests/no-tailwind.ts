import { readFileSync, readdirSync } from "node:fs";

/** Globs of files already converted to Astryx. Each migration task appends its own. */
export const MIGRATED: string[] = [];

// The Orbit S logo keeps its purple gradient.
const ALLOWED = [/(^|\/)src\/ui\/Logo\.tsx$/];

const RULES: { name: string; re: RegExp }[] = [
  { name: 'className="…"', re: /className\s*=\s*"[^"]*"/g },
  { name: "className={'…'}", re: /className\s*=\s*\{\s*'[^']*'\s*\}/g },
  { name: "className={`…`}", re: /className\s*=\s*\{\s*`[^`]*`\s*\}/g },
  { name: 'cx("…")', re: /\bcx\(\s*[^)]*?["'`][^"'`]*["'`]/g },
  { name: "colour literal", re: /#[0-9a-fA-F]{3,8}\b|\brgba?\(/g },
];

/** Returns one violation per offending match in a source string. */
export function checkSource(src: string): string[] {
  const out: string[] = [];
  for (const { name, re } of RULES) for (const m of src.matchAll(re)) out.push(`${name}: ${m[0].trim()}`);
  return out;
}

export function checkFile(path: string): string[] {
  if (ALLOWED.some((a) => a.test(path))) return [];
  return checkSource(readFileSync(path, "utf8")).map((v) => `${path}: ${v}`);
}

// Minimal glob: "**" crosses directories, "*" stays within one path segment.
function globToRegExp(glob: string): RegExp {
  const src = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "\u0000")
    .replace(/\*\*/g, "\u0001")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, "(?:.*/)?")
    .replace(/\u0001/g, ".*");
  return new RegExp(`^${src}$`);
}

export function migratedFiles(): string[] {
  if (MIGRATED.length === 0) return [];
  const all = (readdirSync("src", { recursive: true }) as string[]).map((f) => `src/${f}`.replaceAll("\\", "/"));
  const res = MIGRATED.map(globToRegExp);
  return all.filter((f) => res.some((r) => r.test(f)));
}
