import { expect, test } from "@playwright/test";

test("workspace routes expose one primary main landmark", async ({ page }) => {
  for (const route of ["dashboard/", "projects/", "tasks/", "settings/", "vi/dashboard/", "vi/projects/", "en-gb/tasks/"]) {
    await page.goto(route);

    const main = page.getByRole("main");
    await expect(main, `${route} should expose one main landmark`).toHaveCount(1);
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("an accessible browser journey finds a project task and reads its details", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open workspace", exact: true }).click();

  await page.getByRole("link", { name: "Projects", exact: true }).click();
  const projectRow = page.getByRole("row").filter({ hasText: "Customer research" });
  await expect(projectRow.getByRole("cell", { name: "Complete", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("textbox", { name: "Search tasks" }).fill("Share interview synthesis");
  const taskRow = page.getByRole("row").filter({ hasText: "Share interview synthesis" });
  await expect(taskRow.getByRole("cell", { name: "Customer research", exact: true })).toBeVisible();
  await expect(taskRow.getByRole("button", { name: "Change status for Share interview synthesis" })).toContainText("Done");

  await taskRow.getByRole("button", { name: "Open task Share interview synthesis" }).click();
  const details = page.getByRole("dialog", { name: "Share interview synthesis" });
  await expect(details).toBeVisible();
  await expect(details.getByText("DAY-268 · Customer research")).toBeVisible();
  await expect(details.getByRole("combobox", { name: "Status" })).toContainText("Done");
});
