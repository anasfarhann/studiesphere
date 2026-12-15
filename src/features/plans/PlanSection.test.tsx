import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { planCopy as c } from "./copy";
import { GB, PRO_PRICE } from "./limits";
import { formatPlanDate, PlanSection } from "./PlanSection";
import type { CheckoutNotice, CheckoutState, MyPlan, RedeemState } from "./types";

type Redeem = (prev: RedeemState, form: FormData) => Promise<RedeemState>;

afterEach(cleanup);

const freePlan: MyPlan = { isPro: false, proUntil: null, paidPro: false, pages: 4, decks: 3, quizDecks: 1, storageBytes: 1.2 * GB, storageLimit: 2 * GB };
const proPlan: MyPlan = { ...freePlan, isPro: true, proUntil: "2027-03-12T10:00:00Z", pages: 42, decks: 1, quizDecks: 0, storageLimit: 10 * GB };

function renderPlan(plan: MyPlan, redeem = vi.fn<Redeem>(async () => null)) {
  const view = render(<PlanSection plan={plan} redeem={redeem} />, { wrapper: ({ children }) => <Providers mode="light">{children}</Providers> });
  return Object.assign(redeem, { container: view.container });
}

const usage = () => within(screen.getByRole("list", { name: c.usageLabel }));
const tiles = () => usage().getAllByRole("listitem");
const plans = () => screen.getByRole("list", { name: c.plansLabel });
const planCard = (name: string) => within(within(plans()).getByRole("heading", { name: new RegExp(`^${name}`), level: 3 }).closest("article")!);

describe("PlanSection on Free", () => {
  it("says the person is on the Free plan", () => {
    renderPlan(freePlan);
    expect(screen.getByText(c.statusFree)).toBeInTheDocument();
  });

  it("shows four usage tiles, each against its Free limit, with a bar for every limit", () => {
    renderPlan(freePlan);
    expect(tiles().map((li) => li.textContent)).toEqual(["4 of 5 pages", "3 of 3 flashcard decks", "1 of 3 quiz decks", "1.2 GB of 2 GB storage"]);
    for (const li of tiles()) expect(li.querySelector("[data-bar]")).not.toBeNull();
    // A full limit is marked, so it reads as "full" and not just "busy".
    expect(tiles()[1].querySelector("[data-bar]")).toHaveAttribute("data-full");
    expect(tiles()[0].querySelector("[data-bar]")).not.toHaveAttribute("data-full");
  });

  it("lists Free and Pro as two plan cards, with every row of the old comparison", () => {
    renderPlan(freePlan);
    expect(plans().children).toHaveLength(2);

    const free = planCard("Free");
    expect(free.getByText("RM0")).toBeInTheDocument();
    expect(free.getByText(c.freeNote)).toBeInTheDocument();
    for (const line of ["5 pages", "3 flashcard decks and 3 quiz decks", "10 questions per quiz", "2 GB of storage"]) expect(free.getByText(line)).toBeInTheDocument();
    const sharing = free.getByText(c.featureSharingOff).closest("li")!;
    expect(sharing).toHaveTextContent(c.notIncluded);

    const pro = planCard("Pro");
    expect(pro.getByText(PRO_PRICE.launch)).toBeInTheDocument();
    expect(pro.getByText(PRO_PRICE.regular).closest("s")).not.toBeNull();
    expect(pro.getByText(c.proNote)).toBeInTheDocument();
    for (const line of ["Unlimited pages", "Unlimited flashcard and quiz decks", "100 questions per quiz", "10 GB of storage", c.featureSharing, c.featureEarly]) {
      expect(pro.getByText(line)).toBeInTheDocument();
    }
  });

  it("marks Free as the current plan and offers no buy button: Pro says buying is coming soon", () => {
    renderPlan(freePlan);
    expect(planCard("Free").getByText(c.yourPlan)).toBeInTheDocument();
    expect(planCard("Pro").queryByText(c.yourPlan)).toBeNull();
    expect(planCard("Pro").getByText(c.proSoon)).toBeInTheDocument();
    expect(planCard("Pro").queryByRole("button")).toBeNull();
    expect(planCard("Free").queryByRole("button")).toBeNull();
    expect(screen.getByText(c.buySoon)).toBeInTheDocument();
  });
});

