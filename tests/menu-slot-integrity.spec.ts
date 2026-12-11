import { expect, test, type Locator, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const projectScenarios = [
  { locale: "en" as const, theme: "Light" as const },
  { locale: "en" as const, theme: "Dark" as const },
  { locale: "vi" as const, theme: "Light" as const },
  { locale: "vi" as const, theme: "Dark" as const },
];

async function setTheme(page: Page, locale: Locale, theme: Theme) {
  await page.getByRole("button", { name: locale === "vi" ? "Chọn giao diện màu" : "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: theme === "Dark" ? locale === "vi" ? "Tối" : "Dark" : locale === "vi" ? "Sáng" : "Light" }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
}

async function labelPositions(items: Locator) {
  return items.evaluateAll((nodes) => nodes.map((item) => {
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode && !textNode.textContent?.trim()) textNode = walker.nextNode();
    if (!textNode) throw new Error("Menu item has no visible text node");
    const range = document.createRange();
    range.selectNodeContents(textNode);
    const label = range.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const iconNode = item.querySelector("svg");
    const icon = iconNode?.getBoundingClientRect();
    return {
      text: item.textContent?.trim(),
      labelLeft: label.left,
      rowHeight: itemRect.height,
      iconCount: item.querySelectorAll("svg").length,
      iconCenterDelta: icon ? Math.abs(icon.top + icon.height / 2 - (itemRect.top + itemRect.height / 2)) : null,
      iconClass: iconNode?.getAttribute("class") ?? null,
      iconLeft: icon?.left ?? null,
      iconLeftInset: icon ? icon.left - itemRect.left : null,
      variant: item.getAttribute("data-variant"),
    };
  }));
}

function expectActionMenuAnatomy(
  metrics: Awaited<ReturnType<typeof labelPositions>>,
  iconNames: string[],
  context: string,
) {
  expect(metrics.map(({ iconCount }) => iconCount), `${context}: every action has one intentional icon`).toEqual(iconNames.map(() => 1));
  iconNames.forEach((iconName, index) => {
    expect(metrics[index].iconClass, `${context}: item ${index + 1} uses the expected Lucide icon`).toContain(`lucide-${iconName}`);
  });

  const iconLefts = metrics.map(({ iconLeft }) => iconLeft ?? Number.NaN);
  expect(Math.max(...iconLefts) - Math.min(...iconLefts), `${context}: leading icons share one axis`).toBeLessThanOrEqual(1);
  expect(metrics.every(({ iconCenterDelta }) => iconCenterDelta !== null && iconCenterDelta <= 1), `${context}: icons are vertically centered`).toBe(true);
  expect(metrics.every(({ iconLeftInset }) => iconLeftInset !== null && Math.abs(iconLeftInset - 6) <= 1), `${context}: icons use the shared item inset without a redundant empty slot`).toBe(true);

  const labelLefts = metrics.map(({ labelLeft }) => labelLeft);
  expect(Math.max(...labelLefts) - Math.min(...labelLefts), `${context}: labels align after the shared icon slot`).toBeLessThanOrEqual(1);
}

async function destructiveColors(item: Locator) {
  return item.evaluate((node) => {
    const probe = document.createElement("span");
    probe.className = "text-destructive";
    document.body.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    const icon = node.querySelector("svg");
    return {
      expected,
      label: getComputedStyle(node).color,
      icon: icon ? getComputedStyle(icon).color : null,
      stroke: icon ? getComputedStyle(icon).stroke : null,
      variant: node.getAttribute("data-variant"),
    };
  });
}

async function expectDestructiveColor(item: Locator, state: string) {
  const colors = await destructiveColors(item);
  expect(colors.label, `${state}: destructive label should use the semantic token`).toBe(colors.expected);
  expect(colors.icon, `${state}: destructive icon should match its label`).toBe(colors.expected);
  expect(colors.stroke, `${state}: SVG stroke should resolve through currentColor`).toBe(colors.expected);
}

async function openProjectActions(page: Page, locale: Locale, theme: Theme) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(locale === "vi" ? "vi/projects/" : "projects/");
  await setTheme(page, locale, theme);
  const trigger = page.locator(locale === "vi"
    ? 'button[aria-label^="Thao tác với "]'
    : 'button[aria-label^="Actions for "]').first();
  await trigger.click();
  const menu = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
  await expect(menu).toBeVisible();
  return { trigger, menu, items: menu.locator('[data-slot="dropdown-menu-item"]') };
}

test("project action labels share an icon-slot axis in every locale and theme", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const scenario of projectScenarios) {
    const { items } = await openProjectActions(page, scenario.locale, scenario.theme);
    await expect(items).toHaveCount(3);
    const metrics = await labelPositions(items);
    const labelXs = metrics.map(({ labelLeft }) => labelLeft);
    const spread = Math.max(...labelXs) - Math.min(...labelXs);
    console.log(`${scenario.locale}/${scenario.theme} project action label x: ${labelXs.join(",")}`);
    expect(spread, `${scenario.locale}/${scenario.theme} project action labels must share one leading axis`).toBeLessThanOrEqual(1);
    expect(metrics.map(({ iconCount }) => iconCount), "each project action has its corresponding Lucide icon").toEqual([1, 1, 1]);
    expect(metrics.every(({ rowHeight }) => rowHeight <= 32), `${scenario.locale}/${scenario.theme} action labels must remain single-line`).toBe(true);
    expect(metrics.every(({ iconCenterDelta }) => iconCenterDelta !== null && iconCenterDelta <= 1)).toBe(true);
    expect(metrics[1].iconClass).toContain("lucide-link-2");
    expect(new Set(metrics.map(({ iconLeft }) => iconLeft)).size).toBe(1);

  }
});

