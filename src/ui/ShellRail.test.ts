import { describe, expect, it } from "vitest";
import { railSection } from "./ShellRail";

describe("railSection", () => {
  it("maps each app route to its rail item", () => {
    expect(railSection("/app")).toBe("home");
    expect(railSection("/app/s/abc")).toBe("folders");
    expect(railSection("/app/n/abc")).toBe("folders");
    expect(railSection("/app/timetable")).toBe("timetable");
    expect(railSection("/app/flashcards/d1/study")).toBe("flashcards");
    expect(railSection("/app/quiz/r1")).toBe("quiz");
  });
});
