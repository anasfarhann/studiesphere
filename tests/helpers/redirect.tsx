import { Component, type ReactNode } from "react";

/** The error a server action's client promise rejects with after the action called redirect() (Next 16: "NEXT_REDIRECT;type;url;status;"). */
export function nextRedirectError(url = "/", type: "push" | "replace" = "push"): Error & { digest: string } {
  return Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${type};${url};307;`, handled: true });
}

/** Stands in for Next's RedirectBoundary: records what reached it instead of navigating. */
export class RedirectCatcher extends Component<{ onCatch: (error: unknown) => void; children: ReactNode }, { caught: boolean }> {
  state = { caught: false };
  static getDerivedStateFromError() {
    return { caught: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onCatch(error);
  }
  render() {
    return this.state.caught ? null : this.props.children;
  }
}
