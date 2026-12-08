import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { FlashNotice } from "./FlashNotice";

const LightProviders = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

afterEach(cleanup);

describe("FlashNotice", () => {
  it("announces the message through the toast region and drops the query from the URL", async () => {
    window.history.replaceState(null, "", "/app?notice=password-updated");
    render(<FlashNotice message="Your password has been updated." />, { wrapper: LightProviders });
    expect(await screen.findByText("Your password has been updated.")).toBeInTheDocument();
    // The viewport is a manual popover, which jsdom does not render as visible: look it up with hidden.
    const region = document.querySelector('[role="region"][aria-label="Notifications"]');
    expect(region).not.toBeNull();
    expect(region).toHaveTextContent("Your password has been updated.");
    expect(region?.querySelector("button")).toHaveAttribute("aria-label", "Dismiss notification");
    expect(window.location.search).toBe("");
  });
});
