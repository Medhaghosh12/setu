import { test, expect } from "@playwright/test";
for (const allowed of [false, true]) {
  test(`browser roleplay works with telephone permission ${allowed} and requests no session without a microphone`, async ({
    page,
    baseURL,
  }) => {
    test.skip(!baseURL?.includes("127.0.0.1"), "Fixtures are local only");
    const id = "81453a82-2308-4c44-bc0a-047a88111110";
    const user = {
      id,
      email: "presenter@example.invalid",
      app_metadata: {},
      user_metadata: {},
    };
    await page.route("**/.netlify/identity/**", (r) => {
      const p = new URL(r.request().url()).pathname;
      if (p.endsWith("settings"))
        return r.fulfill({
          json: { disable_signup: true, external: { email: true } },
        });
      if (p.endsWith("token"))
        return r.fulfill({
          json: {
            access_token: "local-only",
            refresh_token: "local-fixture",
            token_type: "bearer",
            expires_in: 3600,
          },
        });
      if (p.endsWith("user")) return r.fulfill({ json: user });
      return r.fulfill({ status: 404 });
    });
    const searches = [
      {
        id: "fixture",
        source: allowed ? "google" : "directory",
        created: new Date().toISOString(),
        preferences: {
          language: "English",
          context: "Chest pain",
          specialty: "Cardiology",
          bed: "ICU bed",
          coverage: "Ayushman Bharat PM-JAY",
          support: ["Oxygen support"],
        },
        items: [
          {
            id: "a",
            position: 1,
            name: allowed ? null : "Lakeview Medical Centre",
            state: "unsent",
            answers: null,
            updated: null,
            browser: {
              id: "browser-a",
              state: "done",
              answers: {
                bed: "yes",
                deposit: 10000,
                oxygen: "yes",
                ventilator: "no",
                blood: "yes",
                estimated_cost: 50000,
              },
              range: null,
              updated: new Date().toISOString(),
            },
          },
          {
            id: "b",
            position: 2,
            name: allowed ? null : "River Hospital",
            state: "unsent",
            answers: null,
            updated: null,
            browser: {
              id: "browser-b",
              state: "done",
              answers: { bed: "no", oxygen: "no", estimated_cost: 40000 },
              range: { min: 12000, max: 18000 },
              updated: new Date().toISOString(),
            },
          },
        ],
      },
    ];
    let browserEnabled = true;
    let releaseNames!: () => void;
    const namesReady = new Promise<void>((resolve) => {
      releaseNames = resolve;
    });
    await page.route("**/api/enquiries*", (r) =>
      r.request().method() === "POST" &&
      r.request().postDataJSON().action === "names"
        ? namesReady.then(() =>
            r.fulfill({
              json: {
                a: {
                  name: "Lakeview Medical Centre",
                  phone: "080 1234 5678",
                  maps: "https://www.google.com/maps/?cid=123",
                },
                b: {
                  name: "River Hospital",
                  phone: "080 8765 4321",
                  maps: "https://www.google.com/maps/?cid=456",
                },
              },
            }),
          )
        : r.fulfill({
            json: {
              id,
              allowed,
              admin: false,
              enabled: false,
              browserEnabled,
              browserStatus: browserEnabled ? "ready" : "origin",
              searches,
              delegated: [],
            },
          }),
    );
    let starts = 0;
    await page.route("**/api/browser-voice", (r) => {
      starts++;
      return r.fulfill({ status: 429, json: { error: "voice_active" } });
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async () => {
          throw new DOMException("denied", "NotAllowedError");
        },
      });
    });
    await page.goto("/sign-in/");
    await page.getByLabel("Email address").fill(user.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("fixture-passphrase");
    await page.getByRole("button", { name: "Sign in with email" }).click();
    const cells = page.getByRole("table");
    if (allowed) {
      await expect(
        page.getByRole("button", {
          name: "Open conversation for Listing 1",
        }),
      ).toBeDisabled();
    }
    releaseNames();
    await expect(
      page.getByText("Phone demos are switched off.", { exact: false }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Responses appear as each conversation is analysed.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Open conversation for Lakeview Medical Centre",
      }),
    ).toBeEnabled();
    if (allowed) {
      await expect(
        page.getByRole("link", {
          name: "Call Lakeview Medical Centre",
          exact: true,
        }),
      ).toHaveAttribute("href", "tel:08012345678");
      await expect(
        page.getByRole("link", { name: "Map for River Hospital", exact: true }),
      ).toHaveAttribute("href", "https://www.google.com/maps/?cid=456");
      const viewport = page.viewportSize();
      await page.screenshot({
        path: ".tools/comparison-desktop.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: ".tools/comparison-mobile.png",
        fullPage: true,
      });
      if (viewport) await page.setViewportSize(viewport);
    }
    await expect(
      page.getByRole("rowheader", {
        name: "Requested criteria matched",
        exact: true,
      }),
    ).toBeVisible();
    await expect(cells).toContainText("₹10,000");
    await expect(cells).toContainText("₹50,000");
    await expect(cells).toContainText("₹40,000");
    const oxygen = cells.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: "Oxygen now", exact: true }),
    });
    await expect(oxygen.getByRole("cell").nth(0)).toHaveText("Yes");
    await expect(oxygen.getByRole("cell").nth(1)).toHaveText("No");
    await expect(cells).toContainText("₹12,000–₹18,000");
    const row = cells
      .getByRole("row")
      .filter({ has: page.getByRole("rowheader", { name: "ICU bed now" }) });
    await expect(row.getByRole("cell").nth(0)).toHaveText("Yes");
    await expect(row.getByRole("cell").nth(1)).toHaveText("No");
    await page
      .getByRole("button", {
        name: "Open conversation for Lakeview Medical Centre",
      })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Lakeview Medical Centre");
    await expect(dialog).not.toContainText("playing the admissions desk");
    await expect(
      dialog.getByRole("log", { name: "Live conversation transcript" }),
    ).toHaveCount(0);
    for (const width of [1440, 834, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (process.env.SETU_SCREENSHOTS)
        await page.screenshot({
          path: ".tools/browser-voice" + width + ".png",
          fullPage: true,
        });
    }
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Start conversation" }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Microphone access was denied",
    );
    expect(starts).toBe(0);
    await page.evaluate(() =>
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => ({ getTracks: () => [{ stop() {} }] }),
      }),
    );
    await dialog.getByRole("button", { name: "Start conversation" }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Finish the active conversation",
    );
    expect(starts).toBe(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Open conversation for Lakeview Medical Centre",
      }),
    ).toBeFocused();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await expect(cells).toContainText("₹12,000–₹18,000");
    browserEnabled = false;
    await page.reload();
    await expect(
      page.getByRole("button", {
        name: "Open conversation for Lakeview Medical Centre",
      }),
    ).toBeDisabled();
    await expect(
      page.getByRole("link", { name: "Open browser voice preview" }),
    ).toHaveAttribute(
      "href",
      "https://browser-voice--setu-care-demo.netlify.app/enquiries/",
    );
  });
}
