import { chooseCoverage } from "./coverage-helper";
import { expect, test, type Page } from "@playwright/test";
import { defaults, demoSnapshot, schemeStatus } from "../lib/demo";

test("exported navigation payloads resolve for nested routes", async ({
  request,
}) => {
  for (const path of [
    "wallet",
    "wallet/upload",
    "emergency/context",
    "search/results",
  ]) {
    const filename = "__next." + path.replaceAll("/", ".") + ".__PAGE__.txt";
    const response = await request.get("/" + path + "/" + filename);
    expect(response.status(), filename).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/plain");
  }
});

async function rehearse(page: Page) {
  await page.evaluate(() => {
    const request = JSON.parse(sessionStorage.getItem("setu.draft.v1")!);
    if (request.bed === "ICU") request.bed = "ICU bed";
    sessionStorage.setItem(
      "setu.search.v1",
      JSON.stringify({ request, started: 0, selected: [] }),
    );
  });
  await page.goto("/search/progress/");
}
async function checkWidth(page: Page) {
  expect(
    await page.evaluate(() => document.body.scrollWidth),
    page.url(),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}
async function capture(page: Page, name: string) {
  if (process.env.SETU_PREVIEW)
    await page.screenshot({ path: ".tools/" + name + ".png", fullPage: true });
}
test("guest request, live results, refresh, comparison and details", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.getByText("Find emergency care").click();
  await expect(page.getByRole("button", { name: /^Try / })).toHaveCount(0);
  await page.getByLabel("Patient’s location").fill("560103");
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
  await chooseCoverage(page, "Swasthya Sathi");
  await rehearse(page);
  await expect(page.getByText("ICU bed reported available")).toBeVisible({
    timeout: 11000,
  });
  await capture(page, "progress");
  await page.reload();
  await expect(page.getByText("ICU bed reported available")).toBeVisible();
  await page.getByText("View available results →").click();
  await expect(page.locator(".result")).toHaveCount(5);
  await page.getByRole("button", { name: "Distance" }).click();
  await expect(page.locator(".result h3").first()).toHaveText(
    "Greenview Nursing Home",
  );
  await page.getByRole("button", { name: "Coverage", exact: true }).click();
  await expect(page.getByText("Estimated deposit ₹10,000")).toBeVisible({
    timeout: 8000,
  });
  await page.getByLabel("Compare Lakeview").check();
  await page.getByLabel("Compare Parkside").check();
  await expect(page.getByLabel("Compare Greenview")).toBeDisabled();
  await capture(page, "results");
  await page.getByText("Compare selected hospitals").click();
  await expect(page.getByRole("table")).toContainText("Availability pending");
  await expect(page.getByRole("table")).toContainText("Possible");
  await capture(page, "compare");
  await page.setViewportSize({ width: 360, height: 780 });
  await checkWidth(page);
  await capture(page, "compare-mobile");
  await page.getByRole("button", { name: "Try WhatsApp update" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "sample hospital comparison",
  );
  await page.keyboard.press("Escape");
  await page.getByText("View Lakeview Medical Centre").click();
  await expect(page.getByText("Latest hospital response")).toBeVisible();
  await page.getByText("Call hospital").click();
  await expect(page.getByRole("dialog")).toContainText("No phone call");
  await page.keyboard.press("Escape");
  await page.getByText("Get directions").click();
  await expect(page.getByRole("dialog")).toContainText("illustrative");
  await page.getByText("Return to details").click();
  await page.getByText("← All results").click();
  await expect(page.getByLabel("Compare Lakeview")).toBeChecked();
  await checkWidth(page);
  await expect(page.getByText("No response received")).toBeVisible({
    timeout: 7000,
  });
  expect(errors).toEqual([]);
});

test("caregiver search keeps early replies after cancellation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Find care for someone else" }).click();
  await page
    .getByLabel("Patient’s location", { exact: true })
    .fill("Kolkata, West Bengal");
  await page
    .getByRole("radio", { name: "Family or friend", exact: true })
    .check();
  await expect(page.getByLabel("Patient’s location")).toHaveValue(
    "Kolkata, West Bengal",
  );
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await rehearse(page);
  await expect(
    page.getByText("Riverside Medical College").first(),
  ).toBeVisible();
  await expect(page.getByText("Bed reported available")).toBeVisible({
    timeout: 11000,
  });
  await checkWidth(page);
  await page.getByText("Cancel remaining enquiries").click();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Remaining enquiries cancelled.");
  await page.getByText("View available results →").click();
  await expect(page.getByText("Bed reported available")).toBeVisible();
  await expect(
    page.getByText("Cancelled", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Coverage", exact: true }).click();
  await expect(
    page.getByText("Coverage was skipped.", { exact: false }),
  ).toBeVisible();
  await capture(page, "mobile-results");
});

