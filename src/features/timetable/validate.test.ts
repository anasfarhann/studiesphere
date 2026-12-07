import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { firstError, friendlyDbError, validateClass } from "./validate";

const ok = { title: " Maths ", weekday: "3", startsAt: "09:00", endsAt: "10:30", location: "  ", color: "#DCD6FA", subjectId: "" };

describe("validateClass", () => {
  it("accepts and normalises a valid class", () => {
    expect(validateClass(ok)).toEqual({
      ok: true,
      value: { title: "Maths", weekday: 3, startsAt: "09:00", endsAt: "10:30", location: null, color: "#DCD6FA", subjectId: null },
    });
  });
  it("reads FormData and keeps a linked folder", () => {
    const f = new FormData();
    Object.entries({ ...ok, subjectId: "abc", location: "Room 4", startsAt: "09:00:00" }).forEach(([k, v]) => f.set(k, v));
    const v = validateClass(f);
    expect(v.ok && v.value).toMatchObject({ subjectId: "abc", location: "Room 4", startsAt: "09:00" });
  });
  it("requires a title of at most 80 characters", () => {
    expect(validateClass({ ...ok, title: "   " })).toEqual({ ok: false, errors: { title: copy.errors.titleRequired } });
    expect(validateClass({ ...ok, title: "x".repeat(81) })).toEqual({ ok: false, errors: { title: copy.errors.titleTooLong } });
    expect(validateClass({ ...ok, title: "x".repeat(80) }).ok).toBe(true);
  });
  it("requires a weekday from 1 to 7", () => {
    for (const weekday of ["0", "8", "1.5", ""]) expect(validateClass({ ...ok, weekday }).ok).toBe(false);
  });
  it("requires ends after starts", () => {
    expect(validateClass({ ...ok, endsAt: "09:00" })).toEqual({ ok: false, errors: { endsAt: copy.errors.endsBeforeStarts } });
    expect(validateClass({ ...ok, endsAt: "08:00" }).ok).toBe(false);
    expect(validateClass({ ...ok, startsAt: "" })).toEqual({ ok: false, errors: { startsAt: copy.errors.timeInvalid } });
  });
  it("limits the location to 60 characters", () => {
    expect(validateClass({ ...ok, location: "y".repeat(61) })).toEqual({ ok: false, errors: { location: copy.errors.locationTooLong } });
  });
  it("requires a hex colour", () => {
    expect(validateClass({ ...ok, color: "red" }).ok).toBe(false);
  });
  it("reports the first error in field order", () => {
    const v = validateClass({ ...ok, title: "", endsAt: "08:00" });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(firstError(v.errors)).toBe(copy.errors.titleRequired);
  });
});

describe("friendlyDbError", () => {
  it("maps check constraints to field copy", () => {
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_title_check"' })).toBe(copy.errors.titleRequired);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_location_check"' })).toBe(copy.errors.locationTooLong);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_color_check"' })).toBe(copy.errors.colourInvalid);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_check"' })).toBe(copy.errors.endsBeforeStarts);
  });
  it("maps a missing folder and falls back to generic copy", () => {
    expect(friendlyDbError({ code: "23503", message: "fk" })).toBe(copy.errors.folderMissing);
    expect(friendlyDbError({ code: "42501", message: "rls" })).toBe(copy.errors.generic);
    expect(friendlyDbError(null)).toBe(copy.errors.generic);
  });
});
