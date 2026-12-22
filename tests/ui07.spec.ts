import { test, expect } from "@playwright/test";
import { defaults } from "../lib/demo";

test("care choices stay stable, Not sure is exclusive, and custom insurance preserves its category", async ({
  page,
}) => {
  await page.goto("/emergency/");
  await page.getByRole("radio", { name: "Myself", exact: true }).check();
  await page.getByLabel("Your location", { exact: true }).fill("560103");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("checkbox", { name: "Chest pain", exact: true }).check();
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await expect(
    page.getByRole("checkbox", { name: "Chest pain", exact: true }),
  ).not.toBeChecked();
  await page
    .getByRole("checkbox", { name: "Road accident", exact: true })
    .check();
  await expect(
    page.getByRole("checkbox", { name: "Not sure", exact: true }),
  ).not.toBeChecked();
  const support = page.getByRole("group", {
    name: "Additional support (optional)",
  });
  const before = await support.boundingBox();
  const positions = await support
    .locator("label")
    .evaluateAll((nodes) =>
      nodes.map((e) => ({
        x: e.getBoundingClientRect().x,
        y: e.getBoundingClientRect().y + scrollY,
        width: e.getBoundingClientRect().width,
      })),
    );
  await page
    .getByRole("checkbox", { name: "Blood availability", exact: true })
    .check();
  await page.getByRole("radio", { name: "O+", exact: true }).check();
  const after = await support.boundingBox();
  expect(Math.abs(after!.height - before!.height)).toBeLessThanOrEqual(1);
  expect(
    await support
      .locator("label")
      .evaluateAll((nodes) =>
        nodes.map((e) => ({
          x: e.getBoundingClientRect().x,
          y: e.getBoundingClientRect().y + scrollY,
          width: e.getBoundingClientRect().width,
        })),
      ),
  ).toEqual(positions);
  await page.screenshot({
    path: ".tools/ui07-blood-expanded.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const combo = page.getByRole("combobox", {
    name: "Health card or insurance (optional)",
  });
  await combo.fill("employer");
  await page.getByRole("option").first().click();
  await page
    .getByLabel("Scheme or insurer", { exact: true })
    .fill("Fixture employer plan");
  await page.getByRole("radio", { name: "No limit", exact: true }).check();
  await page.getByRole("radio", { name: "No limit", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "No limit", exact: true }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Government", exact: true }).check();
  await expect(
    page.getByRole("group", { name: "Maximum admission deposit (optional)" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Back", exact: true }).click();
  const draft = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("setu.draft.v1")!),
  );
  expect(draft.coverage).toBe("Fixture employer plan");
  expect(draft.coverageCategory).toBe("employer");
  expect(draft.budget).toBe("");
  expect(draft.bloodGroup).toBe("O+");
});

test("all six widths contain the homepage and care forms; zoom retains navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [320, 390, 768, 1024, 1348, 1440]) {
    await page.setViewportSize({ width, height: 926 });
    for (const route of [
      "/",
      "/emergency/",
      "/emergency/context/",
      "/emergency/preferences/",
      "/caregiver/",
      "/sign-in/",
      "/wallet/",
    ]) {
      await page.goto(route);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  }
  await page.setViewportSize({ width: 1348, height: 926 });
  await page.goto("/");
  expect(
    await page
      .locator("h1")
      .evaluate(
        (e) =>
          e.getBoundingClientRect().height /
          parseFloat(getComputedStyle(e).lineHeight),
      ),
  ).toBeCloseTo(2, 0);
  await page.setViewportSize({ width: 674, height: 463 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(674);
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await expect(
    page
      .locator("header")
      .getByRole("link", { name: "Find care", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("language availability is honest and translation preserves input and RTL preference", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Translator", {
      value: {
        availability: async () => "available",
        create: async () => ({
          translate: async (text: string) => "[translated] " + text,
          destroy() {},
        }),
      },
    });
  });
  await page.goto("/emergency/");
  await page.getByRole("radio", { name: "Myself", exact: true }).check();
  await page
    .getByLabel("Your location", { exact: true })
    .fill("Fixture location 560103");
  await page
    .locator(".account")
    .getByRole("button", { name: /Change language/ })
    .click();
  await page.getByRole("searchbox", { name: "Search languages" }).fill("Urdu");
  await page.getByRole("button", { name: /اردو Urdu/ }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(
    page.locator("main input:not([type=radio])").first(),
  ).toHaveValue("Fixture location 560103");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  expect(
    await page.evaluate(() => localStorage.getItem("setu.website.language")),
  ).toBe("ur");
});

test("wallet collects no document before practice confirmation and starts empty", async ({
  page,
}) => {
  await page.goto("/wallet/upload/");
  await expect(page.getByLabel("Choose a file")).toHaveCount(0);
  await page.getByRole("checkbox").check();
  await page
    .getByRole("combobox", { name: "Document type", exact: true })
    .selectOption("Government health card");
  await expect(
    page.getByLabel("Name on health card", { exact: true }),
  ).toHaveValue("");
  await page
    .getByLabel("Name on health card", { exact: true })
    .fill("Fictional Person");
  await page.getByLabel("Scheme name", { exact: true }).fill("Fixture plan");
  await page
    .getByLabel("Card number", { exact: true })
    .fill("FICTION-12345678");
  await page
    .getByRole("button", { name: "Save to Health Wallet", exact: true })
    .click();
  await expect(page.getByText("Fixture plan", { exact: true })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("FICTION-12345678");
});