test("sample upload, preview, persistence, editing and deletion", async ({
  page,
}) => {
  await page.goto("/wallet/");
  await page.getByText("Add a document").click();
  const file = page.getByLabel("Choose a file");
  await page.getByRole("checkbox").check();
  await file.setInputFiles({
    name: "example.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("demo"),
  });
  await expect(page.locator("main [role=alert]")).toContainText(
    "Choose a PDF, JPG or PNG",
  );
  await file.setInputFiles("public/art/hero.png");
  await expect(page.getByAltText("Selected document")).toBeVisible();
  await page.getByRole("checkbox", { name: /I’ll only add fictional/ }).check();
  await page
    .getByRole("combobox", { name: "Document type", exact: true })
    .selectOption("Government health card");
  await page.getByLabel("Name on health card").fill("Test Person");
  await page.getByLabel("Card number").fill("TEST-123");
  await page.getByLabel("Scheme name").fill("Test scheme");
  await page.getByText("Save to Health Wallet").click();
  await expect(page.getByText("Test scheme")).toBeVisible();
  await page.reload();
  await page.getByText("Review details").click();
  await page.getByRole("checkbox", { name: /I’ll only add fictional/ }).check();
  await expect(page.getByText("hero.png")).toBeVisible();
  await page.getByLabel("Name on health card").fill("New sample");
  await page.getByText("Save to Health Wallet").click();
  await expect(page.getByText("Beneficiary: New sample")).toBeVisible();
  await page.getByText("Remove", { exact: true }).click();
  await page.getByText("Remove document").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("No health cards or policies saved yet."),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("No health cards or policies saved yet."),
  ).toBeVisible();
  await expect(page.getByText("Test scheme")).toHaveCount(0);
});
test("geolocation, optional upload then continue without insurance", async ({
  page,
  context,
}) => {
  await page.route("**/api/discovery", async (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: { maps: true } })
      : route.continue(),
  );
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 12.9331, longitude: 77.678 });
  await page.goto("/emergency/");
  await page.getByText("Use my current location").click();
  await expect(page.getByLabel("Patient’s location")).toHaveValue(
    "12.9331, 77.6780",
  );
  await page
    .getByRole("radio", { name: "Family or friend", exact: true })
    .check();
  await page.getByText("Continue").click();
  await page.getByRole("checkbox", { name: "Other", exact: true }).check();
  await page.getByText("Continue").click();
  await page.getByText("Add a health card or insurance").click();
  await page.getByRole("checkbox", { name: /I’ll only add fictional/ }).check();
  await page
    .getByRole("combobox", { name: "Document type", exact: true })
    .selectOption("Government health card");
  await page.getByLabel("Name on health card").fill("Test Person");
  await page.getByLabel("Scheme name").fill("Swasthya Sathi");
  await page.getByLabel("Card number").fill("TEST-123");
  await page.getByText("Save to Health Wallet").click();
  await expect(
    page.getByLabel("Health card or insurance (Optional)"),
  ).toHaveValue("");
  await chooseCoverage(page, "");
  await rehearse(page);
  await expect(page.getByText("Enquiry activity")).toBeVisible();
  await page.getByText("Cancel remaining enquiries").click();
  await expect(
    page.getByRole("heading", { name: "Remaining enquiries cancelled." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(sessionStorage.getItem("setu.search.v1")!).request.coverage,
    ),
  ).toBe("");
});

test("guest navigation stays open when Identity is unavailable", async ({
  page,
}) => {
  await page.goto("/sign-in/");
  await expect(page.getByText("Send OTP")).toHaveCount(0);
  await expect(
    page.getByText(/Account sign-in is currently unavailable/),
  ).toBeVisible();
  await page.getByText("Continue as guest").click();
  await expect(
    page.getByRole("heading", { name: "Where is care needed?" }),
  ).toBeVisible();
});

test("responsive screens, navigation, artwork and direct access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto("/");
  await page.getByLabel("Open menu").click();
  await page
    .locator("header")
    .getByRole("button", { name: "Ask SETU" })
    .click();
  await page.keyboard.press("Escape");
  await page.goto("/#faq");
  await expect(page.locator("#faq")).toBeInViewport();
  for (const route of [
    "/",
    "/emergency/",
    "/emergency/context/",
    "/emergency/preferences/",
    "/wallet/",
    "/wallet/upload/",
    "/sign-in/",
    "/caregiver/",
    "/search/results/",
  ]) {
    await page.goto(route);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images).map((i) => {
          i.loading = "eager";
          return i.decode();
        }),
      );
    });
    for (const width of [320, 390, 768, 834, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await checkWidth(page);
    }
  }
  await expect(page.getByText("No active search in this tab.")).toBeVisible();
});

