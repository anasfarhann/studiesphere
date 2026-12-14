import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@astryxdesign/core/Button";
import { Providers } from "@/app/providers";

describe("Providers", () => {
  it("renders children inside the Astryx theme root", () => {
    const { container } = render(
      <Providers mode="light">
        <Button label="Go" />
      </Providers>,
    );
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
    const root = container.querySelector("[data-astryx-theme]");
    expect(root).toHaveAttribute("data-astryx-theme", "notebook");
    expect(root).toContainElement(screen.getByRole("button", { name: "Go" }));
  });

  it("puts data-theme=light on <html> in light mode", () => {
    render(<Providers mode="light">x</Providers>);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("puts data-theme=dark on <html> in dark mode", () => {
    render(<Providers mode="dark">x</Providers>);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("leaves <html> without data-theme in system mode, so the OS decides", () => {
    document.documentElement.setAttribute("data-theme", "light");
    render(<Providers mode="system">x</Providers>);
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});
