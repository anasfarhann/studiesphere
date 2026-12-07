import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Text } from "@astryxdesign/core/Text";
import { CanvasTitlePill } from "./CanvasTitlePill";

vi.mock("./SharePageButton", () => ({ SharePageButton: ({ pageId }: { pageId: string }) => <button aria-label="Share page as PDF" data-page={pageId} /> }));
afterEach(cleanup);
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe("CanvasTitlePill", () => {
  it("shows Page · Folder with a back link to the folder", () => {
    render(<CanvasTitlePill backHref="/app/s/f1" title="Cell structure" folder="Biology" pageId="p1" />);
    expect(screen.getByRole("link", { name: "Back to Biology" }).getAttribute("href")).toBe("/app/s/f1");
    expect(screen.getByRole("heading", { level: 1, name: "Cell structure" })).toBeTruthy();
    expect(screen.getByText("Biology")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/notebook/i);
  });

  it("has a share button for the page", () => {
    render(<CanvasTitlePill backHref="/" title="T" folder="F" pageId="p9" />);
    expect(screen.getByRole("button", { name: "Share page as PDF" }).getAttribute("data-page")).toBe("p9");
  });

  it("truncates long names instead of growing", () => {
    const long = "x".repeat(60);
    // Astryx clamps with atomic StyleX classes (not readable as styles in jsdom): the clamp classes are what a
    // maxLines Text has that a plain one lacks. The real clipping is a browser matter.
    const classesOf = (node: React.ReactElement) => {
      const { container, unmount } = render(node);
      const list = [...container.firstElementChild!.classList];
      unmount();
      return list;
    };
    const plain = new Set(classesOf(<Text type="label">x</Text>));
    const clamp = classesOf(<Text type="label" maxLines={1}>x</Text>).filter((c) => !plain.has(c));
    expect(clamp.length).toBeGreaterThan(0);
    render(<CanvasTitlePill backHref="/" title={long} folder={`${long}!`} pageId="p1" />);
    for (const el of [screen.getByRole("heading", { level: 1 }), screen.getByText(`${long}!`)]) {
      for (const c of clamp) expect(el.classList.contains(c)).toBe(true);
    }
  });
});
