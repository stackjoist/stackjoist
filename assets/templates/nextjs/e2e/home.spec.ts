import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains("dark"));

test.describe("home page", () => {
  test("has one main heading and fits the viewport", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expectNoHorizontalOverflow(page);
  });

  // Production builds do not report hydration mismatches; this catches runtime errors.
  test("loads a saved theme without console errors", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        problems.push(message.text());
      }
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
    });
    await page.goto("/");
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(problems).toEqual([]);
  });

  test("has no detectable accessibility violations in light mode", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await isDark(page)).toBe(false);
    await expectNoAxeViolations(page);
  });

  test("has no detectable accessibility violations in dark mode", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByText("Dark", { exact: true }).click();
    expect(await isDark(page)).toBe(true);
    await expectNoAxeViolations(page);
  });

  test("follows the system setting by default", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
    expect(await isDark(page)).toBe(true);
  });

  test("applies a saved theme before the app script runs (no flash)", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByText("Dark", { exact: true }).click();
    // Block the app bundles: only the inline script in <head> can set the class now.
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.reload();
    expect(await isDark(page)).toBe(true);
  });

  test("works with the keyboard alone", async ({ page }) => {
    await page.goto("/");
    // Wait for React to hydrate before sending keys.
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();

    const button = page.getByRole("button", { name: "Increment" });
    await button.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(page.getByText("Count is 2")).toBeVisible();
  });
});
