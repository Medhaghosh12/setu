import { test, expect, type Locator } from "@playwright/test";
async function send(dialog: Locator, value: string) {
  const input = dialog.getByRole("textbox", { name: "Message", exact: true });
  await expect(input).toHaveValue(value);
  await expect(input).toHaveAttribute("readonly", "");
  await expect(dialog.locator(".wa-demo-options")).toHaveCount(0);
  if (value === "Arun") await dialog.locator(".wa-demo-phone").screenshot({ path: ".tools/whatsapp-name-typing.png" });
  const send = dialog.getByRole("button", {
    name: "Send message",
    exact: true,
  });
  await expect(send).toBeEnabled();
  await send.click();
}
async function choose(dialog: Locator, option: string, typed = false) {
  await dialog.getByRole("button", { name: option, exact: true }).click();
  if (typed) await send(dialog, option);
  else {
    await expect(
      dialog.getByRole("textbox", { name: "Message", exact: true }),
    ).toHaveValue("");
    await expect(
      dialog.getByRole("button", { name: "Send message", exact: true }),
    ).toBeDisabled();
    await expect(dialog.locator(".wa-demo-you").last()).toContainText(option);
  }
}
test("WhatsApp composer, form preferences, incoming pings and paused interaction work without external requests", async ({
  page,
}) => {
  test.setTimeout(75000);
  let paid = 0;
  await page.addInitScript(() => {
    (window as any).__pings = 0;
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as any).__pings++;
      return create.call(this);
    };
  });
  await page.route(
    /(?:\/api\/(?:browser-voice|enquiries|discovery)|api\.elevenlabs\.io|wa\.me)/,
    (r) => {
      paid++;
      return r.fulfill({
        status: 503,
        json: { error: "No external requests expected" },
      });
    },
  );
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Chat on WhatsApp",
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "SETU on WhatsApp" }),
    phone = dialog.locator(".wa-demo-phone");
  await expect(dialog).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(
    phone.getByRole("img", { name: "SETU logo", exact: true }),
  ).toBeVisible();
  await expect(
    phone.getByLabel("Illustrative verification badge"),
  ).toBeVisible();
  await expect(phone).not.toContainText(/sample|demo|preview|fictional/i);
  await phone.getByLabel("Conversation options", { exact: true }).click();
  await expect(
    phone.getByRole("button", { name: "Restart conversation" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => (window as any).__pings)).toBe(0);
  await dialog
    .getByRole("button", { name: "Enable notification sounds", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Play sample for me", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-you").last()).toContainText("English");
  await dialog
    .getByRole("button", { name: "Pause sample", exact: true })
    .click();
  const prior = await page.evaluate(() => (window as any).__pings);
  await dialog
    .getByRole("button", { name: "Next message", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-options")).toHaveAccessibleName(
    "Who needs care?",
  );
  await expect
    .poll(() => page.evaluate(() => (window as any).__pings))
    .toBe(prior + 1);
  await dialog
    .getByRole("button", { name: "Mute notification sounds", exact: true })
    .click();
  const muted = await page.evaluate(() => (window as any).__pings);
  await choose(dialog, "Family or friend");
  await expect(
    phone.getByRole("button", { name: "Indiranagar, Bengaluru", exact: true }),
  ).toHaveCount(0);
  await send(dialog, "Indiranagar, Bengaluru");
  await expect(phone).toContainText("What is the patient’s first name?");
  await expect(
    phone.getByRole("button", { name: "Arun", exact: true }),
  ).toHaveCount(0);
  await send(dialog, "Arun");
  await send(dialog, "58");
  await phone
    .getByRole("button", { name: "Road accident", exact: true })
    .click();
  await phone.getByRole("button", { name: "Not sure", exact: true }).click();
  await expect(
    phone.getByRole("button", { name: "Road accident", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await phone.getByRole("button", { name: "Chest pain", exact: true }).click();
  await phone
    .getByRole("button", { name: "Confirm emergency", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-you").last()).toContainText(
    "Chest pain",
  );
  await choose(dialog, "General ward");
  await phone
    .getByRole("button", { name: "Oxygen support", exact: true })
    .click();
  await phone
    .getByRole("button", { name: "None / not sure", exact: true })
    .click();
  await expect(
    phone.getByRole("button", { name: "Oxygen support", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await phone
    .getByRole("button", { name: "Oxygen support", exact: true })
    .click();
  await phone
    .getByRole("button", { name: "Blood availability", exact: true })
    .click();
  await phone
    .getByRole("button", { name: "Confirm support", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-you").last()).toContainText(
    "Oxygen support, Blood availability",
  );
  await choose(dialog, "O+");
  await choose(dialog, "Skip insurance");
  await phone.getByRole("button", { name: "Private", exact: true }).click();
  await phone.getByRole("button", { name: "Charitable", exact: true }).click();
  await phone
    .getByRole("button", { name: "Confirm hospitals", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-you").last()).toContainText(
    "Private, Charitable",
  );
  await choose(dialog, "Cardiology");
  await choose(dialog, "Up to ₹10,000");
  await choose(dialog, "Here on WhatsApp");
  await expect(phone).toContainText("gathering enquiry responses");
  await expect(phone).toContainText("Here’s your hospital comparison.");
  const summary = phone.locator(".wa-demo-setu").last();
  for (const text of [
    "Indiranagar, Bengaluru",
    "Cardiology assessment",
    "General ward",
    "Oxygen support",
    "Insurance was not requested",
    "above your selected budget",
    "Chat language preference: English",
    "Blood group preference: O+",
    "Private, Charitable",
  ])
    await expect(summary).toContainText(text);
  await expect(phone).not.toContainText(/sample|demo|preview|fictional/i);
  expect(await page.evaluate(() => (window as any).__pings)).toBe(muted);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(
      dialog.getByRole("button", { name: "Start again", exact: true }),
    ).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const ratio = await phone.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.width / r.height;
    });
    expect(Math.abs(ratio - 390 / 844)).toBeLessThan(0.002);
    await page.screenshot({ path: `.tools/whatsapp-composer-${width}.png` });
  }
  await dialog
    .getByRole("button", { name: "Start again", exact: true })
    .click();
  await expect(
    phone.getByRole("button", { name: "English", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".tools/whatsapp-composer-initial.png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(paid).toBe(0);
});
test("single-message stepping pauses and government-only replies skip deposit questions", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Chat on WhatsApp", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "SETU on WhatsApp" }),
    phone = dialog.locator(".wa-demo-phone"),
    next = dialog.getByRole("button", { name: "Next message", exact: true }),
    messages = phone.locator(".wa-demo-message:not([role=status])");
  await expect(messages).toHaveCount(2);
  await next.click();
  await expect(messages).toHaveCount(3);
  await page.waitForTimeout(1400);
  await expect(messages).toHaveCount(3);
  await next.click();
  await expect(messages).toHaveCount(4);
  while (
    !(await phone
      .getByRole("button", { name: "Confirm hospitals", exact: true })
      .count())
  )
    await next.click();
  await phone.getByRole("button", { name: "Government", exact: true }).click();
  await phone
    .getByRole("button", { name: "Confirm hospitals", exact: true })
    .click();
  await expect(phone.locator(".wa-demo-you").last()).toContainText(
    "Government",
  );
  await choose(dialog, "Not sure");
  await expect(
    phone.getByRole("button", { name: "Here on WhatsApp", exact: true }),
  ).toBeVisible();
  await expect(phone).not.toContainText("Maximum admission deposit?");
  while (await next.count()) await next.click();
  await expect(phone).toContainText("Deposit questions were skipped");
  await expect(phone).not.toContainText(
    "Which language should I use for enquiries",
  );
});
