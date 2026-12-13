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

  currentFree: "You're on the Free plan.",
  currentPro: "You're on Pro.",
  proUntil: (date: string) => `You're on Pro until ${date}.`,
  usageLabel: "What you're using",
  usagePages: (n: number, max: number | null) => (max === null ? `${n} pages` : `${n} of ${max} pages`),
  usageDecks: (n: number, max: number | null) => (max === null ? `${n} flashcard decks` : `${n} of ${max} flashcard decks`),
  usageQuizDecks: (n: number, max: number | null) => (max === null ? `${n} quiz decks` : `${n} of ${max} quiz decks`),
  usageStorage: (used: string, max: string) => `${used} of ${max} storage`,

  compareLabel: "Free and Pro compared",
  colFeature: "Feature",
  colFree: "Free",
  colPro: "Pro",
  rowPages: "Pages",
  rowDecks: "Flashcard decks",
  rowQuizDecks: "Quiz decks",
  rowQuestions: "Questions per quiz deck",
  rowSharing: "Collaboration",
  rowStorage: "Storage",
  rowEarly: "Early access to new features",
  rowPrice: "Price",
  unlimited: "Unlimited",
  yes: "Yes",
  no: "No",
  free: "Free",
  proPrice: (launch: string, regular: string) => `${launch} launch price (usually ${regular})`,
  buySoon: "Buying Pro is coming soon. For now, Pro comes with a promo code.",

  redeemLabel: "Promo code",
  redeemHint: "12 letters and numbers, like 7KQM-X3PA-9DTW.",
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
