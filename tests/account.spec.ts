import { chooseCoverage } from "./coverage-helper";
import { test, expect, type Page } from "@playwright/test";
import type { Account, Saved } from "../lib/enquiries";
import type { CareRecord } from "../lib/care";
import { defaults } from "../lib/demo";

test("signed-in Find hospitals prepares two cases and opens the first voice panel without starting audio", async ({
  page,
}) => {
  const id = "81453a82-2308-4c44-bc0a-047a88111112";
  const preferences = {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU",
    coverage: "",
    language: "English",
    patientName: "Fixture Patient",
    patientAge: 29,
  };
  const items = ["First Hospital", "Second Hospital"].map((name, i) => ({
    id: "enquiry-" + i,
    name,
    position: i + 1,
    state: "unsent",
    answers: null,
    updated: null,
  }));
  let saved = false,
    voiceRequests = 0;
  await page.route("**/api/enquiries*", (r) => {
    if (
      r.request().method() === "POST" &&
      r.request().postDataJSON().action === "save"
    ) {
      const p = r.request().postDataJSON().preferences;
      expect(p.patientName).toBe("Fixture Patient");
      expect(p.patientAge).toBe(29);
      saved = true;
      return r.fulfill({ json: { id } });
    }
    return r.fulfill({
      json: {
        id: "81453a82-2308-4c44-bc0a-047a88111110",
        admin: false,
        allowed: false,
        enabled: false,
        browserEnabled: true,
        browserStatus: "ready",
        delegated: [],
        searches: saved
          ? [
              {
                id,
                source: "google",
                created: new Date().toISOString(),
                preferences,
                items,
              },
            ]
          : [],
      },
    });
  });
  await page.route("**/api/browser-voice", (r) => {
    voiceRequests++;
    return r.fulfill({ status: 503, json: { error: "fixture" } });
  });
  await page.route("**/api/discovery", (r) => {
    const body = r.request().postDataJSON();
    expect(body.shortlistSize).toBe(2);
    return r.fulfill({
      json: {
        source: "google",
        plan: "",
        location: "Fixture",
        found: 3,
        results: ["First Hospital", "Second Hospital", "Third Hospital"].map(
          (name, i) => ({
            id: "place-" + i,
            name,
            address: "Fixture",
            area: "Fixture",
            pin: "560103",
            owner: "Private",
            scope: "nearby",
            distanceM: (i + 1) * 1000,
            durationSec: (i + 1) * 60,
          }),
        ),
        receipt: { payload: "fixture-top-two", signature: "fixture" },
      },
    });
  });
  await page.goto("/sign-in/");
  await page.getByLabel("Email address").fill("tester@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await expect(page).toHaveURL(/\/enquiries\//);
  await page.evaluate(
    (draft) => {
      sessionStorage.setItem("setu.draft.v1", JSON.stringify(draft));
      sessionStorage.setItem("setu.voice.flow", "top-two");
    },
    { ...defaults, ...preferences, location: "560103", who: "Myself" },
  );
  await page.goto("/search/discover/");
  await expect(page).toHaveURL(new RegExp("request=" + id + "&voice=1"));
  await expect(page.getByRole("dialog")).toContainText("First Hospital");
  await expect(page.getByRole("dialog")).not.toContainText("Fixture Patient");
  expect(saved).toBe(true);
  expect(voiceRequests).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("table")).toContainText("Second Hospital");
  await expect(page.getByRole("table")).not.toContainText("Third Hospital");
});

test.beforeEach(async ({ page, baseURL }) => {
  test.skip(
    !baseURL?.includes("127.0.0.1"),
    "Only run provider fixtures against the local build",
  );
  const user = {
    id: "81453a82-2308-4c44-bc0a-047a88111110",
    email: "tester@example.invalid",
    app_metadata: {},
    user_metadata: {},
  };
  await page.route("**/.netlify/identity/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/settings"))
      return route.fulfill({
        json: { disable_signup: true, external: { email: true, google: true } },
      });
    if (url.pathname.endsWith("/token") || url.pathname.endsWith("/verify"))
      return route.fulfill({
        json: {
          access_token: "local-only",
          refresh_token: "local-fixture",
          token_type: "bearer",
          expires_in: 3600,
        },
      });
    if (url.pathname.endsWith("/user")) return route.fulfill({ json: user });
    return route.fulfill({ status: 404 });
  });
});