describe("PlanSection on Pro", () => {
  it("says until when, from a promo code", () => {
    renderPlan(proPlan);
    expect(screen.getByText(c.statusPro).closest("p")).toHaveTextContent(`${c.statusPro}${c.statusUntil("12 March 2027")}`);
  });

  it("shows usage without caps, singular where it is one, and a storage bar only", () => {
    renderPlan(proPlan);
    expect(tiles().map((li) => li.textContent)).toEqual(["42 pages", "1 flashcard deck", "0 quiz decks", "1.2 GB of 10 GB storage"]);
    expect(tiles().map((li) => li.querySelector("[data-bar]") !== null)).toEqual([false, false, false, true]);
  });

  it("marks Pro as the current plan, active until its end date, as status text and not a button", () => {
    renderPlan(proPlan);
    const pro = planCard("Pro");
    expect(pro.getByText(c.yourPlan)).toBeInTheDocument();
    expect(pro.getByText(c.activeUntil("12 March 2027"))).toBeInTheDocument();
    expect(pro.queryByRole("button")).toBeNull();
    expect(planCard("Free").getByText(c.freeStart)).toBeInTheDocument();
    expect(planCard("Free").queryByText(c.yourPlan)).toBeNull();
  });

  it("paid Pro has no end date", () => {
    renderPlan({ ...proPlan, proUntil: null, paidPro: true });
    expect(screen.getByText(c.statusPro)).toBeInTheDocument();
    expect(planCard("Pro").getByText(c.active)).toBeInTheDocument();
  });
});

describe("promo code", () => {
  it("redeems a code and confirms until when", async () => {
    const redeem = renderPlan(freePlan, vi.fn<Redeem>(async () => ({ ok: true, proUntil: "2027-03-12T10:00:00Z" })));
    const box = screen.getByRole("textbox", { name: c.redeemLabel });
    expect(box).toHaveAccessibleDescription(c.redeemHint);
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

describe("buying Pro", () => {
  type Checkout = (prev: CheckoutState) => Promise<CheckoutState>;

  function renderBuy(plan: MyPlan, checkout = vi.fn<Checkout>(async () => null), notice: CheckoutNotice | null = null) {
    render(<PlanSection plan={plan} redeem={vi.fn<Redeem>(async () => null)} checkout={checkout} notice={notice} />, {
      wrapper: ({ children }) => <Providers mode="light">{children}</Providers>,
    });
    return checkout;
  }

  it("puts a buy button on the Pro card for a Free person, in place of 'coming soon'", async () => {
    const checkout = renderBuy(freePlan);
    const button = planCard("Pro").getByRole("button", { name: c.buy(PRO_PRICE.launch) });
    expect(planCard("Pro").getByText(c.buyNote)).toBeInTheDocument();
    expect(planCard("Pro").queryByText(c.proSoon)).toBeNull();
    expect(screen.queryByText(c.buySoon)).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(checkout).toHaveBeenCalled());
  });

  it("shows why checkout couldn't open", async () => {
    renderBuy(freePlan, vi.fn<Checkout>(async () => ({ error: c.checkoutErrors.failed })));
    fireEvent.click(planCard("Pro").getByRole("button", { name: c.buy(PRO_PRICE.launch) }));
    expect(await screen.findByText(c.checkoutErrors.failed)).toBeInTheDocument();
  });

  it("offers no buy button to someone already on Pro", () => {
    renderBuy(proPlan);
    expect(planCard("Pro").queryByRole("button")).toBeNull();
  });

  it("says how the payment went when CHIP sends the person back", () => {
    renderBuy({ ...proPlan, proUntil: null, paidPro: true }, undefined, "paid");
    expect(screen.getByText(c.notice.paid)).toBeInTheDocument();
    cleanup();
    renderBuy(freePlan, undefined, "failed");
    expect(screen.getByRole("alert")).toHaveTextContent(c.notice.failed);
  });
});
