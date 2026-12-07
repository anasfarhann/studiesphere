import { readFileSync, readdirSync } from "node:fs";

/** Globs of files already converted to Astryx. Each migration task appends its own. */
export const MIGRATED: string[] = [
  "src/ui/kit.tsx",
  "src/ui/Button.tsx",
  "src/ui/Chip.tsx",
  "src/ui/Dialog.tsx",
  "src/ui/FlashNotice.tsx",
  "src/ui/Figure.tsx",
  "src/ui/AppRail.tsx",
  "src/ui/ShellRail.tsx",
  "src/ui/ShellFrame.tsx",
  "src/app/(app)/layout.tsx",
  "src/app/(app)/(shell)/layout.tsx",
  "src/app/dev/shell/page.tsx",
  "src/app/page.tsx",
  "src/features/landing/LandingPage.tsx",
  "src/features/landing/views.tsx",
  "src/features/landing/StudyCardDemo.tsx",
  "src/app/(auth)/AuthForm.tsx",
  "src/app/(auth)/AuthShell.tsx",
  "src/app/(auth)/fields.tsx",
  "src/app/(auth)/forgot-password/ForgotPasswordForm.tsx",
  "src/app/(auth)/reset-password/ResetPasswordForm.tsx",
  "src/app/(auth)/reset-password/page.tsx",
  "src/app/auth/recovery/RecoveryLanding.tsx",
  "src/ui/BrandPanel.tsx",
  "src/features/library/FolderActions.tsx",
  "src/features/library/NewPageForm.tsx",
  "src/features/library/PageActionsMenu.tsx",
  "src/features/library/PagePreview.tsx",
  "src/features/library/forms.tsx",
  "src/features/library/views.tsx",
  "src/app/dev/folder/page.tsx",
  "src/features/dashboard/Dashboard.tsx",
  "src/features/dashboard/MonthCalendar.tsx",
  "src/app/dev/dashboard/page.tsx",
  "src/app/(app)/(shell)/app/page.tsx",
  "src/features/timetable/ClassDialog.tsx",
  "src/features/timetable/DayList.tsx",
  "src/features/timetable/NowRule.tsx",
  "src/features/timetable/Timetable.tsx",
  "src/features/timetable/TodayClasses.tsx",
  "src/features/timetable/WeekGrid.tsx",
  "src/app/(app)/(shell)/app/timetable/page.tsx",
  "src/app/dev/timetable/page.tsx",
  "src/features/flashcards/bits.tsx",
  "src/features/flashcards/DecksView.tsx",
  "src/features/flashcards/DeckView.tsx",
  "src/features/flashcards/DueCards.tsx",
  "src/features/flashcards/StudySession.tsx",
  "src/app/(app)/(shell)/app/flashcards/**/*.tsx",
  "src/app/dev/flashcards/page.tsx",
  "src/features/quiz/QuizIndex.tsx",
  "src/features/quiz/QuizIndexView.tsx",
  "src/features/quiz/views.tsx",
  "src/app/(app)/(shell)/app/quiz/**/*.tsx",
  "src/app/dev/quiz/page.tsx",
  "src/canvas/react/Toolbar.tsx",
  "src/canvas/react/ToolOptions.tsx",
  "src/canvas/react/ColorSwatches.tsx",
  "src/canvas/react/ColorWheel.tsx",
  "src/canvas/react/TextStyleControls.tsx",
  "src/app/(app)/app/p/[pageId]/CanvasTitlePill.tsx",
  "src/app/(app)/app/p/[pageId]/SharePageButton.tsx",
  "src/app/**/*.tsx",
  "src/canvas/react/**/*.tsx",
];

// The Orbit S logo keeps its purple gradient.
const ALLOWED = [/(^|\/)src\/ui\/Logo\.tsx$/];

const RULES: { name: string; re: RegExp }[] = [
  { name: 'cx("…")', re: /\bcx\(\s*[^)]*?["'`][^"'`]*["'`]/g },
  { name: "colour literal", re: /#[0-9a-fA-F]{3,8}\b|\brgba?\(/g },
];

/**
 * Scans a JS expression starting at `i` (just after the opening "{" or "${") up to its matching "}".
 * Collects literal class text: any string literal, or template literal text, that is not only whitespace.
 * Returns the index of the closing brace.
 */
function scanExpr(src: string, start: number, found: string[]): number {
  let depth = 1;
  let i = start;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      const text = src.slice(i + 1, j);
      if (text.trim() !== "") found.push(src.slice(i, j + 1));
      i = j + 1;
    } else if (c === "`") {
      i++;
      let text = "";
      while (i < src.length && src[i] !== "`") {
        if (src[i] === "$" && src[i + 1] === "{") {
          if (text.trim() !== "") found.push("`" + text + "`");
          text = "";
          i = scanExpr(src, i + 2, found) + 1;
        } else {
          text += src[i] === "\\" ? src[i++ + 1] ?? "" : src[i];
          i++;
        }
      }
      if (text.trim() !== "") found.push("`" + text + "`");
      i++;
    } else {
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return i;
      i++;
    }
  }
  return i;
}

/** Returns one violation per offending className value or colour literal in a source string. */
export function checkSource(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/className\s*=\s*/g)) {
    const i = m.index + m[0].length;
    if (src[i] === '"' || src[i] === "'") {
      out.push(`className literal: ${src.slice(i, src.indexOf(src[i], i + 1) + 1)}`);
    } else if (src[i] === "{") {
      const found: string[] = [];
      scanExpr(src, i + 1, found);
      if (found.length) out.push(`className expression with literal ${found.join(", ")}`);
    }
  }
  for (const { name, re } of RULES) for (const m of src.matchAll(re)) out.push(`${name}: ${m[0].trim()}`);
  return out;
}

export function checkFile(path: string): string[] {
  if (ALLOWED.some((a) => a.test(path))) return [];
  return checkSource(readFileSync(path, "utf8")).map((v) => `${path}: ${v}`);
}

// Minimal glob: "**" crosses directories, "*" stays within one path segment.
export function globToRegExp(glob: string): RegExp {
  const src = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "\u0000")
    .replace(/\*\*/g, "\u0001")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, "(?:.*/)?")
    .replace(/\u0001/g, ".*");
  return new RegExp(`^${src}$`);
}

/** Files under src/ matched by one glob. */
export function matchGlob(glob: string, files = listSrc()): string[] {
  const re = globToRegExp(glob);
  return files.filter((f) => re.test(f));
}

/** Source files under src/. Test files are left out: they hold colours and fixtures as data, not styling. */
function listSrc(): string[] {
  return (readdirSync("src", { recursive: true }) as string[]).map((f) => `src/${f}`.replaceAll("\\", "/")).filter((f) => !/\.test\.tsx?$/.test(f));
}

export function migratedFiles(): string[] {
  const all = listSrc();
  return MIGRATED.flatMap((g) => matchGlob(g, all));
}