async function screens(page: Page, view: string) {
  const initialViewport = page.viewportSize();
  for (const width of [1440, 834, 390, 320]) {
    const height = width === 320 ? 640 : 880;
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images, async (image) => {
          // Responsive srcSet can switch while decode is pending after a resize.
          // Retry that cancellation, but still fail on an actually broken image.
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              await image.decode();
              return;
            } catch (error) {
              if (attempt === 2) throw error;
              await new Promise<void>((resolve) =>
                requestAnimationFrame(() => resolve()),
              );
            }
          }
        }),
      );
    });
    if (view === "setu-login" || view === "setu-signup") {
      const controls = await page
        .locator(".account-google, .account-input, .account-submit")
        .evaluateAll((el) =>
          el.map((item) => {
            const { x, width } = item.getBoundingClientRect();
            return [x, width];
          }),
        );
      expect(controls).toHaveLength(4);
      for (const bounds of controls) expect(bounds).toEqual(controls[0]);
      if (width === 320) {
        // Reserve the bottom of the viewport for Netlify's floating badge.
        const bottom = await page
          .locator(".account-switch")
          .evaluate((element) => element.getBoundingClientRect().bottom);
        expect(bottom).toBeLessThanOrEqual(height - 56);
      }
      await expect(page.locator(".account-google img")).toBeVisible();
      await expect(
        page.locator(".account-guest .illustration img"),
      ).toBeVisible();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (process.env.SETU_SCREENSHOTS)
      await page.screenshot({
        path: ".tools/" + view + width + ".png",
        fullPage: true,
      });
  }
  if (initialViewport) await page.setViewportSize(initialViewport);
}

test("password visibility, recovery and quick guest access work on a small phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/sign-in/");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("local-only");
  await page.getByRole("button", { name: "Show password" }).press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("button", { name: "Send reset link" }),
  ).toBeVisible();
  await expect(password).toHaveCount(0);
  await page.getByRole("button", { name: "Back to sign-in" }).click();
  await expect(password).toHaveValue("");
  const guest = page
    .getByRole("banner")
    .getByRole("link", { name: "Find care", exact: true });
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await expect(guest).toBeInViewport();
  await guest.click();
  await expect(page).toHaveURL(/\/emergency\/$/);
});

test("closed registration keeps sign-in and guest search, with no public signup", async ({
  page,
}) => {
  await page.goto("/sign-in/");
  await expect(
    page.getByText(/New accounts currently require an invitation/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create account", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sign in with email" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Continue as guest" }),
  ).toBeVisible();
});

for (const flow of ["confirm", "automatic", "unavailable"] as const) {
  test("public email signup · " + flow, async ({ page }) => {
    const address = "signup@example.invalid";
    const id = "81453a82-2308-4c44-bc0a-047a88111110";
    let submissions = 0;
    await page.route("**/.netlify/identity/settings", (route) =>
      route.fulfill({
        json: {
          disable_signup: false,
          autoconfirm: flow === "automatic",
          external: { google: true, email: true },
        },
      }),
    );
    await page.route("**/.netlify/identity/signup", async (route) => {
      const body = route.request().postDataJSON();
      expect(Object.keys(body).sort()).toEqual(["email", "password"]);
      expect(body.email).toBe(address);
      submissions++;
      if (flow === "unavailable")
        return route.fulfill({ status: 503, json: { msg: "Unavailable" } });
      await route.fulfill({
        json: {
          id,
          email: address,
          ...(flow === "automatic"
            ? { confirmed_at: new Date().toISOString() }
            : {}),
        },
      });
    });
    await page.route("**/api/enquiries", (route) =>
      route.fulfill({
        json: {
          id,
          admin: false,
          allowed: false,
          enabled: false,
          delegated: [],
          searches: [],
        },
      }),
    );
    await page.goto("/sign-in/");
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
    if (flow === "confirm") await screens(page, "setu-signup");
    await page.getByLabel("Email address").fill(address);
    await page.getByLabel(/New password/).fill("short");
    await page.getByText("Create account with email").click();
    expect(submissions).toBe(0);
    await page.getByLabel(/New password/).fill("local-test-passphrase");
    await page.getByText("Create account with email").click();
    if (flow === "unavailable") {
      await expect(page.locator("main [role=alert]")).toContainText(
        "Couldn’t create",
      );
      await expect(page.getByText(/Check your inbox/)).toHaveCount(0);
      await expect(page).toHaveURL(/\/sign-in\/$/);
      return;
    }
    if (flow === "confirm") {
      await expect(
        page.getByRole("heading", { name: "Check your inbox." }),
      ).toBeVisible();
      await expect(page.locator("input[type=password]")).toHaveCount(0);
      await page.goto("/#confirmation_token=local-only");
    }
    await expect(page.getByText(/Save your first shortlist/)).toBeVisible();
    await expect(page).toHaveURL(/\/enquiries\/$/);
    await expect(page.getByText(/Grant demo call access/)).toHaveCount(0);
    expect(submissions).toBe(1);
  });
}

test("invite link on the homepage opens password setup and clears the token", async ({
  page,
}) => {
  await page.goto("/#invite_token=fixture");
  await expect(page.getByLabel(/New password/)).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in\/$/);
});