test("unanswered and cancelled facilities do not gain reports", () => {
  const s = {
    request: { ...defaults, coverage: "Example" },
    started: 500,
    selected: [],
  };
  const finished = demoSnapshot(s, 22000);
  expect(finished.done).toBe(true);
  expect(finished.replies).toBe(4);
  const unanswered = finished.results.find((r) => r.phase === "Unanswered")!;
  expect(unanswered.report).toBeUndefined();
  expect(schemeStatus(unanswered, s.request)).toBe("Coverage not confirmed");
  const stopped = demoSnapshot({ ...s, stopped: 6800 }, 30000);
  expect(stopped.replies).toBe(1);
  expect(stopped.results.filter((r) => r.phase === "Cancelled")).toHaveLength(
    4,
  );
});

test("a failed or malformed update never advances the dashboard", async ({
  page,
}) => {
  const path = "**/.netlify/functions/demo-events**";
  await page.goto("/caregiver/");
  await page
    .getByLabel("Patient’s location", { exact: true })
    .fill("Kolkata, West Bengal");
  await page
    .getByRole("radio", { name: "Family or friend", exact: true })
    .check();
  const urls: string[] = [];
  let step = 0;
  await page.route(path, async (route) => {
    const url = new URL(route.request().url());
    urls.push(url.search);
    step++;
    if (step === 1) return route.fulfill({ status: 503, body: "Unavailable" });
    if (step === 2)
      return route.fulfill({
        json: { source: "demo", snapshot: { done: true, replies: 1 } },
      });
    if (step === 3) return route.continue();
    return route.abort("failed");
  });
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await rehearse(page);
  await expect(page.locator("main [role=alert]")).toContainText(
    "Updates paused",
  );
  await expect(page.locator(".metrics")).toHaveCount(0);
  await page.getByText("Retry updates").click();
  await expect(page.locator("main [role=alert]")).toContainText(
    "Updates paused",
  );
  await expect(page.locator(".metrics")).toHaveCount(0);
  await page.getByText("Retry updates").click();
  await expect(page.locator(".metrics")).toBeVisible();
  await expect(page.locator("main [role=alert]")).toContainText(
    "Only earlier data",
  );
  await page.waitForTimeout(6000);
  await expect(page.locator(".metrics span").last()).toHaveText("0");
  await expect(page.locator(".result")).toHaveCount(0);
  await expect(page.getByText("Enquiries complete.")).toHaveCount(0);
  for (const url of urls) expect(url).toMatch(/^\?scenario=2(&start=\d+)?$/);
  await page.unroute(path);
  await page.getByText("Retry updates").click();
  await expect(page.getByText("Bed reported available")).toBeVisible({
    timeout: 11000,
  });
});

test("care network replays and responds to a change in motion preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const replay = page.getByRole("button", { name: /Replay tour/ });
  await expect(page.locator(".network-stop")).toHaveCount(5);
  await expect(page.locator(".travellers")).toBeVisible();
  await replay.click();
  // Sample the phone's pulse relative to its own diameter, independent of zoom.
  const pulse = await page
    .locator(".network-stop")
    .first()
    .evaluate((el) => {
      const restingWidth = el.getBoundingClientRect().width;
      return new Promise<boolean>((resolve) => {
        const end = performance.now() + 2000;
        function frame() {
          if (el.getBoundingClientRect().width > restingWidth * 1.04)
            resolve(true);
          else if (performance.now() > end) resolve(false);
          else requestAnimationFrame(frame);
        }
        frame();
      });
    });
  expect(pulse).toBe(true);
  const art = page.locator(".service-grid > article");
  await art.scrollIntoViewIfNeeded();
  await expect(art).toHaveClass(/arrived/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(replay).toBeHidden();
  await expect(page.locator(".travellers")).toHaveCount(0);
  await expect(art).not.toHaveClass(/arrived/);
  await expect(page.locator(".network-stop")).toHaveCount(5);
  await expect(page.locator(".hero h1 svg")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(replay).toBeVisible();
  await expect(art).toHaveClass(/arrived/);
  await checkWidth(page);
});

test("keyboard navigation, reduced motion and WhatsApp privacy", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".network-replay")).toBeHidden();
  await expect(page.locator(".travellers")).toBeHidden();
  const toggle = page.getByLabel("Open menu");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#navigation a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  const whatsapp = page.getByRole("button", {
    name: "Share SETU on WhatsApp",
    exact: true,
  });
  await whatsapp.focus();
  await page.keyboard.press("Space");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const link = await dialog.getByRole("link").getAttribute("href");
  expect(new URL(link!).searchParams.get("text")).toBe(
    "Find care with SETU: " + new URL(page.url()).origin + "/",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(whatsapp).toBeFocused();
  await page.locator("#faq summary").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#faq details").nth(1)).toHaveAttribute("open", "");
});
