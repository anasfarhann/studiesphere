import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassDialog } from "./ClassDialog";
import type { TimetableActions, TimetableEntry } from "./types";

afterEach(cleanup);

const folders = [{ id: "s1", name: "Biology" }];
const mk = () => vi.fn<TimetableActions["create"]>().mockResolvedValue(null);
const actions = () => ({ create: mk(), update: mk(), remove: mk() });
const entry: TimetableEntry = { id: "e1", title: "Biology lab", weekday: 3, onDate: null, startsAt: "09:00", endsAt: "11:00", location: "Lab 2", color: "#C9EEDB", subjectId: "s1" };

/** The chip for a weekday: a checkbox on a new class, a radio when editing. */
const day = (name: string) => screen.getByLabelText(name);

it("labels every field and offers the palette as a radio group", () => {
  render(<ClassDialog folders={folders} defaultWeekday={2} actions={actions()} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Add class" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Title" })).toBeInTheDocument();
  expect(day("Tuesday")).toBeChecked();
  // On a fine pointer Astryx TimeInput is a typed field (the browser's time picker on touch), set to 24-hour notation.
  expect(screen.getByLabelText("Starts")).toHaveValue("09:00");
  expect(screen.getByLabelText("Ends")).toHaveValue("10:00");
  expect(screen.getByRole("textbox", { name: "Location" })).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Colour" })).toBeInTheDocument();
  expect(within(screen.getByRole("radiogroup", { name: "Colour" })).getAllByRole("radio")).toHaveLength(6);
  expect(screen.getByRole("radio", { name: "Lavender" })).toBeChecked();
  expect(screen.getByRole("combobox", { name: "Notes folder" })).toHaveTextContent("No folder");
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
});

it("blocks typing past the title and location limits with native maxlength", () => {
  render(<ClassDialog folders={folders} defaultWeekday={1} actions={actions()} onClose={() => {}} />);
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveAttribute("maxlength", "80");
  expect(screen.getByRole("textbox", { name: "Location" })).toHaveAttribute("maxlength", "60");
});

it("shows field errors and does not submit when the title is empty or ends before starts", async () => {
  const a = actions();
  render(<ClassDialog folders={folders} defaultWeekday={1} actions={a} onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "11:00" } });
  fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "10:00" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  expect(a.create).not.toHaveBeenCalled();
  expect(screen.getByText("Add a title")).toBeInTheDocument();
  expect(screen.getByText("Ends must be after starts")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveAttribute("aria-invalid", "true");
});

