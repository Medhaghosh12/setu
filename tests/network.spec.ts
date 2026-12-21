import { expect, test } from "@playwright/test";

test("network steps support keyboard navigation, switching and dismissal", async ({
  page,
}) => {
  await page.goto("/");
  const network = page.getByRole("group", { name: "Explore how SETU works" });
  const nodes = network.getByRole("button", { name: /^Step / });
  const panel = network.locator(".network-note");
  await expect(nodes).toHaveCount(5);
  await expect(panel).toBeHidden();
  await nodes.first().focus();
  for (let index = 0; index < 5; index++) {
    const node = nodes.nth(index);
    await expect(node).toBeFocused();
    await page.keyboard.press(index % 2 ? "Space" : "Enter");
    await expect(network.locator("[aria-expanded=true]")).toHaveCount(1);
    await expect(node).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toContainText("Step " + (index + 1) + " of 5");
    await expect(node).toHaveAccessibleDescription(
      await panel.locator("p").innerText(),
    );
    await page.keyboard.press("Tab");
  }
  await expect(
    network.getByRole("button", { name: "Close step" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(nodes.last()).toBeFocused();
  await nodes.first().click();
  await network.getByRole("button", { name: "Close step" }).click();
  await expect(nodes.first()).toBeFocused();
  await nodes.first().click();
  await nodes.first().click();
  await expect(panel).toBeHidden();
  await nodes.nth(1).click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
});

test.describe("small phone", () => {
  test.use({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  test("all five touch targets stay available with a step open", async ({
    page,
  }) => {
    await page.goto("/");
    const panel = page.locator(".network-note");
    const nodes = page.locator(".network-node");
    for (const [i, title] of [
      "Share what’s happening",
      "Find nearby hospitals",
      "AI voice enquiries",
      "Compare your options",
      "Multilingual WhatsApp updates",
    ].entries()) {
      await nodes.nth(i).tap();
      await expect(panel.getByRole("heading")).toHaveText(title);
      await expect(panel).toBeInViewport({ ratio: 1 });
      await expect(panel).toHaveCSS("animation-name", "none");
      expect(
        await page.evaluate(() => document.body.scrollWidth),
      ).toBeLessThanOrEqual(320);
    }
    await panel.getByRole("button", { name: "Close step" }).tap();
    await expect(panel).toBeHidden();
  });
});

test("hover highlights the matching paths and replay closes the step", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const match = page.getByRole("button", { name: /Step 2 of 5/ });
  await match.hover();
  await expect(page.locator(".routes path.highlighted")).toHaveCount(3);
  await expect(page.locator(".network-note")).toBeHidden();
  await match.click();
  await expect(page.locator(".network-note")).toContainText("five hospitals");
  await page.getByRole("button", { name: /Replay the care network/ }).click();
  await expect(page.locator(".network-note")).toBeHidden();
  await expect(page.locator(".travellers")).toBeVisible();
});
