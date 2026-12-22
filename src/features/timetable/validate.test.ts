import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { firstError, friendlyDbError, validateClass, weekdaysOf } from "./validate";

const ok = { title: " Maths ", weekday: "3", startsAt: "09:00", endsAt: "10:30", location: "  ", color: "#DCD6FA", subjectId: "" };

describe("validateClass", () => {
  it("accepts and normalises a valid class", () => {
    expect(validateClass(ok)).toEqual({
      ok: true,
      value: { title: "Maths", weekday: 3, onDate: null, startsAt: "09:00", endsAt: "10:30", location: null, color: "#DCD6FA", subjectId: null },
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

describe("validateClass: weekly or one date", () => {
  const today = "2026-12-09";
  const once = { ...ok, kind: "once", onDate: "2026-12-13" }; // a Sunday
  it("treats a missing or empty kind as weekly and ignores any posted date", () => {
    expect(validateClass({ ...ok, onDate: "2026-12-13" }, today)).toMatchObject({ ok: true, value: { weekday: 3, onDate: null } });
    expect(validateClass({ ...ok, kind: "", onDate: "junk" }, today)).toMatchObject({ ok: true, value: { weekday: 3, onDate: null } });
    expect(validateClass({ ...ok, kind: "weekly", onDate: "2026-12-13" }, today)).toMatchObject({ ok: true, value: { weekday: 3, onDate: null } });
  });
  it("rejects an unknown kind", () => {
    expect(validateClass({ ...ok, kind: "monthly" }, today)).toEqual({ ok: false, errors: { kind: copy.errors.repeatsInvalid } });
  });
  it("derives the weekday from a one-off's date, whatever weekday was posted", () => {
    expect(validateClass(once, today)).toMatchObject({ ok: true, value: { weekday: 7, onDate: "2026-12-13" } });
    expect(validateClass({ ...once, weekday: "" }, today)).toMatchObject({ ok: true, value: { weekday: 7 } });
    expect(validateClass({ ...once, weekday: "99", onDate: "2027-01-01" }, today)).toMatchObject({ ok: true, value: { weekday: 5, onDate: "2027-01-01" } });
  });
  it("reads kind and onDate from FormData", () => {
    const f = new FormData();
    Object.entries(once).forEach(([k, v]) => f.set(k, v));
    expect(validateClass(f, today)).toMatchObject({ ok: true, value: { weekday: 7, onDate: "2026-12-13" } });
  });
  it("requires a real date for a one-off", () => {
    for (const onDate of ["", "junk", "2026-02-29", "13/12/2026", "2026-12-13T00:00"])
      expect(validateClass({ ...once, onDate }, today)).toEqual({ ok: false, errors: { onDate: copy.errors.dateInvalid } });
  });
  it("bounds a one-off from 2000-01-01 to ten years from today", () => {
    expect(validateClass({ ...once, onDate: "2000-01-01" }, today).ok).toBe(true);
    expect(validateClass({ ...once, onDate: "1999-12-31" }, today)).toEqual({ ok: false, errors: { onDate: copy.errors.dateTooEarly } });
    expect(validateClass({ ...once, onDate: "2036-12-09" }, today).ok).toBe(true);
    expect(validateClass({ ...once, onDate: "2036-12-10" }, today)).toEqual({ ok: false, errors: { onDate: copy.errors.dateTooLate } });
    expect(validateClass({ ...once, onDate: "2038-02-28" }, "2028-02-29").ok).toBe(true);
    expect(validateClass({ ...once, onDate: "2038-03-01" }, "2028-02-29").ok).toBe(false);
  });
  it("orders a date error after the title", () => {
    const v = validateClass({ ...once, title: "", onDate: "junk" }, today);
    if (!v.ok) expect(firstError(v.errors)).toBe(copy.errors.titleRequired);
    const w = validateClass({ ...once, onDate: "junk", endsAt: "08:00" }, today);
    if (!w.ok) expect(firstError(w.errors)).toBe(copy.errors.dateInvalid);
  });
});

describe("friendlyDbError", () => {
  it("maps check constraints to field copy", () => {
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_title_check"' })).toBe(copy.errors.titleRequired);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_location_check"' })).toBe(copy.errors.locationTooLong);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_color_check"' })).toBe(copy.errors.colourInvalid);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_check"' })).toBe(copy.errors.endsBeforeStarts);
    expect(friendlyDbError({ code: "23514", message: 'violates check constraint "timetable_entries_on_date_check"' })).toBe(copy.errors.dateInvalid);
  });
  it("maps a missing folder and falls back to generic copy", () => {
    expect(friendlyDbError({ code: "23503", message: "fk" })).toBe(copy.errors.folderMissing);
    expect(friendlyDbError({ code: "42501", message: "rls" })).toBe(copy.errors.generic);
    expect(friendlyDbError(null)).toBe(copy.errors.generic);
  });
});

describe("weekdaysOf", () => {
  const form = (...days: string[]) => {
    const f = new FormData();
    days.forEach((d) => f.append("weekday", d));
    return f;
  };
  it("gives each picked day once, in week order", () => {
    expect(weekdaysOf(form("5", "1", "5", "3"))).toEqual([1, 3, 5]);
  });
  it("drops anything that isn't a weekday", () => {
    expect(weekdaysOf(form("0", "8", "2.5", "x", "2"))).toEqual([2]);
  });
});