test("profiles, preferences and private prefill across reloads", async ({
  page,
}) => {
  let saved: CareRecord = {
    owner: "81453a82-2308-4c44-bc0a-047a88111110",
    revision: 0,
    settings: { people: [], updates: "Account only" },
  };
  await page.route("**/api/enquiries", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          id: saved.owner,
          admin: false,
          allowed: false,
          enabled: false,
          searches: [],
          delegated: [],
        },
      });
    const body = route.request().postDataJSON();
    if (body.action === "save") {
      expect(body.preferences.language).toBe("Hindi");
      return route.fulfill({
        json: { id: "81453a82-2308-4c44-bc0a-047a88111119" },
      });
    }
    if (body.action === "saveProfiles") {
      expect(body.owner).toEqual(saved.owner);
      expect(body.revision).toEqual(saved.revision);
      saved = {
        owner: saved.owner,
        settings: body.settings,
        revision: saved.revision + 1,
      };
    } else expect(body.action).toBe("profiles");
    return route.fulfill({ json: saved });
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/sign-in/");
  await page.getByLabel("Email address").fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-passphrase");
  await button("Sign in with email").click();
  await page.getByLabel("Account menu", { exact: true }).click();
  await page.locator(".profile-popover").getByRole("link", { name: "Profile & preferences", exact: true }).click();
  await button("Add profile").click();
  await page.getByLabel("Nickname").fill("Papa");
  for (const [field, value] of [
    ["Relationship", "Father"],
    ["Insurance plan", "Activ One"],
    ["Hospital preference", "Private first"],
    ["Voice enquiry language", "Hindi"],
  ])
    await page.getByLabel(field).selectOption(value);
  await screens(page, "care-dialog");
  await button("Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page
    .getByLabel("How would you like to get updates?")
    .selectOption("Ask me on WhatsApp");
  await expect(page.getByText("Preference saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Papa · Father")).toBeVisible();
  await expect(
    page.getByLabel("How would you like to get updates?"),
  ).toHaveValue("Ask me on WhatsApp");
  await screens(page, "care-list");
  await page
    .getByRole("article")
    .getByRole("button", { name: "Find care" })
    .click();
  await page.getByText("Patient details (optional)", { exact: true }).click();
  await expect(page.getByLabel("Use a saved profile")).toHaveValue(
    saved.settings.people[0].id,
  );
  await expect(page.getByLabel("Patient’s location")).toHaveValue("");
  await page.getByLabel("Patient’s location").fill("560103");
  await page.getByText("Continue").click();
  await expect(
    page.getByRole("checkbox", { name: "Not sure", exact: true }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Not sure", exact: true }).check();
  await page.getByText("Continue").click();
  await expect(
    page.getByLabel("Health card or insurance (Optional)"),
  ).toHaveValue("Aditya Birla Health Insurance – Activ One");
  await expect(
    page.getByRole("checkbox", { name: "Private", exact: true }),
  ).toBeChecked();
  let sent: unknown;
  await page.route("**/api/discovery", async (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({
      json: {
        source: "google",
        location: "Fixture locality",
        plan: "",
        found: 1,
        results: [
          {
            id: "fixture-private",
            name: "Fixture private hospital",
            address: "Fixture address 560103",
            area: "Bengaluru",
            pin: "560103",
            owner: "Private",
            scope: "nearby",
            distanceM: 1000,
            durationSec: 120,
          },
        ],
        receipt: { payload: "fixture", signature: "fixture" },
      },
    });
  });
  await chooseCoverage(page, "");
  await page
    .getByRole("button", { name: "Find hospitals", exact: true })
    .click();
  await expect(page).toHaveURL(/request=.*&voice=1/);
  expect(sent).toEqual({
    action: "search",
    location: "560103",
    preference: "Private",
    plan: "",
    directoryOnly: false,
    expanded: true,
    shortlistSize: 2,
  });
  await page.goto("/profiles/");
  await button("Edit").click();
  await page.getByLabel("Nickname").fill("Baba");
  await button("Save profile").click();
  await expect(page.getByText("Baba · Father")).toBeVisible();
  await button("Remove").click();
  await button("Remove profile").click();
  await expect(page.getByText("Profile removed.")).toBeVisible();
  expect(saved.settings.people).toEqual([]);
});

test("rehearsal only displays recorded test replies and never submits a request", async ({
  page,
}) => {
  const submissions: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" || r.url().includes("exotel.com"))
      submissions.push(r.method());
  });
  await page.goto("/rehearsal/");
  const next = page.getByRole("button", { name: "Next step" });
  await expect(next).toBeVisible();
  await next.click();
  await next.click();
  await expect(page.locator("blockquote")).toContainText("Lakeview");
  await screens(page, "rehearse");
  await next.click();
  await expect(page.getByText("₹10,000")).toHaveCount(0);
  await next.click();
  await expect(page.getByText("₹10,000")).toBeVisible();
  const update = page.getByRole("button", { name: "Try WhatsApp update" });
  await expect(update).toBeVisible();
  await page.getByRole("button", { name: "Full ICU" }).click();
  await expect(update).toHaveCount(0);
  await next.click();
  await next.click();
  await expect(page.locator("blockquote")).toContainText("नमस्ते");
  await next.click();
  await next.click();
  await expect(page.getByText("Plan accepted")).toHaveCount(0);
  await expect(page.getByText("No", { exact: true })).toBeVisible();
  await update.click();
  await expect(page.getByRole("dialog").getByLabel("Language")).toHaveValue(
    "hi",
  );
  await page.keyboard.press("Escape");
  await expect(update).toBeFocused();
  await page.getByRole("button", { name: "No answer" }).click();
  while (await next.count()) await next.click();
  await expect(update).toHaveCount(0);
  await page.getByRole("button", { name: "Request rejected" }).click();
  await next.click();
  await expect(page.getByText(/No conversation took place/)).toBeVisible();
  await expect(page.locator(".run-results dd:not(.hint)")).toHaveCount(0);
  await expect(update).toHaveCount(0);
  expect(submissions).toEqual([]);
});

