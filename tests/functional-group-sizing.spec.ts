import { expect, test, type Locator, type Page } from "@playwright/test";

async function expectControlsAtHeight(controls: Locator, height: number, label: string) {
  const metrics = await controls.evaluateAll((nodes) => nodes.map((node) => {
    const element = node as HTMLElement;
    const rect = element.getBoundingClientRect();
    return {
      label: element.getAttribute("aria-label") || element.textContent?.trim() || element.getAttribute("data-slot") || element.tagName,
      height: rect.height,
      size: element.dataset.size ?? null,
    };
  }));
  expect(metrics.length, `${label} should render controls`).toBeGreaterThan(0);
  for (const metric of metrics) {
    expect(metric.height, `${label} ${metric.label} rendered height`).toBe(height);
  }
  return metrics;
}

async function selectOneVisibleRow(page: Page, route: "projects/" | "tasks/") {
  if (route === "tasks/") await page.getByRole("tab").first().click();
  const rowCheckboxes = page.locator('[data-slot="checkbox"]:visible');
  const count = await rowCheckboxes.count();
  expect(count, `${route} should render selectable rows`).toBeGreaterThan(1);
  await rowCheckboxes.last().click();
}

test("project and task filter bars use the shared default control height", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["projects/", "tasks/"] as const) {
      await page.goto(route);
      const toolbar = page.locator(route === "projects/" ? ".projects-toolbar" : ".tasks-toolbar");
      const filters = toolbar.locator('[data-slot="select-trigger"]');
      const search = toolbar.locator('.toolbar-search [data-slot="input"]');
      await expect(search).toBeVisible();
      await expect(filters.first()).toBeVisible();

      const filterMetrics = await expectControlsAtHeight(
        toolbar.locator('.toolbar-search [data-slot="input"], [data-slot="select-trigger"]'),
        32,
        `${route} ${width}px search and filters`,
      );
      expect(filterMetrics.filter((item) => item.size === "default")).toHaveLength(await filters.count());

      await selectOneVisibleRow(page, route);
      const bulkAction = toolbar.locator('button[data-variant="destructive"]');
      await expect(bulkAction).toBeVisible();
      const actionMetrics = await expectControlsAtHeight(bulkAction, 32, `${route} ${width}px bulk action`);
      expect(actionMetrics[0].size, `${route} bulk action uses the official default Button variant`).toBe("default");
      await toolbar.screenshot({ path: `test-results/${route.slice(0, -1)}-filter-bar-${width}.png` });
    }
  }
});

test("task form controls and dialog footer share the default control height", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("dashboard/");
    await page.locator(".topbar-actions .create-button").click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog).toBeVisible();
    await dialog.evaluate(async (element) => {
      await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
    });

    const formControls = dialog.locator(
      '#task-title, #task-project, #task-status, #task-priority, button[role="combobox"][aria-label="Assignee"], button[aria-label^="Due date"]',
    );
    await expectControlsAtHeight(formControls, 32, `task dialog ${width}px form controls`);
    const selects = dialog.locator('[data-slot="select-trigger"]');
    expect(await selects.count()).toBe(3);
    for (let index = 0; index < await selects.count(); index += 1) {
      await expect(selects.nth(index)).toHaveAttribute("data-size", "default");
    }

    const footerButtons = dialog.locator('[data-slot="dialog-footer"] button[data-slot="button"]');
    const footerMetrics = await expectControlsAtHeight(footerButtons, 32, `task dialog ${width}px footer`);
    expect(footerMetrics.map((item) => item.size)).toEqual(["default", "default"]);
    await page.screenshot({ path: `test-results/task-dialog-control-sizing-${width}.png` });
  }
});
