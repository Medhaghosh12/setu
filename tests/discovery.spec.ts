import { chooseCoverage } from "./coverage-helper";
import { test, expect, type Page } from "@playwright/test";

async function start(page: Page, location: string) {
  await page.goto("/emergency/");
  await page.getByLabel("Patient’s location").fill(location);
  await page.getByRole("radio", { name: "Myself", exact: true }).check();
  await page.getByText("Continue").click();
  await page
    .getByRole("checkbox", { name: "Road accident", exact: true })
    .check();
  await page.getByRole("radio", { name: "ICU", exact: true }).check();
  await page.getByText("Continue").click();
  await page
    .getByRole("radio", { name: "Emergency & Trauma", exact: true })
    .check();
  await expect(
    page.getByRole("button", { name: "Find hospitals", exact: true }),
  ).toBeVisible();
}
test("directory search, clinical privacy, branch details, comparison, responsive views and refresh", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sent: Record<string, string>[] = [];
  page.on("request", (r) => {
    if (r.url().includes("demo-events")) errors.push("demo called");
    if (r.method() === "POST" && r.url().includes("/api/discovery"))
      sent.push(r.postDataJSON());
  });
  await start(page, "560103");
  await chooseCoverage(page, "Activ One");
  await page.getByText("Find hospitals").click();
  await expect(page.locator(".facility-row")).toHaveCount(4);
  const payload = sent.find((x) => x.action === "search");
  expect(payload).toEqual({
    action: "search",
    location: "560103",
    plan: "Activ One",
    preference: "",
    directoryOnly: false,
    expanded: true,
    shortlistSize: 2,
  });
  await expect(page.locator(".hospital-list")).not.toContainText(
    "reported available",
  );
  await expect(
    page.getByText("Listed for Activ One", { exact: false }).first(),
  ).toBeVisible();
  await page.getByText("View details").first().click();
  await expect(page.getByRole("dialog")).toContainText("ICU");
  await expect(page.getByRole("dialog")).toContainText("emergency & trauma");
  await expect(page.getByRole("dialog")).toContainText(
    "No enquiry has been sent",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("checkbox").first().check();
  await page.getByRole("checkbox").nth(1).check();
  await page.getByText("Compare 2 hospitals").click();
  await expect(page.getByRole("table")).toContainText("acceptance unknown");
  for (const width of [320, 390, 834, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".facility-row")).toHaveCount(4);
  expect(errors).toEqual([]);
});
test("remote Kolkata search and unmatched plan preserve real alternatives", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/caregiver/");
  await page
    .getByLabel("Patient’s location", { exact: true })
    .fill("Kolkata, West Bengal");
  await page
    .getByRole("radio", { name: "Family or friend", exact: true })
    .check();
  await chooseCoverage(page, "CGHS");
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await page.getByText("Find hospitals").click();
  await expect(page.locator(".facility-row")).toHaveCount(5);
  await expect(page.locator(".coverage-note")).toContainText("No plan match");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Kolkata",
  );
});
test("provider failure requires explicit retry or directory search, no invented activity", async ({
  page,
}) => {
  await start(page, "560103");
  await page.route("**/api/discovery", async (route) => {
    const data = route.request().postDataJSON();
    if (data.directoryOnly) return route.continue();
    return route.fulfill({ status: 503, json: { error: "provider" } });
  });
  await chooseCoverage(page, "");
  await page
    .getByRole("button", { name: "Find hospitals", exact: true })
    .click();
  await expect(page.locator("main [role=alert]")).toContainText("Google Maps");
  await expect(page.locator(".facility-row,.activity-row")).toHaveCount(0);
  await page.getByText("Search saved directory").click();
  await expect(page.locator(".facility-row")).toHaveCount(4);
  await expect(page.locator(".coverage-note")).toHaveCount(0);
});
test("unknown location offers correction without a fabricated shortlist", async ({
  page,
}) => {
  await start(page, "zzznosuchplace");
  await page.getByText("Find hospitals").click();
  await expect(
    page.getByRole("heading", { name: "No hospitals matched your search." }),
  ).toBeVisible();
  await page.getByText("Edit preferences").click();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Your location")).toHaveValue("zzznosuchplace");
});

test("Maps response fixture shows only supplied routes and warns about missing estimates", async ({
  page,
}) => {
  await start(page, "560103");
  const listing = {
    name: "Fixture hospital",
    area: "Bengaluru",
    pin: "560103",
    address: "Fixture address",
    owner: "",
    scope: "nearby",
  };
  await page.route("**/api/discovery", (route) =>
    route.fulfill({
      json: {
        source: "google",
        location: "Bengaluru",
        plan: "",
        found: 2,
        routeIssue: true,
        partial: true,
        results: [
          { ...listing, id: "a", distanceM: 2600, durationSec: 301 },
          { ...listing, name: "Fixture 2", id: "b" },
        ],
      },
    }),
  );
  await chooseCoverage(page, "");
  await page
    .getByRole("button", { name: "Find hospitals", exact: true })
    .click();
  await expect(page.locator(".facility-row")).toHaveCount(2);
  await expect(page.locator(".drive").first()).toHaveText(
    "6 min · 2.6 km by car",
  );
  await expect(page.locator(".drive").last()).toHaveText("Travel time unknown");
  await expect(page.locator(".location-summary")).toContainText(
    "The wider search failed",
  );
  await expect(page.locator(".location-summary")).toContainText(
    "Some routes are unavailable",
  );
  await page.getByText("View details").first().click();
  await expect(page.getByRole("dialog")).toContainText("road accident");
  await expect(page.getByRole("dialog")).not.toContainText("cashless");
});
