import { cleanup, render, screen } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { PageArrival } from "./PageArrival";
import ShellTemplate from "@/app/(app)/(shell)/template";
import AuthTemplate from "@/app/(auth)/template";
import LegalTemplate from "@/app/(legal)/template";
import WelcomeTemplate from "@/app/(app)/app/welcome/template";

afterEach(cleanup);

const page = (text: string) => createElement("p", null, text);

describe("PageArrival", () => {
  it("renders the page inside one wrapper with the page-in class", () => {
    render(createElement(PageArrival, null, page("Hello")));
    const wrapper = screen.getByText("Hello").parentElement!;
    expect(wrapper).toHaveAttribute("data-page-arrival");
    expect(wrapper.className).toMatch(/\bpageIn\b/);
  });

  it("re-creates the wrapper when the path changes, so the arrival plays on every navigation", () => {
    pathname = "/app";
    const { rerender } = render(createElement(PageArrival, null, page("Home")));
    const first = screen.getByText("Home").parentElement;
    pathname = "/app/timetable";
    rerender(createElement(PageArrival, null, page("Home")));
    expect(screen.getByText("Home").parentElement).not.toBe(first);
  });

  it("keeps the wrapper when only the query changes (the week switcher animates on its own)", () => {
    pathname = "/app/timetable";
    const { rerender } = render(createElement(PageArrival, null, page("Week")));
    const first = screen.getByText("Week").parentElement;
    rerender(createElement(PageArrival, null, page("Week")));
    expect(screen.getByText("Week").parentElement).toBe(first);
  });
});

describe("route-group templates", () => {
  it("(shell) wraps its page in the instant wrapper: the app's screens switch with no rise", () => {
    render(createElement(ShellTemplate, null, page("In (shell)")));
    const wrapper = screen.getByText("In (shell)").closest("[data-page-arrival]");
    expect(wrapper).not.toBeNull();
    expect(wrapper!.className).toMatch(/\bpageInstant\b/);
    expect(wrapper!.className).not.toMatch(/\bpageIn\b/);
  });

  const templates: [string, (p: { children: ReactNode }) => ReactNode][] = [
    ["(auth)", AuthTemplate],
    ["(legal)", LegalTemplate],
    ["welcome", WelcomeTemplate],
  ];
  for (const [name, Template] of templates) {
    it(`${name} wraps its page in the page-in wrapper`, () => {
      render(createElement(Template, null, page(`In ${name}`)));
      const wrapper = screen.getByText(`In ${name}`).closest("[data-page-arrival]");
      expect(wrapper).not.toBeNull();
      expect(wrapper!.className).toMatch(/\bpageIn\b/);
    });
  }
});
