import { expect, test, type Locator, type Page } from "@playwright/test";

type Scenario = {
  id: string;
  prefix: string;
  width: number;
  height: number;
  theme: "light" | "dark";
  themeButton: string;
  themeLabel: string;
  searchLabel: string;
  newTaskLabel: string;
  assigneeLabel: string;
};

const scenarios: Scenario[] = [
  {
    id: "en-light-desktop",
    prefix: "",
    width: 1440,
    height: 900,
    theme: "light",
    themeButton: "Choose color theme",
    themeLabel: "Light",
    searchLabel: "Search workspace",
    newTaskLabel: "New task",
    assigneeLabel: "Assignee",
  },
  {
    id: "en-dark-mobile",
    prefix: "",
    width: 390,
    height: 844,
    theme: "dark",
    themeButton: "Choose color theme",
    themeLabel: "Dark",
    searchLabel: "Search workspace",
    newTaskLabel: "New task",
    assigneeLabel: "Assignee",
  },
  {
    id: "vi-light-mobile",
    prefix: "vi/",
    width: 390,
    height: 844,
    theme: "light",
    themeButton: "Chọn giao diện màu",
    themeLabel: "Sáng",
    searchLabel: "Tìm trong không gian làm việc",
    newTaskLabel: "Công việc mới",
    assigneeLabel: "Người phụ trách",
  },
];