it("submits a valid class and closes", async () => {
  const a = actions();
  const onClose = vi.fn();
  render(<ClassDialog folders={folders} defaultWeekday={1} actions={a} onClose={onClose} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Maths" } });
  fireEvent.click(screen.getByRole("radio", { name: "Mint" }));
  await userEvent.click(screen.getByRole("combobox", { name: "Notes folder" }));
  await userEvent.click(screen.getByRole("option", { name: "Biology" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  expect(a.create).toHaveBeenCalledTimes(1);
  const form = a.create.mock.calls[0][1] as FormData;
  expect(Object.fromEntries(form)).toMatchObject({ title: "Maths", weekday: "1", startsAt: "09:00", endsAt: "10:00", color: "#C9EEDB", subjectId: "s1" });
  expect(onClose).toHaveBeenCalled();
});

it("a new class can repeat on several days, and needs at least one", async () => {
  const a = actions();
  render(<ClassDialog folders={folders} defaultWeekday={1} actions={a} onClose={() => {}} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Maths" } });
  await userEvent.click(day("Monday"));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  expect(a.create).not.toHaveBeenCalled();
  expect(screen.getByText("Pick a day")).toBeInTheDocument();

  await userEvent.click(day("Friday"));
  await userEvent.click(day("Wednesday"));
  expect(screen.queryByText("Pick a day")).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  expect((a.create.mock.calls[0][1] as FormData).getAll("weekday")).toEqual(["3", "5"]);
});

it("editing keeps one day: picking another replaces it", async () => {
  render(<ClassDialog entry={entry} folders={folders} defaultWeekday={1} actions={actions()} onClose={() => {}} />);
  await userEvent.click(day("Friday"));
  expect(day("Friday")).toBeChecked();
  expect(day("Wednesday")).not.toBeChecked();
});

it("keeps the dialog open and shows the server's message on failure", async () => {
  const a = actions();
  a.create.mockResolvedValue({ error: "Couldn't save the class. Try again." });
  const onClose = vi.fn();
  render(<ClassDialog folders={folders} defaultWeekday={1} actions={a} onClose={onClose} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Maths" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  // Astryx keeps its own empty live region in the page, so find this alert by its text.
  expect(screen.getByText("Couldn't save the class. Try again.").closest('[role="alert"]')).not.toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});

it("edit mode: prefilled, links to notes, saves with the id and deletes", async () => {
  const a = actions();
  render(<ClassDialog entry={entry} folders={folders} defaultWeekday={1} actions={a} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Edit class" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Biology lab");
  expect(day("Wednesday")).toBeChecked();
  expect(screen.getByLabelText("Starts")).toHaveValue("09:00");
  expect(screen.getByRole("radio", { name: "Mint" })).toBeChecked();
  expect(screen.getByRole("link", { name: "Open notes" })).toHaveAttribute("href", "/app/s/s1");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
  expect(Object.fromEntries(a.update.mock.calls[0][1] as FormData)).toMatchObject({ id: "e1", title: "Biology lab" });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  expect(Object.fromEntries(a.remove.mock.calls[0][1] as FormData)).toEqual({ id: "e1" });
});

const oneOff: TimetableEntry = { ...entry, id: "e2", title: "Maths exam", weekday: 7, onDate: "2026-12-13" };
const posted = (fn: ReturnType<typeof mk>) => Object.fromEntries(fn.mock.calls[0][1] as FormData);
const dateBox = () => screen.getByLabelText("Date", { selector: "input:not([type=hidden])" });
const hiddenDate = () => document.querySelector<HTMLInputElement>('input[name="onDate"]');
async function save(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}
async function replaceDate(text: string) {
  await userEvent.click(dateBox());
  await userEvent.keyboard("{Control>}a{/Control}");
  await userEvent.keyboard(text);
  await userEvent.tab();
}

describe("repeats", () => {
  it("a new class repeats every week by default and posts kind weekly with its day", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={2} defaultDate="2026-12-15" actions={a} onClose={() => {}} />);
    expect(screen.getByRole("radiogroup", { name: "Repeats" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Every week" })).toBeChecked();
    expect(screen.queryByLabelText("Date", { selector: "input:not([type=hidden])" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Maths" } });
    await save("Add class");
    expect(posted(a.create)).toMatchObject({ kind: "weekly", weekday: "2" });
    expect(posted(a.create)).not.toHaveProperty("onDate");
  });

  it("One date hides Day, shows the date field set to the given default and posts kind once with the date", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={2} defaultDate="2026-12-15" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    expect(screen.queryByLabelText("Monday")).toBeNull();
    expect(dateBox()).toHaveValue("15 December 2026");
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Maths exam" } });
    await save("Add class");
    expect(posted(a.create)).toMatchObject({ kind: "once", onDate: "2026-12-15", title: "Maths exam" });
    expect(posted(a.create)).not.toHaveProperty("weekday");
  });

  it("without a default date, One date starts on today in Kuala Lumpur", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:30 UTC on 9 December is already 10 December in Kuala Lumpur.
    vi.setSystemTime(new Date("2026-12-09T23:30:00Z"));
    try {
      render(<ClassDialog folders={folders} defaultWeekday={3} actions={actions()} onClose={() => {}} />);
      await userEvent.click(screen.getByRole("radio", { name: "One date" }));
      expect(hiddenDate()).toHaveValue("2026-12-10");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads a typed date day-first and posts it", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    await replaceDate("03/01/2027");
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Extra class" } });
    await save("Add class");
    expect(posted(a.create)).toMatchObject({ kind: "once", onDate: "2027-01-03" });
  });

  it("an unreadable typed date is never posted and blocks saving", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Extra class" } });
    await replaceDate("30/02/2027");
    expect(hiddenDate()).toHaveValue("");
    await save("Add class");
    expect(a.create).not.toHaveBeenCalled();
    expect(screen.getAllByText("Enter a date like 14 December 2026").length).toBeGreaterThan(0);
  });

  it("a date out of range shows the specific message and does not submit", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Extra class" } });
    await replaceDate("01/01/1999");
    await save("Add class");
    expect(a.create).not.toHaveBeenCalled();
    expect(screen.getAllByText("Pick a date from 2000 onwards").length).toBeGreaterThan(0);
  });

  it("switching back to Every week shows Day again and posts weekly without a date", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={4} defaultDate="2026-12-17" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    await userEvent.click(screen.getByRole("radio", { name: "Every week" }));
    expect(day("Thursday")).toBeChecked();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "PE" } });
    await save("Add class");
    expect(posted(a.create)).toMatchObject({ kind: "weekly", weekday: "4" });
    expect(posted(a.create)).not.toHaveProperty("onDate");
  });
  it("switching from One date to Every week sets Day to the chosen date's weekday", async () => {
    const a = actions();
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    await replaceDate("03/01/2027"); // a Sunday
    await userEvent.click(screen.getByRole("radio", { name: "Every week" }));
    expect(day("Sunday")).toBeChecked();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Revision" } });
    await save("Add class");
    expect(posted(a.create)).toMatchObject({ kind: "weekly", weekday: "7" });
  });
});

describe("switching to One date follows the chosen weekday", () => {
  it("editing a weekly Wednesday class: One date starts on that week's Wednesday, not the viewed day", async () => {
    render(<ClassDialog entry={entry} folders={folders} defaultWeekday={1} defaultDate="2026-12-07" actions={actions()} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    expect(dateBox()).toHaveValue("9 December 2026");
  });

  it("picking Thursday then One date gives that Thursday", async () => {
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-07" actions={actions()} onClose={() => {}} />);
    await userEvent.click(day("Monday"));
    await userEvent.click(day("Thursday"));
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    expect(dateBox()).toHaveValue("10 December 2026");
  });

  it("keeps a date the user already picked in this dialog", async () => {
    render(<ClassDialog folders={folders} defaultWeekday={1} defaultDate="2026-12-07" actions={actions()} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    await replaceDate("03/01/2027");
    await userEvent.click(screen.getByRole("radio", { name: "Every week" }));
    await userEvent.click(screen.getByRole("radio", { name: "One date" }));
    expect(dateBox()).toHaveValue("3 January 2027");
  });
});

describe("edit preserves kind", () => {
  it("editing a weekly class posts kind weekly", async () => {
    const a = actions();
    render(<ClassDialog entry={entry} folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: "Every week" })).toBeChecked();
    await save("Save");
    expect(posted(a.update)).toMatchObject({ id: "e1", kind: "weekly", weekday: "3" });
    expect(posted(a.update)).not.toHaveProperty("onDate");
  });

  it("editing a one-off opens on its date and posts kind once with that date", async () => {
    const a = actions();
    render(<ClassDialog entry={oneOff} folders={folders} defaultWeekday={1} defaultDate="2026-12-14" actions={a} onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: "One date" })).toBeChecked();
    expect(screen.queryByLabelText("Monday")).toBeNull();
    expect(dateBox()).toHaveValue("13 December 2026");
    await save("Save");
    expect(posted(a.update)).toMatchObject({ id: "e2", kind: "once", onDate: "2026-12-13" });
  });

  it("a one-off switched to every week keeps its date's weekday", async () => {
    const a = actions();
    render(<ClassDialog entry={oneOff} folders={folders} defaultWeekday={1} actions={a} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "Every week" }));
    expect(day("Sunday")).toBeChecked();
    await save("Save");
    expect(posted(a.update)).toMatchObject({ id: "e2", kind: "weekly", weekday: "7" });
    expect(posted(a.update)).not.toHaveProperty("onDate");
  });
});
