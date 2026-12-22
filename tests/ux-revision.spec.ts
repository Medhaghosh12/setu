import { test, expect } from "@playwright/test";
import { defaults } from "../lib/demo";
test("optional patient name and age survive Back and clear when the patient choice changes", async ({
  page,
}) => {
  await page.goto("/emergency/");
  await page.getByRole("radio", { name: "Myself", exact: true }).check();
  await page.getByText("Patient details (optional)", { exact: true }).click();
  await page
    .getByLabel("Patient’s name", { exact: true })
    .fill("Fixture Patient");
  await page.getByLabel("Age in years", { exact: true }).fill("0");
  await page.getByLabel("Your location", { exact: true }).fill("560103");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  if (
    await page.getByText("Patient details (optional)", { exact: true }).count()
  )
    await page.getByText("Patient details (optional)", { exact: true }).click();
  await expect(page.getByLabel("Patient’s name", { exact: true })).toHaveValue(
    "Fixture Patient",
  );
  await expect(page.getByLabel("Age in years", { exact: true })).toHaveValue(
    "0",
  );
  await page.getByRole("radio", { name: "Someone else", exact: true }).check();
  await expect(page.getByLabel("Patient’s name", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.getByLabel("Age in years", { exact: true })).toHaveValue(
    "",
  );
});
test("homepage preserves seven FAQs and provides one shared accessible assistant", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "When every second counts.",
  );
  await expect(page.locator("#faq details")).toHaveCount(7);
  await expect(
    page.getByText("Where can I use SETU?", { exact: true }),
  ).toHaveCount(0);
  await page
    .locator("header")
    .getByRole("button", { name: "Ask SETU" })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "What would you like help with?",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Accessibility", exact: true })
    .click();
  await page.getByLabel("Highlight links").check();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveClass(/access-links/);
  await page
    .getByRole("button", { name: "Accessibility", exact: true })
    .click();
  await page.getByRole("button", { name: "Reset settings" }).click();
  await page.keyboard.press("Escape");
  for (const width of [1440, 834, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: ".tools/ux-home-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(page.locator(".ask-floating")).toHaveCount(0);
  expect(
    (await page.locator("footer").boundingBox())!.height,
  ).toBeLessThanOrEqual(112);
  await page.screenshot({ path: ".tools/ux-final-footer.png" });
});

test("farther government results keep category consent and expand comparison in place", async ({
  page,
}) => {
  await page.addInitScript(
    (draft) => sessionStorage.setItem("setu.draft.v1", JSON.stringify(draft)),
    {
      ...defaults,
      who: "Family or friend",
      location: "Remote patient location",
      context: "Not sure",
      ownership: "Government",
      hospitalTypes: ["Government"],
    },
  );
  const rows = Array.from({ length: 18 }, (_, i) => ({
    id: "branch-" + i,
    name: "Hospital " + i,
    address: "Branch address " + i,
    pin: "560103",
    area: "Fixture",
    owner: i < 5 ? "Government" : "Private",
    scope: "nearby",
    distanceM: i < 5 ? 8000 + i * 1000 : 1000,
    durationSec: (20 + i) * 60,
    phone: "+918000000000",
    maps: "https://maps.google.com/?cid=" + i,
    rating: 4.2,
    reviewCount: 20,
    reviewsUrl: "https://www.google.com/maps/place/?q=place_id:branch-" + i,
  }));
  await page.route("**/api/discovery", async (route) => {
    const body = route.request().postDataJSON();
    const result = body.preference.includes("Private")
      ? rows
      : rows.filter((x) => x.owner === "Government");
    await route.fulfill({
      json: {
        source: "google",
        location: "Remote patient location",
        plan: "",
        found: result.length,
        results: result,
      },
    });
  });
  await page.goto("/search/discover/");
  await expect(page.locator(".totals")).toHaveText("Showing 5 of 5 hospitals");
  await expect(
    page.getByText("The matching hospitals are farther away."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Show more hospitals/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Include private hospitals" }).click();
  await expect(page.locator(".totals")).toHaveText("Showing 5 of 18 hospitals");
  await page.getByLabel("Compare Hospital 0", { exact: true }).check();
  await page.getByLabel("Compare Hospital 1", { exact: true }).check();
  await page.getByRole("button", { name: /Show all .* hospitals/ }).click();
  await expect(page.locator(".facility-row")).toHaveCount(18);
  await expect(
    page.getByLabel("Compare Hospital 0", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: /Show more hospitals/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Compare 2 hospitals/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("No hospitals have been contacted");
  await expect(
    dialog.getByRole("link", { name: "Call", exact: true }).first(),
  ).toHaveAttribute("href", "tel:+918000000000");
  const map = dialog.getByRole("link", { name: "Map", exact: true }).first();
  await expect(map).toHaveAttribute(
    "href",
    /origin=Remote%20patient%20location.*destination_place_id=branch-0/,
  );
  await expect(
    dialog.getByRole("link", { name: "Google reviews" }).first(),
  ).toHaveAttribute("href", /branch-0/);
  await page.keyboard.press("Escape");
  await expect(
    page.getByLabel("Compare Hospital 1", { exact: true }),
  ).toBeChecked();
});
test("guest conditional fields survive navigation and excluded blood data is cleared", async ({
  page,
}) => {
  await page.route("**/api/discovery", (r) =>
    r.fulfill({ json: { maps: false, options: [] } }),
  );
  await page.goto("/emergency/");
  await page.getByRole("radio", { name: "Myself", exact: true }).check();
  await page.getByLabel("Your location", { exact: true }).fill("560103");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByText("How much can you pay upfront?", { exact: false }),
  ).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await page.getByRole("checkbox", { name: "Blood availability" }).check();
  await page.getByRole("radio", { name: "O+", exact: true }).check();
  await page.getByRole("checkbox", { name: "Blood availability" }).uncheck();
  await expect(
    page.getByRole("group", { name: "Blood group (Optional)" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("checkbox", { name: "Government", exact: true }).check();
  await expect(
    page.getByRole("group", {
      name: "How much can you pay upfront? (Optional)",
    }),
  ).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Charitable", exact: true }).check();
  await page
    .getByRole("radio", { name: "No upfront payment", exact: true })
    .check();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Not sure", exact: true }),
  ).toBeChecked();
  const draft = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("setu.draft.v1")!),
  );
  expect(draft.bloodGroup).toBe("");
  expect(draft.hospitalTypes).toEqual(["Government", "Charitable"]);
  expect(draft.budget).toBe("0");
});
