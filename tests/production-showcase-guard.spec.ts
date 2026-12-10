import { expect, test } from "@playwright/test";

test("component lab routes remain unavailable in the static production export", async ({ page }) => {
  for (const route of ["dev/ui/", "en-gb/dev/ui/", "vi/dev/ui/"]) {
    await page.goto(route);
    await expect(page.getByText(/This page could not be found/i)).toBeVisible();
    await expect(page.getByTestId("foundation-variants")).toHaveCount(0);
  }
});
