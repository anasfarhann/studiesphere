import type { Page } from "@playwright/test";

/** The canvas bar opens on the tool row alone: tap the active tool to show its settings (no-op when they already show). */
export async function showSettings(page: Page, tool: "Pen" | "Highlighter" | "Eraser" | "Text" = "Pen") {
  const button = page.getByRole("button", { name: tool, exact: true });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  if ((await button.getAttribute("aria-expanded")) !== "true") await button.click();
}