test("WhatsApp demo keeps manual drafts separate from local opt-in and delivery tests", async ({
  page,
  baseURL,
}) => {
  const unexpectedRequests: string[] = [];
  await page.route("**/*", (route) => {
    const req = route.request();
    if (
      new URL(req.url()).origin !== new URL(baseURL!).origin ||
      !["GET", "HEAD"].includes(req.method()) ||
      new URL(req.url()).pathname.startsWith("/api/")
    ) {
      unexpectedRequests.push(req.method() + " " + new URL(req.url()).pathname);
      return route.abort();
    }
    return route.fallback();
  });
  await page.goto("/rehearsal/?step=whatsapp&to=919000000000&text=PRIVATE");
  const dialog = page.getByRole("dialog", { name: "WhatsApp demo" });
  await expect(dialog).toBeVisible();
  const draft = dialog.getByRole("link", { name: "Open WhatsApp draft" });
  const checkDraft = async () => {
    const link = new URL((await draft.getAttribute("href"))!);
    expect(link.origin + link.pathname).toBe("https://wa.me/");
    expect([...link.searchParams]).toEqual([
      ["text", await dialog.locator(".wa-message p").innerText()],
    ]);
    expect(decodeURIComponent(link.search)).not.toMatch(
      /PRIVATE|\d|Lakeview|PM-JAY|ICU|₹|http/i,
    );
    await expect(draft).toHaveAttribute("rel", /noreferrer/);
  };
  const opt = dialog.getByRole("checkbox");
  const submit = dialog.getByRole("button", { name: "Simulate submission" });
  const status = dialog.getByRole("status");
  await expect(submit).toBeDisabled();
  await checkDraft();
  await screens(page, "wa-preview");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await opt.check();
  await opt.uncheck();
  await expect(submit).toBeDisabled();
  await opt.check();
  await submit.press("Enter");
  await expect(status).toContainText("Submitted");
  await expect(submit).toHaveCount(0);
  await expect(dialog.getByText("Test sent receipt")).toBeFocused();
  await dialog.getByText("Test sent receipt").press("Enter");
  await expect(status).toContainText("Delivery unconfirmed");
  await dialog.getByText("Simulate failure").click();
  await expect(status).toContainText("Failed");
  await expect(dialog.getByText("Test delivery receipt")).toHaveCount(0);
  await dialog.getByText("Reset test").click();
  await expect(submit).toBeDisabled();
  await opt.check();
  await dialog.getByLabel("Message for").selectOption("recipient");
  await expect(opt).not.toBeChecked();
  await expect(dialog.locator(".wa-message")).toContainText("contact them");
  await opt.check();
  await dialog.getByLabel("Language").selectOption("hi");
  await expect(submit).toBeDisabled();
  await expect(dialog.locator(".wa-message")).toContainText("संपर्क");
  await checkDraft();
  await opt.check();
  await submit.click();
  await dialog.getByText("Test sent receipt").click();
  await dialog.getByText("Test delivery receipt").click();
  await expect(status).toContainText("Delivered");
  await dialog.getByText("Test read receipt").click();
  await expect(status).toContainText("Read · Test complete");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Try WhatsApp update" }).click();
  await expect(opt).not.toBeChecked();
  expect(unexpectedRequests).toEqual([]);
});