async function setTheme(page: Page, scenario: Scenario) {
  await page.getByRole("button", { name: scenario.themeButton }).click();
  await page.getByRole("menuitemradio", { name: scenario.themeLabel }).click();
  if (scenario.theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function itemMetrics(items: Locator) {
  return items.evaluateAll((elements) => elements.map((element) => {
    const node = element as HTMLElement;
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return {
      value: node.getAttribute("data-value"),
      dataSelectedAttribute: node.getAttribute("data-selected"),
      selected: node.getAttribute("data-selected") === "true",
      hovered: node.matches(":hover"),
      backgroundColor: style.backgroundColor,
      backgroundAlpha: context.getImageData(0, 0, 1, 1).data[3],
      foregroundColor: style.color,
      borderRadius: style.borderRadius,
      top: rect.top,
      bottom: rect.bottom,
      height: rect.height,
    };
  }));
}

async function expectUnselectedItemsTransparent(items: Locator) {
  const metrics = await itemMetrics(items);
  expect(metrics.filter((item) => item.selected).length, "cmdk should expose at most one active item").toBeLessThanOrEqual(1);
  for (const item of metrics.filter((entry) => !entry.selected)) {
    expect(item.backgroundAlpha, `${item.value} default surface must remain transparent`).toBe(0);
  }
  expect(metrics.filter((item) => item.backgroundAlpha > 0).length, "only the current CommandItem may paint a row surface").toBeLessThanOrEqual(1);
}

async function expectPaintedRowInset(popup: Locator, item: Locator, label: string) {
  const popupHandle = await popup.elementHandle();
  expect(popupHandle, `${label}: popup boundary must exist`).not.toBeNull();
  const inset = await item.evaluate((node, boundary) => {
    const row = node.getBoundingClientRect();
    const outer = boundary.getBoundingClientRect();
    return {
      top: row.top - outer.top,
      right: outer.right - row.right,
      bottom: outer.bottom - row.bottom,
      left: row.left - outer.left,
    };
  }, popupHandle!);
  for (const [edge, distance] of [
    ["top", inset.top],
    ["right", inset.right],
    ["bottom", inset.bottom],
    ["left", inset.left],
  ] as const) {
    expect(distance, `${label}: painted row needs at least 4px ${edge} inset from its popup`).toBeGreaterThanOrEqual(3.5);
  }
}

for (const scenario of scenarios) {
  test(`${scenario.id}: inactive CommandItems have no painted surface`, async ({ page }) => {
    await page.setViewportSize({ width: scenario.width, height: scenario.height });
    await page.goto(`${scenario.prefix}dashboard/`);
    await setTheme(page, scenario);
    await page.getByRole("button", { name: scenario.searchLabel }).click();

    const dialog = page.getByRole("dialog");
    const palette = dialog.locator('[data-slot="command"]');
    const items = palette.locator('[data-slot="command-item"]');
    await expect(dialog).toBeVisible();
    await expect(items).toHaveCount(5);
    await expectUnselectedItemsTransparent(items);
    const activeItem = palette.locator('[data-slot="command-item"][data-selected="true"]');
    await expect(activeItem).toHaveCount(1);
    await expectPaintedRowInset(dialog, activeItem, `${scenario.id} Command palette`);
    const metrics = await itemMetrics(items);
    expect(metrics.filter((item) => item.hovered), "initial CommandItems must not inherit hover state").toHaveLength(0);
    for (let index = 0; index < metrics.length - 1; index += 1) {
      expect(metrics[index + 1].top, `CommandItem ${index} must not overlap the next row`)
        .toBeGreaterThanOrEqual(metrics[index].bottom - 1);
    }

    await expect(palette.locator('[data-slot="command-list"]')).toHaveScreenshot(`${scenario.id}-default.png`, {
      animations: "disabled",
      stylePath: "tests/interactive-surface-snapshot.css",
      scale: "css",
      threshold: 0.2,
      maxDiffPixelRatio: 0.02,
    });

    await page.screenshot({
      path: `test-results/interactive-surfaces/${scenario.id}-command-initial.png`,
      animations: "disabled",
    });
  });

  test(`${scenario.id}: pointer hover and keyboard highlight use different treatments`, async ({ page }) => {
    await page.setViewportSize({ width: scenario.width, height: scenario.height });
    await page.goto(`${scenario.prefix}dashboard/`);
    await setTheme(page, scenario);
    await page.getByRole("button", { name: scenario.searchLabel }).click();

    const dialog = page.getByRole("dialog");
    const palette = dialog.locator('[data-slot="command"]');
    const items = palette.locator('[data-slot="command-item"]');
    const input = palette.locator('[data-slot="command-input"]');
    await expect(items).toHaveCount(5);

    await items.nth(1).hover();
    await expect(items.nth(1)).toHaveAttribute("data-selected", "true");
    const pointerState = await itemMetrics(items.nth(1)).then((metrics) => metrics[0]);
    expect(pointerState.hovered).toBe(true);
    const pointerTokens = await items.nth(1).evaluate(() => {
      const probe = document.createElement("span");
      probe.style.position = "fixed";
      probe.style.visibility = "hidden";
      document.body.append(probe);
      probe.style.setProperty("background-color", "var(--accent)");
      const accent = getComputedStyle(probe).backgroundColor;
      probe.style.removeProperty("background-color");
      probe.style.setProperty("color", "var(--accent-foreground)");
      const accentForeground = getComputedStyle(probe).color;
      probe.remove();
      return {
        accent,
        accentForeground,
      };
    });
    expect(pointerState.backgroundColor).toBe(pointerTokens.accent);
    expect(pointerState.foregroundColor).toBe(pointerTokens.accentForeground);
    await expectUnselectedItemsTransparent(items);
    await expect(palette.locator('[data-slot="command-list"]')).toHaveScreenshot(`${scenario.id}-pointer.png`, {
      animations: "disabled",
      stylePath: "tests/interactive-surface-snapshot.css",
      scale: "css",
      threshold: 0.2,
      maxDiffPixelRatio: 0.02,
    });

    await input.hover();
    await input.focus();
    await input.press("ArrowDown");
    const keyboardActive = palette.locator('[data-slot="command-item"][data-selected="true"]');
    await expect(keyboardActive).toHaveCount(1);
    const keyboardState = await itemMetrics(keyboardActive).then((metrics) => metrics[0]);
    expect(keyboardState.hovered).toBe(false);
    const keyboardToken = await keyboardActive.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.position = "fixed";
      probe.style.visibility = "hidden";
      document.body.append(probe);
      probe.style.setProperty("background-color", "var(--muted)");
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(keyboardState.backgroundColor).toBe(keyboardToken);
    expect(keyboardState.backgroundColor).not.toBe(pointerState.backgroundColor);
    await expectUnselectedItemsTransparent(items);

    await expect(palette.locator('[data-slot="command-list"]')).toHaveScreenshot(`${scenario.id}-keyboard.png`, {
      animations: "disabled",
      stylePath: "tests/interactive-surface-snapshot.css",
      scale: "css",
      threshold: 0.2,
      maxDiffPixelRatio: 0.02,
    });

    await page.screenshot({
      path: `test-results/interactive-surfaces/${scenario.id}-command-keyboard.png`,
      animations: "disabled",
    });
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/(projects|tasks)\/$/);
  });
}

test("shared CommandItem spacing and selected-value semantics hold in the task assignee Combobox", async ({ page }) => {
  const scenario = scenarios[1];
  await page.setViewportSize({ width: scenario.width, height: scenario.height });
  await page.goto("tasks/");
  await setTheme(page, scenario);
  await page.getByRole("button", { name: scenario.newTaskLabel }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: scenario.assigneeLabel }).click();

  const popover = page.locator('[data-slot="popover-content"]');
  const items = popover.locator('[data-slot="command-item"]');
  await expect(items).toHaveCount(5);
  await expectUnselectedItemsTransparent(items);
  const activeItem = popover.locator('[data-slot="command-item"][data-selected="true"]');
  await expect(activeItem).toHaveCount(1);
  await expectPaintedRowInset(popover, activeItem, "Task assignee Combobox");
  await expect(popover).toHaveScreenshot("task-assignee-combobox-en-dark-mobile.png", {
    animations: "disabled",
    maxDiffPixelRatio: 0.02,
  });

  const selectedAssignee = items.filter({ hasText: "Olivia Chen" });
  await expect(selectedAssignee.locator("svg").first()).toHaveCSS("opacity", "1");
  await selectedAssignee.getByText("Olivia Chen").click();
  await expect(popover).toBeHidden();
  await expect(dialog.getByRole("combobox", { name: scenario.assigneeLabel })).toContainText("Olivia Chen");
});
