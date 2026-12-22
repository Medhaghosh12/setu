import { test, expect } from "@playwright/test";

test("cached nearby hospitals join the enquiry and re-rank the comparison without another discovery search", async ({
  page,
}) => {
  const owner = "81453a82-2308-4c44-bc0a-047a88111110",
    request = "81453a82-2308-4c44-bc0a-047a88111111";
  const preferences = {
    context: "Road accident",
    specialty: "Emergency & Trauma",
    bed: "ICU",
    coverage: "Activ One",
    language: "English",
    support: ["Oxygen support"],
    budget: "10000",
    patientName: "Private Fixture Patient",
    patientAge: 47,
  };
  const rows = ["First Hospital", "Second Hospital", "Third Hospital"].map(
    (name, i) => ({
      id: "place-" + i,
      name,
      address: "Fixture branch " + i + ", Bengaluru 560103",
      phone: "080 1234 000" + i,
      maps: "https://www.google.com/maps/?cid=" + (i + 1),
      area: "Bengaluru",
      pin: "560103",
      owner: "Private",
      scope: "nearby",
      distanceM: (i + 1) * 1000,
      durationSec: (i + 1) * 120,
    }),
  );
  const browser = (id: string, answers: Record<string, string | number>) => ({
    id: "session-" + id,
    state: "done",
    answers,
    range: null,
    updated: new Date().toISOString(),
  });
  const items: any[] = [
    {
      id: "a",
      facilityId: "place-0",
      position: 1,
      name: "First Hospital",
      state: "unsent",
      answers: null,
      updated: null,
      browser: browser("a", { emergency: "yes", bed: "yes", oxygen: "yes" }),
    },
    {
      id: "b",
      facilityId: "place-1",
      position: 2,
      name: "Second Hospital",
      state: "unsent",
      answers: null,
      updated: null,
      browser: browser("b", { emergency: "yes", bed: "yes" }),
    },
  ];
  const expires = Date.now() + 1800000;
  let discoveries = 0,
    additions = 0,
    voiceStarts = 0;
  await page.addInitScript(
    ({ request, expires, rows }) =>
      sessionStorage.setItem(
        "setu.proximity." + request,
        JSON.stringify({ expires, rows, origin: "560103" }),
      ),
    { request, expires, rows },
  );
  await page.route("**/.netlify/identity/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    return r.fulfill({
      json: path.endsWith("settings")
        ? { disable_signup: true, external: { email: true } }
        : path.endsWith("token")
          ? {
              access_token: "fixture",
              refresh_token: "fixture",
              expires_in: 3600,
              token_type: "bearer",
            }
          : {
              id: owner,
              email: "fixture@example.invalid",
              app_metadata: {},
              user_metadata: {},
            },
    });
  });
  await page.route("**/api/discovery*", (r) => {
    discoveries++;
    return r.fulfill({ status: 500, json: { error: "must-not-search" } });
  });
  await page.route("**/api/browser-voice*", (r) => {
    voiceStarts++;
    return r.fulfill({ status: 503, json: { error: "fixture" } });
  });
  await page.route("**/api/enquiries*", (r) => {
    const body =
      r.request().method() === "POST" ? r.request().postDataJSON() : undefined;
    if (body?.action === "names")
      return r.fulfill({
        json: Object.fromEntries(
          items.map((item) => [
            item.id,
            rows.find((row) => row.id === item.facilityId),
          ]),
        ),
      });
    if (body?.action === "addHospital") {
      expect(body).toEqual({
        action: "addHospital",
        id: request,
        facility: "place-2",
      });
      additions++;
      items.push({
        id: "c",
        facilityId: "place-2",
        position: 3,
        name: "Third Hospital",
        state: "unsent",
        answers: null,
        updated: null,
        hospitalType: "Private",
      });
      return r.fulfill({ json: { id: "c" } });
    }
    return r.fulfill({
      json: {
        id: owner,
        allowed: false,
        admin: false,
        enabled: false,
        browserEnabled: true,
        browserStatus: "ready",
        delegated: [],
        searches: [
          {
            id: request,
            source: "google",
            created: new Date().toISOString(),
            preferences,
            items,
            candidates: [
              {
                facility: "place-2",
                name: null,
                hospitalType: "Private",
                position: 3,
              },
            ],
            candidateExpires: expires,
          },
        ],
      },
    });
  });
  await page.goto("/sign-in/");
  await page.getByLabel("Email address").fill("fixture@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("fixture-passphrase");
  await page.getByRole("button", { name: "Sign in with email" }).click();
  const first = page
    .getByRole("columnheader")
    .filter({ hasText: "First Hospital" });
  await expect(first).toContainText("Best match");
  await expect(first).toContainText(rows[0].phone);
  await expect(first).toContainText(rows[0].address);
  await expect(page.getByText("Account & permissions")).toHaveCount(0);
  await expect(page.getByRole("button", {name:"Check setup", exact:true})).toHaveCount(0);
  await page.getByLabel("Account menu", {exact:true}).click();
  await expect(page.locator("header").getByRole("button", {name:"Sign out",exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  const previous = page.locator(".previous-enquiries");
  await expect(previous).not.toHaveAttribute("open", "");
  await expect(previous.locator(".saved-entry").first()).toBeHidden();
  await previous.locator("summary").click();
  await expect(previous.locator(".saved-entry").first()).toBeVisible();
  await previous.locator("summary").click();
  await expect(previous.locator(".saved-entry").first()).toBeHidden();
  await page.getByRole("button", { name: "Share comparison", exact: true }).click();
  const sharing = page.getByRole("dialog", { name: "Share comparison on WhatsApp" });
  const message = await sharing.getByLabel("Message preview").inputValue();
  expect(message).toContain("First Hospital");
  expect(message).toContain("Second Hospital");
  expect(message).toContain(rows[0].phone);
  expect(message).toContain(rows[1].maps);
  expect(message).toContain("Oxygen support is available now.");
  expect(message).toContain("Still unconfirmed:");
  expect(message).toContain("oxygen now");
  expect(message).toContain("not hospital confirmations");
  expect(message).not.toContain("Private Fixture Patient");
  expect(message).not.toContain("Patient age");
  const destination = new URL((await sharing.getByRole("link", { name: "Open WhatsApp" }).getAttribute("href"))!);
  expect(destination.origin).toBe("https://wa.me");
  expect(destination.searchParams.get("text")).toBe(message);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(sharing.getByRole("link", { name: "Open WhatsApp" })).toBeVisible();
  await page.screenshot({ path: ".tools/comparison-whatsapp-mobile.png", fullPage: true });
  await sharing.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Add hospital", exact: true }).click();
  await page.getByRole("button", { name: /Third Hospital/ }).click();
  const dialog = page.getByRole("dialog", { name: "Hospital enquiry" });
  await expect(dialog).toContainText(rows[2].name);
  await expect(dialog).toContainText(rows[2].phone);
  await expect(dialog).not.toContainText("playing the admissions desk");
  await expect(
    dialog.getByRole("button", { name: "Start conversation", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: ".tools/expanded-call-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: ".tools/expanded-call-mobile.png",
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await page.locator(".voice-journey").screenshot({ path: ".tools/compact-toolbar-mobile.png" });
  await page.setViewportSize({ width: 1280, height: 900 });
  const actionRow = page.getByRole("group", { name: "Comparison actions" });
  await expect(actionRow.getByRole("button")).toHaveCount(3);
  const tops = await actionRow.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top));
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(2);
  await page.locator(".voice-journey").screenshot({ path: ".tools/compact-toolbar-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  items[2].browser = browser("c", {
    emergency: "yes",
    capability: "yes",
    bed: "yes",
    oxygen: "yes",
    scheme: "yes",
    cashless: "yes",
    deposit: 0,
  });
  await page
    .getByRole("button", { name: "Refresh status", exact: true })
    .click();
  await expect(
    page.getByRole("article", { name: "Third Hospital", exact: true }),
  ).toContainText("Best match");
  await expect(
    page.getByRole("article", { name: "First Hospital", exact: true }),
  ).toContainText("2nd best match");
  for (const width of [320, 390, 768, 850]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.locator(".mobile-hospital")).toHaveCount(3);
    const third = page.getByRole("article", {
      name: "Third Hospital",
      exact: true,
    });
    await expect(
      third.getByRole("link", { name: "Call Third Hospital", exact: true }),
    ).toHaveAttribute("href", "tel:08012340002");
    await expect(
      third.getByText(rows[2].address, { exact: true }),
    ).toBeVisible();
    const details = third.locator("details");
    if (!(await details.getAttribute("open"))) {
      if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open)))
        await details.locator("summary").click();
    }
    await expect(
      details
        .locator("dl > div")
        .filter({ has: page.getByText("ICU now", { exact: true }) })
        .locator("dd"),
    ).toHaveText("Yes");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await third.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({
      path: ".tools/mobile-comparison-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.getByRole("columnheader").filter({ hasText: "Third Hospital" }),
  ).toContainText("Best match");
  await page.screenshot({
    path: ".tools/expanded-comparison-mobile.png",
    fullPage: true,
  });
  expect(discoveries).toBe(0);
  expect(additions).toBe(1);
  expect(voiceStarts).toBe(0);
});
