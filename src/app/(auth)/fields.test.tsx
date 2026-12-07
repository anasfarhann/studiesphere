import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { PasswordField } from "./fields";

afterEach(cleanup);

describe("PasswordField", () => {
  it("toggles between hidden and shown", async () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="current-password" />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(toggle).toHaveAccessibleName("Show password");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(toggle);
    expect(input).toHaveAttribute("type", "password");
  });

  it("describes the password rule and ticks it once met", async () => {
    render(
      <PasswordField id="pw" name="password" label="Password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />,
    );
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAccessibleDescription("At least 8 characters");
    const hint = screen.getByText("At least 8 characters");
    expect(hint).not.toHaveAttribute("data-met");
    await userEvent.type(input, "short");
    expect(hint).not.toHaveAttribute("data-met");
    await userEvent.type(input, "er-pass");
    expect(hint).toHaveAttribute("data-met", "true");
  });

  it("shows no hint unless asked", () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="current-password" />);
    expect(screen.getByLabelText("Password", { selector: "input" })).not.toHaveAttribute("aria-describedby");
  });
});
