import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@astryxdesign/core/Button";
import { Providers } from "@/app/providers";

describe("Providers", () => {
  it("renders children inside the Astryx theme root", () => {
    const { container } = render(
      <Providers>
        <Button label="Go" />
      </Providers>,
    );
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
    const root = container.querySelector("[data-astryx-theme]");
    expect(root).toHaveAttribute("data-astryx-theme", "neutral");
    expect(root).toContainElement(screen.getByRole("button", { name: "Go" }));
  });
});
