import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ClassDialog } from "./ClassDialog";
import type { TimetableActions, TimetableEntry } from "./types";

afterEach(cleanup);

const folders = [{ id: "s1", name: "Biology" }];
const mk = () => vi.fn<TimetableActions["create"]>().mockResolvedValue(null);
const actions = () => ({ create: mk(), update: mk(), remove: mk() });
const entry: TimetableEntry = { id: "e1", title: "Biology lab", weekday: 3, onDate: null, startsAt: "09:00", endsAt: "11:00", location: "Lab 2", color: "#C9EEDB", subjectId: "s1" };

it("labels every field and offers the palette as a radio group", () => {
  render(<ClassDialog folders={folders} defaultWeekday={2} actions={actions()} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Add class" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Title" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Day" })).toHaveTextContent("Tuesday");
  // On a fine pointer Astryx TimeInput is a typed field (the browser's time picker on touch), set to 24-hour notation.
  expect(screen.getByLabelText("Starts")).toHaveValue("09:00");
  expect(screen.getByLabelText("Ends")).toHaveValue("10:00");
  expect(screen.getByRole("textbox", { name: "Location" })).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Colour" })).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(6);
  expect(screen.getByRole("radio", { name: "Lavender" })).toBeChecked();
  expect(screen.getByRole("combobox", { name: "Folder" })).toHaveTextContent("No folder");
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
  await userEvent.click(screen.getByRole("combobox", { name: "Folder" }));
  await userEvent.click(screen.getByRole("option", { name: "Biology" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  });
  expect(a.create).toHaveBeenCalledTimes(1);
  const form = a.create.mock.calls[0][1] as FormData;
  expect(Object.fromEntries(form)).toMatchObject({ title: "Maths", weekday: "1", startsAt: "09:00", endsAt: "10:00", color: "#C9EEDB", subjectId: "s1" });
  expect(onClose).toHaveBeenCalled();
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
  expect(screen.getByRole("combobox", { name: "Day" })).toHaveTextContent("Wednesday");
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
