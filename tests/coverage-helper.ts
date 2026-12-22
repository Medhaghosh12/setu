import { expect, type Page } from "@playwright/test";
export async function chooseCoverage(page: Page, value: string) {
  if (!value) {
    const clear = page.getByRole("button", {
      name: "Clear health card or insurance",
      exact: true,
    });
    if (await clear.count()) await clear.click();
    return;
  }
  const input = page.getByRole("combobox", {
    name: /Health card or insurance \(optional\)/i,
  });
  await input.fill(value);
  const option = page.getByRole("option").filter({ hasText: value }).first();
  await expect(option).toBeVisible();
  await option.click();
}
