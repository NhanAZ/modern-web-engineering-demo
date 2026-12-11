import { expect, test } from "@playwright/test";

test("Projects and Tasks use accessible shadcn Pagination compositions", async ({ page }) => {
  for (const route of ["projects/", "tasks/"]) {
    await page.goto(route);

    const pagination = page.getByRole("navigation", { name: "Pagination" });
    const previous = pagination.getByRole("button", { name: "Previous page" });
    const next = pagination.getByRole("button", { name: "Next page" });

    await expect(pagination).toBeVisible();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
    await next.click();
    await expect(pagination.getByText(/Page 2 of \d+/)).toBeVisible();
    await expect(previous).toBeEnabled();
    await previous.click();
    await expect(pagination.getByText(/Page 1 of \d+/)).toBeVisible();
  }
});
