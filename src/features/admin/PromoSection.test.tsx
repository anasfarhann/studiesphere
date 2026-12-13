import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { adminCopy as c } from "./copy";
import { PromoSection } from "./PromoSection";
import type { PromoCode, PromoState } from "./types";

type Create = (prev: PromoState, form: FormData) => Promise<PromoState>;

afterEach(cleanup);

const code = (over: Partial<PromoCode> = {}): PromoCode => ({
  code: "M4RT-2BXE-HNQ8",
  months: 3,
  note: "Launch week",
  created_at: "2026-12-10T02:00:00Z",
  redeemed_at: null,
  redeemed_by_name: null,
  redeemed_by_email: null,
  ...over,
});

function renderSection(codes: PromoCode[], create = vi.fn<Create>(async () => null)) {
  render(<PromoSection codes={codes} create={create} />, { wrapper: ({ children }) => <Providers mode="light">{children}</Providers> });
  return create;
}

describe("PromoSection", () => {
  it("lists recent codes and who used them", () => {
    renderSection([code(), code({ code: "7KQM-X3PA-9DTW", redeemed_at: "2026-12-11T09:30:00Z", redeemed_by_name: "Aisyah Rahman" })]);
    const region = within(screen.getByRole("region", { name: c.promoTitle }));
    expect(region.getByText("M4RT-2BXE-HNQ8")).toBeInTheDocument();
    expect(region.getByText(c.promoUnused)).toBeInTheDocument();
    expect(region.getByText(/^Aisyah Rahman, /)).toBeInTheDocument();
  });

  it("says when there are no codes yet", () => {
    renderSection([]);
    expect(screen.getByText(c.promoEmpty)).toBeInTheDocument();
  });

  it("makes codes and shows them with a copy button", async () => {
    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    const create = renderSection([], vi.fn<Create>(async () => ({ codes: ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"] })));
    fireEvent.change(screen.getByRole("textbox", { name: c.promoNote }), { target: { value: "For the study club" } });
    fireEvent.click(screen.getByRole("button", { name: c.promoCreate }));
    const heading = await screen.findByText(c.promoMade(2));
    const status = within(heading.closest('[role="status"]') as HTMLElement);
    expect(status.getByText("DDDD-EEEE-FFFF")).toBeInTheDocument();
    const sent = create.mock.calls[0][1];
    expect(sent.get("count")).toBe("10");
    expect(sent.get("months")).toBe("1");
    expect(sent.get("note")).toBe("For the study club");
    fireEvent.click(status.getByRole("button", { name: c.promoCopy }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("AAAA-BBBB-CCCC\nDDDD-EEEE-FFFF"));
  });

  it("shows a field error beside the field", async () => {
    renderSection([], vi.fn<Create>(async () => ({ error: "Write a note of 80 characters or fewer.", field: "note" })));
    fireEvent.click(screen.getByRole("button", { name: c.promoCreate }));
    expect(await screen.findByText("Write a note of 80 characters or fewer.")).toBeInTheDocument();
  });
});
