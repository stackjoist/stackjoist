import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { media } from "./media";

describe("Home", () => {
  it("renders one main heading", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("increments the counter and announces the new value", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await user.click(screen.getByRole("button", { name: "Increment" }));
    expect(screen.getByText("Count is 1")).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });

  it("switches theme, applies it and remembers the choice", async () => {
    const user = userEvent.setup();
    render(<Home />);
    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "Dark" }));
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(screen.getByRole("radio", { name: "Light" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("follows the operating system in system mode", () => {
    media.prefersDark = true;
    render(<Home />);
    expect(document.documentElement).toHaveClass("dark");
  });

  it("restores a saved preference", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    media.prefersDark = true;
    render(<Home />);
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
