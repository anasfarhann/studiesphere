import type { PlanLimitCode } from "./limits";

/** Copy for plans, limits and promo codes. */
export const planCopy = {
  limit: {
    pages: "The Free plan holds 5 pages. Delete one, or redeem a Pro promo code in Settings for unlimited pages.",
    decks: "The Free plan holds 3 flashcard decks. Delete one, or redeem a Pro promo code in Settings for unlimited decks.",
    quiz_decks: "The Free plan holds 3 quiz decks. Delete one, or redeem a Pro promo code in Settings for unlimited quiz decks.",
    questions: "On the Free plan a quiz deck holds 10 questions. Pro raises that to 100; you can redeem a promo code in Settings.",
    sharing: "Sharing is part of Pro. You can redeem a promo code in Settings to get it.",
  } satisfies Record<PlanLimitCode, string>,

  statusFree: "You're on the Free plan",
  statusPro: "You're on Pro",
  statusUntil: (date: string) => ` until ${date}`,

  usageLabel: "What you're using",
  /** A usage tile's caption under its number: "of 5 pages" against a limit, "pages" without one. */
  usagePages: (n: number, max: number | null) => (max === null ? (n === 1 ? "page" : "pages") : `of ${max} pages`),
  usageDecks: (n: number, max: number | null) => (max === null ? (n === 1 ? "flashcard deck" : "flashcard decks") : `of ${max} flashcard decks`),
  usageQuizDecks: (n: number, max: number | null) => (max === null ? (n === 1 ? "quiz deck" : "quiz decks") : `of ${max} quiz decks`),
  usageStorage: (max: string) => `of ${max} storage`,

  plansLabel: "Plans",
  yourPlan: "Your plan",
  freeName: "Free",
  proName: "Pro",
  freePrice: "RM0",
  freeNote: "To try it out",
  proNote: "Launch price · pay once, Pro for good",
  usualPrice: "Usual price",
  notIncluded: "Not included: ",
  featurePages: (n: number) => (Number.isFinite(n) ? `${n} pages` : "Unlimited pages"),
  featureDecks: (decks: number, quizDecks: number) =>
    Number.isFinite(decks) ? `${decks} flashcard decks and ${quizDecks} quiz decks` : "Unlimited flashcard and quiz decks",
  featureQuestions: (n: number) => `${n} questions per quiz`,
  featureStorage: (size: string) => `${size} of storage`,
  featureSharing: "Share pages and study together",
  featureSharingOff: "Sharing pages with classmates",
  featureEarly: "New features first",
  freeStart: "Every account starts here",
  freeCurrent: "Your current plan",
  proSoon: "Buying Pro is coming soon. Redeem a promo code below.",
  active: "Active",
  activeUntil: (date: string) => `Active until ${date}`,
  buySoon: "Buying Pro in the app is coming soon. For now, Pro comes with a promo code.",

  buy: (price: string) => `Get Pro for ${price}`,
  buyNote: "You pay once on CHIP's secure page, by FPX online banking, DuitNow QR, e-wallet or card.",
  checkoutErrors: {
    off: "Buying Pro isn't open yet. You can redeem a promo code below.",
    no_email: "Your account needs an email address before you can buy Pro.",
    already_pro: "You already have Pro.",
    failed: "Couldn't open checkout. Try again in a moment.",
  },
  notice: {
    paid: "Payment received. You're on Pro.",
    pending: "Your payment isn't confirmed yet. If you paid, Pro shows here within a few minutes.",
    failed: "The payment didn't go through. You can try again.",
  },

  promoTitle: "Have a promo code?",
  redeemLabel: "Promo code",
  redeemHint: "12 letters and numbers",
  redeemPlaceholder: "7KQM-X3PA-9DTW",
  redeem: "Redeem",
  redeemed: (date: string) => `Code redeemed. You're on Pro until ${date}.`,
  errors: {
    empty: "Enter a promo code.",
    format: "A promo code has 12 letters and numbers, like 7KQM-X3PA-9DTW.",
    notFound: "That code doesn't exist. Check it and try again.",
    used: "That code has already been used.",
    generic: "Couldn't redeem the code. Try again.",
  },
};