test("account controls live in the header and provider administration is hidden", async ({
  page,
}) => {
  let checks = 0;
  await page.route("**/api/enquiries", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          id: "81453a82-2308-4c44-bc0a-047a88111110",
          admin: true,
          allowed: true,
          enabled: false,
          searches: [],
          delegated: [],
        },
      });
    expect(route.request().postDataJSON()).toEqual({ action: "check" });
    checks++;
    return route.fulfill({
      json: {
        inventory: "empty",
        caller: false,
        agent: true,
        webhook: true,
        flow: false,
        recipient: false,
        limit: true,
      },
    });
  });
  await page.goto("/sign-in/");
  await page.getByLabel("Email address").fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-passphrase");
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await expect(page.getByText("Account & permissions")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Check setup" })).toHaveCount(0);
  await expect(page.locator("aside").getByRole("button", { name: "Sign out" })).toHaveCount(0);
  const trigger = page.getByLabel("Account menu", { exact: true });
  await trigger.click();
  await expect(page.locator("header").getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await expect(page.locator(".profile-popover").getByRole("link", { name: "Profile & preferences" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator(".profile-popover")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await trigger.click();
  await expect(page.locator(".profile-popover")).toBeVisible();
  await page.screenshot({path:".tools/header-account-mobile.png"});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(checks).toBe(0);
  await page.route("**/.netlify/identity/logout", (route) => route.fulfill({status:204}));
  await page.locator("header").getByRole("button", {name:"Sign out", exact:true}).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".account").getByRole("link", {name:"Sign in",exact:true})).toBeVisible();
});

test("members preview a saved case without dialling and a presenter can confirm or cancel", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const account: Account = {
    id: "81453a82-2308-4c44-bc0a-047a88111110",
    admin: false,
    allowed: false,
    enabled: false,
    searches: [],
    delegated: [],
  };
  const search: Saved = {
    id: "demo",
    source: "directory",
    created: new Date().toISOString(),
    preferences: {
      language: "Hindi",
      context: "Chest pain",
      specialty: "Cardiology",
      bed: "ICU bed",
      coverage: "Activ One",
    },
    items: [
      "Lakeview Medical Centre",
      "Park Street Clinic",
      "River Hospital",
    ].map((name, i) => ({
      name,
      id: String(i),
      position: i + 1,
      state: i === 1 ? "ended" : "unsent",
      updated: null,
      answers: i === 1 ? { emergency: "yes", deposit: 10000 } : null,
    })),
  };
  let attempts = 0;
  await page.route("**/api/enquiries*", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: account });
    const payload = route.request().postDataJSON();
    if (payload.action === "names")
      return route.fulfill({
        json: {
          "0": { name: "Lakeview Medical Centre", address: "Fixture address" },
        },
      });
    if (payload.action === "favourite") {
      expect(payload.id).toEqual("0");
      search.items[0].favourite = payload.selected;
      return route.fulfill({ json: { ok: true } });
    }
    if (payload.action === "save") {
      expect(payload.preferences).toEqual(search.preferences);
      expect(Object.keys(payload)).toEqual([
        "action",
        "preferences",
        "receipt",
      ]);
      account.searches = [search];
      return route.fulfill({ json: { id: search.id } });
    }
    expect(payload).toEqual({
      action: "call",
      id: "0",
      confirm: "demo-recipient",
    });
    attempts++;
    search.items[0].state = "failed";
    return route.fulfill({ status: 502, json: { error: "failed" } });
  });
  await page.goto("/sign-in/");
  await expect(page.getByText("Continue with Google")).toBeVisible();
  await screens(page, "setu-login");
  await page.getByLabel("Email address").fill("tester@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("fictional-passphrase");
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await expect(page.getByText(/Save your first shortlist/)).toBeVisible();
  await page.route("**/api/discovery", async (route) => {
    const res = await route.fetch();
    await route.fulfill({
      json: {
        ...(await res.json()),
        receipt: { payload: "fixture", signature: "signed" },
      },
    });
  });
  await page.evaluate(
    (pref) =>
      sessionStorage.setItem(
        "setu.draft.v1",
        JSON.stringify({ ...pref, location: "560103", ownership: "" }),
      ),
    search.preferences,
  );
  await page.goto("/search/discover/");
  await page.getByLabel("Opening language").selectOption("Hindi");
  await page.getByText("Review practice case", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText("Lakeview");
  await expect(page.getByRole("table")).toContainText("₹10,000");
  const star = page.getByRole("button", { name: /Favourite Lakeview/ });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await page.locator(".previous-enquiries > summary").click();
  await page.getByRole("button", { name: "Favourites", exact: true }).click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "All enquiries", exact: true }).click();
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(page.getByText("Account & permissions")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Check setup" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: /Preview enquiry for Lakeview/ })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("नमस्ते");
  await expect(dialog).toContainText("Lakeview Medical Centre");
  await expect(dialog).toContainText("Activ One");
  await expect(dialog).toContainText("Cardiology");
  await expect(
    dialog.getByRole("button", { name: "Confirm demo call" }),
  ).toHaveCount(0);
  await screens(page, "setu-enquiry-preview");
  await dialog.getByRole("button", { name: "Done" }).click();
  expect(attempts).toBe(0);
  account.allowed = true;
  account.enabled = true;
  await page.reload();
  await expect(page.getByRole("table")).toContainText("Lakeview");
  await screens(page, "setu-history");
  await expect(
    page.getByRole("button", { name: "Try WhatsApp update" }),
  ).toHaveCount(0);
  expect(attempts).toBe(0);
  const call = page.getByRole("button", {
    name: /Call demo phone for Lakeview/,
  });
  await call.click();
  await page.getByText("Cancel", { exact: true }).click();
  expect(attempts).toBe(0);
  await call.click();
  await page.getByText("Confirm demo call").click();
  await expect(page.locator("main [role=alert]")).toContainText("declined");
  await expect(page.getByRole("table")).toContainText("Call failed");
  expect(attempts).toBe(1);
  expect(errors).toEqual([]);
});
