import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { planCopy as c } from "./copy";
import { GB } from "./limits";
import { formatPlanDate, PlanSection } from "./PlanSection";
import type { MyPlan, RedeemState } from "./types";

type Redeem = (prev: RedeemState, form: FormData) => Promise<RedeemState>;

afterEach(cleanup);

const freePlan: MyPlan = { isPro: false, proUntil: null, paidPro: false, pages: 4, decks: 3, quizDecks: 1, storageBytes: 1.2 * GB, storageLimit: 2 * GB };

function renderPlan(plan: MyPlan, redeem = vi.fn<Redeem>(async () => null)) {
  render(<PlanSection plan={plan} redeem={redeem} />, { wrapper: ({ children }) => <Providers mode="light">{children}</Providers> });
  return redeem;
}

describe("PlanSection", () => {
  it("shows the Free plan and what's used against its limits", () => {
    renderPlan(freePlan);
    expect(screen.getByText(c.currentFree)).toBeInTheDocument();
    const usage = within(screen.getByRole("list", { name: c.usageLabel }));
    expect(usage.getByText("4 of 5 pages")).toBeInTheDocument();
    expect(usage.getByText("3 of 3 flashcard decks")).toBeInTheDocument();
    expect(usage.getByText("1 of 3 quiz decks")).toBeInTheDocument();
    expect(usage.getByText("1.2 GB of 2 GB storage")).toBeInTheDocument();
  });

  it("shows Pro from a promo code with its end date and no caps", () => {
    renderPlan({ ...freePlan, isPro: true, proUntil: "2027-03-12T10:00:00Z", pages: 42, storageLimit: 10 * GB });
    expect(screen.getByText(c.proUntil("12 March 2027"))).toBeInTheDocument();
    expect(screen.getByText("42 pages")).toBeInTheDocument();
    expect(screen.getByText("1.2 GB of 10 GB storage")).toBeInTheDocument();
  });

  it("compares Free and Pro, with the launch price and buying marked as coming soon", () => {
    renderPlan(freePlan);
    const table = within(screen.getByRole("region", { name: c.compareLabel }));
    expect(table.getByText(c.rowSharing)).toBeInTheDocument();
    expect(table.getByText("RM19.90 launch price (usually RM29)")).toBeInTheDocument();
    expect(table.getByText("100")).toBeInTheDocument();
    expect(screen.getByText(c.buySoon)).toBeInTheDocument();
  });

  it("redeems a code and confirms until when", async () => {
    const redeem = renderPlan(freePlan, vi.fn<Redeem>(async () => ({ ok: true, proUntil: "2027-03-12T10:00:00Z" })));
    const box = screen.getByRole("textbox", { name: c.redeemLabel });
    fireEvent.change(box, { target: { value: "7kqm-x3pa-9dtw" } });
    fireEvent.click(screen.getByRole("button", { name: c.redeem }));
    expect(await screen.findByText(c.redeemed("12 March 2027"))).toBeInTheDocument();
    expect(redeem.mock.calls[0][1]).toBeInstanceOf(FormData);
    expect(redeem.mock.calls[0][1].get("code")).toBe("7kqm-x3pa-9dtw");
    await waitFor(() => expect(box).toHaveValue(""));
  });

  it("shows why a code didn't work", async () => {
    renderPlan(freePlan, vi.fn<Redeem>(async () => ({ error: c.errors.used })));
    fireEvent.change(screen.getByRole("textbox", { name: c.redeemLabel }), { target: { value: "7KQM-X3PA-9DTW" } });
    fireEvent.click(screen.getByRole("button", { name: c.redeem }));
    expect(await screen.findByText(c.errors.used)).toBeInTheDocument();
  });

  it("formats dates as the day in Kuala Lumpur", () => {
    expect(formatPlanDate("2027-03-11T17:00:00Z")).toBe("12 March 2027");
  });
});
