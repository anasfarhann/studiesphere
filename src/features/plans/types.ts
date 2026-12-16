/** The signed-in person's plan and usage, as the plan section shows it. */
export type MyPlan = {
  isPro: boolean;
  proUntil: string | null;
  /** True when Pro comes from a paid plan rather than a promo code's end date. */
  paidPro: boolean;
  pages: number;
  decks: number;
  quizDecks: number;
  storageBytes: number;
  storageLimit: number;
};

export type RedeemState = { error: string } | { ok: true; proUntil: string } | null;

/** Starting checkout either sends the person to CHIP (a redirect) or comes back with why it couldn't. */
export type CheckoutState = { error: string } | null;

/** The notice Settings > Plan shows after CHIP sends the person back. */
export type CheckoutNotice = "paid" | "pending" | "failed";