test("project destructive icon and label retain semantic color across pointer and keyboard states", async ({ page }) => {
  for (const scenario of projectScenarios) {
    const { trigger, items } = await openProjectActions(page, scenario.locale, scenario.theme);
    await expect(items).toHaveCount(3);
    const deleteItem = items.nth(2);
    await expectDestructiveColor(deleteItem, `${scenario.locale}/${scenario.theme} default`);

    await deleteItem.hover();
    await expect(deleteItem).toHaveAttribute("data-highlighted", "");
    await expectDestructiveColor(deleteItem, `${scenario.locale}/${scenario.theme} pointer highlight`);
    await page.screenshot({ path: `test-results/project-actions-${scenario.locale}-${scenario.theme.toLowerCase()}-hover.png` });

    await page.keyboard.press("Escape");
    await expect(page.locator('[data-slot="dropdown-menu-content"][data-state="open"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
    await page.mouse.move(4, 890);
    await trigger.focus();
    await trigger.press("ArrowDown");
    const menu = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
    await expect(menu).toBeVisible();
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(deleteItem).toBeFocused();
    await expect(deleteItem).toHaveAttribute("data-highlighted", "");
    await expectDestructiveColor(deleteItem, `${scenario.locale}/${scenario.theme} keyboard highlight`);
    await expect(deleteItem).toHaveAttribute("data-variant", "destructive");
    await page.keyboard.press("Escape");
  }
});

test("task row and detail menus align icon slots and use semantic delete styling", async ({ page }) => {
  for (const scenario of projectScenarios) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(scenario.locale === "vi" ? "vi/tasks/" : "tasks/");
    await setTheme(page, scenario.locale, scenario.theme);
    await page.getByRole("tab", { name: scenario.locale === "vi" ? "Danh sách" : "List" }).click();

    const taskRowTrigger = page.locator(scenario.locale === "vi"
      ? 'button[aria-label^="Thao tác với "]'
      : 'button[aria-label^="Actions for "]').first();
    await taskRowTrigger.click();
    let menu = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
    let items = menu.locator('[data-slot="dropdown-menu-item"]');
    await expect(items).toHaveCount(3);
    let metrics = await labelPositions(items);
    expectActionMenuAnatomy(metrics, ["eye", "pencil", "trash-2"], `${scenario.locale}/${scenario.theme} task row`);
    expect(metrics.every(({ rowHeight }) => rowHeight <= 32), `${scenario.locale}/${scenario.theme} task row labels should remain single-line`).toBe(true);
    await expectDestructiveColor(items.nth(2), `${scenario.locale}/${scenario.theme} task row default`);
    await items.nth(2).hover();
    await expectDestructiveColor(items.nth(2), `${scenario.locale}/${scenario.theme} task row hover`);
    await expect(items.nth(2)).toHaveAttribute("data-variant", "destructive");
    await page.screenshot({ path: `test-results/task-row-actions-${scenario.locale}-${scenario.theme.toLowerCase()}.png` });
    await page.keyboard.press("Escape");

    const taskTitle = page.getByRole("button", { name: scenario.locale === "vi" ? /^Mở công việc / : /^Open task / }).first();
    await taskTitle.click();
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await page.getByRole("button", { name: scenario.locale === "vi" ? "Thao tác công việc" : "Task actions" }).click();
    menu = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
    items = menu.locator('[data-slot="dropdown-menu-item"]');
    await expect(items).toHaveCount(3);
    metrics = await labelPositions(items);
    expectActionMenuAnatomy(metrics, ["pencil", "copy", "trash-2"], `${scenario.locale}/${scenario.theme} task details`);
    expect(metrics.every(({ rowHeight }) => rowHeight <= 32), `${scenario.locale}/${scenario.theme} task detail labels should remain single-line`).toBe(true);
    await expectDestructiveColor(items.nth(2), `${scenario.locale}/${scenario.theme} task details default`);
    await items.nth(2).hover();
    await expectDestructiveColor(items.nth(2), `${scenario.locale}/${scenario.theme} task details hover`);
    await expect(items.nth(2)).toHaveAttribute("data-variant", "destructive");
    await page.screenshot({ path: `test-results/task-detail-actions-${scenario.locale}-${scenario.theme.toLowerCase()}.png` });
  }
});

test("task details destructive button keeps icon and label on the semantic token", async ({ page }) => {
  for (const scenario of projectScenarios) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(scenario.locale === "vi" ? "vi/tasks/" : "tasks/");
    await setTheme(page, scenario.locale, scenario.theme);
    await page.getByRole("tab", { name: scenario.locale === "vi" ? "Danh sách" : "List" }).click();
    await page.getByRole("button", { name: scenario.locale === "vi" ? /^Mở công việc / : /^Open task / }).first().click();

    const deleteButton = page.getByRole("button", { name: scenario.locale === "vi" ? "Xóa công việc" : "Delete task", exact: true });
    await expect(deleteButton).toBeVisible();
    await expectDestructiveColor(deleteButton, `${scenario.locale}/${scenario.theme} default`);
    await deleteButton.hover();
    await expectDestructiveColor(deleteButton, `${scenario.locale}/${scenario.theme} hover`);
    await deleteButton.focus();
    await expectDestructiveColor(deleteButton, `${scenario.locale}/${scenario.theme} focus`);
    await page.screenshot({ path: `test-results/task-details-destructive-${scenario.locale}-${scenario.theme.toLowerCase()}.png` });
  }
});
