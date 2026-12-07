import type { Rating } from "./samples";

/** State of the landing page's sample study session: which card is up, and whether its answer shows. */
export type StudyState = { index: number; revealed: boolean; done: boolean; ratings: Rating[] };

export type StudyAction = { type: "reveal" } | { type: "rate"; rating: Rating } | { type: "restart" };

export const initialStudy: StudyState = { index: 0, revealed: false, done: false, ratings: [] };

export function studyReducer(total: number) {
  return (state: StudyState, action: StudyAction): StudyState => {
    switch (action.type) {
      case "reveal":
        return state.done ? state : { ...state, revealed: true };
      case "rate": {
        if (!state.revealed || state.done) return state;
        const ratings = [...state.ratings, action.rating];
        const next = state.index + 1;
        return next >= total ? { index: state.index, revealed: true, done: true, ratings } : { index: next, revealed: false, done: false, ratings };
      }
      case "restart":
        return initialStudy;
    }
  };
}
