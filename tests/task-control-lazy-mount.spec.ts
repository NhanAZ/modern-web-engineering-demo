import { expect, test } from "@playwright/test";

test("task row Select and DropdownMenu primitives mount on demand and preserve keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("tasks/");

  const rows = page.locator(".task-table-wrap tbody tr");
  const firstRow = rows.first();
  await expect(rows).toHaveCount(8);
  await expect(page.locator(".task-table-wrap .task-status-trigger")).toHaveCount(8);
  await expect(page.locator(".task-table-wrap [data-slot='select-trigger']")).toHaveCount(0);
  await expect(page.locator(".task-table-wrap [data-slot='dropdown-menu-trigger']")).toHaveCount(0);
  await page.screenshot({ path: "test-results/task-list-lazy-controls.png" });

  const statusButton = firstRow.locator(".task-status-trigger");
  const originalStatus = (await statusButton.innerText()).trim();
  const targetStatus = originalStatus === "Done" ? "Backlog" : "Done";
  const taskTitle = (await firstRow.locator(".task-title-button").innerText()).trim();
  await expect(statusButton).toHaveAttribute("aria-haspopup", "listbox");
  await statusButton.click();
  const statusList = page.getByRole("listbox");
  await expect(statusList).toBeVisible();
  await expect(page.locator(".task-table-wrap [data-slot='select-trigger']")).toHaveCount(1);
  await statusList.getByRole("option", { name: targetStatus }).click();
  await expect(firstRow.locator(".task-status-trigger")).toContainText(targetStatus);
  await expect(firstRow.locator(".task-status-trigger")).toBeFocused();
  await expect(page.locator(".task-table-wrap [data-slot='select-trigger']")).toHaveCount(0);

  await firstRow.locator(".task-status-trigger").click();
  await page.getByRole("listbox").getByRole("option", { name: originalStatus }).click();
  await expect(firstRow.locator(".task-status-trigger")).toContainText(originalStatus);

  const actionButton = firstRow.getByRole("button", { name: /Actions for/ });
  await expect(page.locator(".task-table-wrap [data-slot='dropdown-menu-trigger']")).toHaveCount(0);
  await actionButton.click();
  const actionMenu = page.getByRole("menu");
  await expect(actionMenu).toBeVisible();
  await expect(page.locator(".task-table-wrap [data-slot='dropdown-menu-trigger']")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(actionMenu).toBeHidden();
  await expect(actionButton).toBeFocused();

  await actionButton.click();
  await page.getByRole("menuitem", { name: "Open details" }).click();
  await expect(page.getByRole("heading", { name: taskTitle })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: taskTitle })).toBeHidden();
});
