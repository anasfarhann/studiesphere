import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const isClient = (f: string) => /^\s*["']use client["']/.test(readFileSync(`src/features/quiz/${f}`, "utf8"));

describe("quiz index client boundary", () => {
  it("keeps QuizIndexView a server component and only HostedList (useRise) on the client", () => {
    expect(isClient("QuizIndexView.tsx")).toBe(false);
    expect(isClient("HostedList.tsx")).toBe(true);
  });
});
