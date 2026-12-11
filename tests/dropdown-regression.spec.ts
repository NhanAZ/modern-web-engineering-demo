import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

const screenshotRoot = process.env.DROPDOWN_SCREENSHOT_DIR ?? "test-results/dropdown-system";
mkdirSync(screenshotRoot, { recursive: true });

type VisualContext = {
  name: string;
  prefix: string;
  locale: "en" | "vi";
  theme: "Light" | "Dark";
  width: number;
  height: number;
};

const contexts: VisualContext[] = [
  { name: "en-light-desktop", prefix: "", locale: "en", theme: "Light", width: 1440, height: 900 },
  { name: "en-dark-mobile", prefix: "", locale: "en", theme: "Dark", width: 390, height: 844 },
  { name: "vi-light-mobile", prefix: "vi/", locale: "vi", theme: "Light", width: 390, height: 844 },
  { name: "vi-dark-desktop", prefix: "vi/", locale: "vi", theme: "Dark", width: 1440, height: 900 },
  { name: "en-gb-light-tablet", prefix: "en-gb/", locale: "en", theme: "Light", width: 768, height: 1024 },
];

const browserIssues = new WeakMap<Page, string[]>();
const browserOrigin = process.env.PLAYWRIGHT_BASE_URL
  ? new URL(process.env.PLAYWRIGHT_BASE_URL).origin
  : "http://127.0.0.1:4173";

test.beforeEach(({ page }) => {
  const issues: string[] = [];
  browserIssues.set(page, issues);
  page.on("pageerror", (error) => issues.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") issues.push(`console error: ${message.text()}`);
  });
  page.on("response", (response) => {
    if (new URL(response.url()).origin === browserOrigin && response.status() >= 400) {
      issues.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
});

test.afterEach(({ page }) => {
  expect(browserIssues.get(page)).toEqual([]);
});

async function chooseTheme(page: Page, locale: VisualContext["locale"], theme: VisualContext["theme"]) {
  const triggerName = locale === "vi" ? "Chọn giao diện màu" : "Choose color theme";
  const optionName = locale === "vi" ? (theme === "Light" ? "Sáng" : "Tối") : theme;
  await page.getByRole("button", { name: triggerName }).click();
  await page.getByRole("menuitemradio", { name: optionName }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function expectOneInteractiveItemState(items: Locator, label: string) {
  const states = await items.evaluateAll((nodes) => nodes.map((node) => {
    const element = node as HTMLElement;
    const style = getComputedStyle(element);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return {
      text: element.textContent?.trim(),
      active: element.matches(":focus, [data-highlighted]"),
      background: style.backgroundColor,
      alpha: context.getImageData(0, 0, 1, 1).data[3],
    };
  }));
  const activeItems = states.filter((item) => item.active);
  expect(activeItems, `${label}: exactly one item should receive keyboard focus/highlight`).toHaveLength(1);
  const accent = await items.first().evaluate(() => {
    const probe = document.createElement("span");
    probe.style.position = "fixed";
    probe.style.visibility = "hidden";
    probe.style.backgroundColor = "var(--accent)";
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  expect(activeItems[0].background, `${label}: highlighted item must use the semantic accent surface`).toBe(accent);
  for (const item of states.filter((state) => !state.active)) {
    expect(item.alpha, `${label}: inactive ${item.text} must not paint a merged surface`).toBe(0);
  }
}

async function expectNoPaintedInteractiveItems(items: Locator, label: string) {
  const backgrounds = await items.evaluateAll((nodes) => nodes.map((node) => {
    const style = getComputedStyle(node);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return { text: node.textContent?.trim(), alpha: context.getImageData(0, 0, 1, 1).data[3] };
  }));
  for (const item of backgrounds) {
    expect(item.alpha, `${label}: idle ${item.text} must remain unpainted`).toBe(0);
  }
}

async function expectPopupItemInset(popup: Locator, item: Locator, label: string) {
  const popupHandle = await popup.elementHandle();
  expect(popupHandle, `${label}: popup boundary must exist`).not.toBeNull();
  const geometry = await item.evaluate((node, boundary) => {
    const row = node.getBoundingClientRect();
    const surface = boundary.getBoundingClientRect();
    const itemStyle = getComputedStyle(node);
    return {
      top: row.top - surface.top,
      right: surface.right - row.right,
      bottom: surface.bottom - row.bottom,
      left: row.left - surface.left,
      radius: itemStyle.borderTopLeftRadius,
      background: itemStyle.backgroundColor,
    };
  }, popupHandle!);

  for (const [edge, inset] of [
    ["top", geometry.top],
    ["right", geometry.right],
    ["bottom", geometry.bottom],
    ["left", geometry.left],
  ] as const) {
    expect(inset, `${label}: painted item must keep at least 4px ${edge} clearance from its popup`).toBeGreaterThanOrEqual(3.5);
  }
  expect(geometry.radius, `${label}: popup list items must retain the shared item radius`).toBe("8px");
  expect(geometry.background, `${label}: the active item must retain a painted state surface`).not.toBe("rgba(0, 0, 0, 0)");
}

async function expectPopupOutsideTrigger(
  page: Page,
  trigger: Locator,
  popup: Locator,
  label: string,
  viewport: { width: number; height: number },
  screenshotPath?: string,
) {
  await popup.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
  });
  const [triggerBox, popupBox, side] = await Promise.all([
    trigger.boundingBox(),
    popup.boundingBox(),
    popup.getAttribute("data-side"),
  ]);
  const align = await popup.getAttribute("data-align");
  expect(triggerBox, `${label}: trigger must be visible`).not.toBeNull();
  expect(popupBox, `${label}: popup must be visible`).not.toBeNull();
  expect(side, `${label}: popup must expose its collision-resolved side`).toMatch(/^(top|right|bottom|left)$/);
  expect(align, `${label}: popup must expose its primitive alignment`).toMatch(/^(start|center|end)$/);

  const alignsHorizontally = side === "top" || side === "bottom";
  const triggerStart = alignsHorizontally ? triggerBox!.x : triggerBox!.y;
  const triggerEnd = triggerStart + (alignsHorizontally ? triggerBox!.width : triggerBox!.height);
  const popupStart = alignsHorizontally ? popupBox!.x : popupBox!.y;
  const popupExtent = alignsHorizontally ? popupBox!.width : popupBox!.height;
  const viewportExtent = alignsHorizontally ? viewport.width : viewport.height;
  const expectedStart = align === "start"
    ? triggerStart
    : align === "end"
      ? triggerEnd - popupExtent
      : triggerStart + (triggerEnd - triggerStart - popupExtent) / 2;
  const canHonorRequestedAlignment = expectedStart >= 12 && expectedStart + popupExtent <= viewportExtent - 12;
  if (canHonorRequestedAlignment) {
    const triggerEdge = align === "start" ? triggerStart : triggerEnd;
    const popupEdge = align === "start" ? popupStart : popupStart + popupExtent;
    const alignmentDelta = align === "center"
      ? Math.abs((popupStart + popupExtent / 2) - (triggerStart + (triggerEnd - triggerStart) / 2))
      : Math.abs(popupEdge - triggerEdge);
    expect(alignmentDelta, `${label}: ${align}-aligned popup should honor the trigger edge when collision handling is inactive`).toBeLessThanOrEqual(1);
  }

  const gap = side === "top"
    ? triggerBox!.y - (popupBox!.y + popupBox!.height)
    : side === "left"
      ? triggerBox!.x - (popupBox!.x + popupBox!.width)
      : side === "right"
        ? popupBox!.x - (triggerBox!.x + triggerBox!.width)
        : popupBox!.y - (triggerBox!.y + triggerBox!.height);

  expect(gap, `${label}: popup must stay outside the trigger with a consistent 4px gap`).toBeGreaterThanOrEqual(3);
  expect(gap, `${label}: popup gap must match the shared overlay spacing`).toBeLessThanOrEqual(5);
  const spatial = await popup.evaluate((node) => {
    const visualViewport = window.visualViewport;
    const bounds = node.getBoundingClientRect();
    const probe = document.createElement("span");
    probe.style.backgroundColor = "var(--popover)";
    document.body.append(probe);
    const expectedBackground = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const style = getComputedStyle(node);
    const positioner = node.parentElement ? getComputedStyle(node.parentElement) : null;
    return {
      background: style.backgroundColor,
      expectedBackground,
      position: positioner?.position ?? "missing",
      bounds: { x: bounds.x, y: bounds.y, right: bounds.right, bottom: bounds.bottom },
      viewport: {
        left: visualViewport?.offsetLeft ?? 0,
        top: visualViewport?.offsetTop ?? 0,
        right: (visualViewport?.offsetLeft ?? 0) + (visualViewport?.width ?? window.innerWidth),
        bottom: (visualViewport?.offsetTop ?? 0) + (visualViewport?.height ?? window.innerHeight),
      },
      shadow: style.boxShadow,
      outline: style.outline,
      border: style.border,
      overflow: style.overflow,
      transform: style.transform,
      animations: node.getAnimations().map((animation) => ({
        name: animation.constructor.name,
        currentTime: animation.currentTime,
        progress: animation.effect?.getComputedTiming().progress,
      })),
    };
  });
  expect(spatial.background, `${label}: popup must use the semantic popover surface`).toBe(spatial.expectedBackground);
  expect(["absolute", "fixed"], `${label}: popup must use positioned overlay geometry`).toContain(spatial.position);
  if ([spatial.bounds.x - spatial.viewport.left, spatial.bounds.y - spatial.viewport.top, spatial.viewport.right - spatial.bounds.right, spatial.viewport.bottom - spatial.bounds.bottom].some((value) => value < 11.99)) {
    console.log(`[overlay-clearance-debug] ${label}: ${JSON.stringify(spatial)}`);
  }
  expect(spatial.bounds.x - spatial.viewport.left, `${label}: popup must keep at least 12px left viewport clearance`).toBeGreaterThanOrEqual(11.99);
  expect(spatial.bounds.y - spatial.viewport.top, `${label}: popup must keep at least 12px top viewport clearance`).toBeGreaterThanOrEqual(11.99);
  expect(spatial.viewport.right - spatial.bounds.right, `${label}: popup must keep at least 12px right viewport clearance`).toBeGreaterThanOrEqual(11.99);
  expect(spatial.viewport.bottom - spatial.bounds.bottom, `${label}: popup must keep at least 12px bottom viewport clearance`).toBeGreaterThanOrEqual(11.99);

  if (screenshotPath) {
    await page.screenshot({ path: screenshotPath, animations: "disabled" });
  }
  test.info().annotations.push({
    type: "overlay-spatial-integrity",
    description: `${label}: side=${side}, anchorGap=${gap.toFixed(2)}px, viewportClearance=${[
      spatial.bounds.x - spatial.viewport.left,
      spatial.bounds.y - spatial.viewport.top,
      spatial.viewport.right - spatial.bounds.right,
      spatial.viewport.bottom - spatial.bounds.bottom,
    ].map((value) => value.toFixed(2)).join("/")}px; shadow=${spatial.shadow}; outline=${spatial.outline}; border=${spatial.border}; overflow=${spatial.overflow}`,
  });
  return gap;
}

async function openAndCheckSelect(
  page: Page,
  trigger: Locator,
  label: string,
  context: VisualContext,
  screenshotPath?: string,
) {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const popup = page.getByRole("listbox");
  await expect(popup, `${label}: Select popup must open`).toBeVisible();
  const items = popup.locator('[data-slot="select-item"]');
  await expect(items, `${label}: Select items must render`).not.toHaveCount(0);
  await expectOneInteractiveItemState(items, `${label} initial Select state`);
  const checkedItems = popup.locator('[data-slot="select-item"][data-state="checked"]');
  await expect(checkedItems, `${label}: persistent Select value remains independent from keyboard highlight`).toHaveCount(1);
  const activeItem = popup.locator('[data-slot="select-item"]:focus, [data-slot="select-item"][data-highlighted]');
  await expect(activeItem, `${label}: Select must expose one active row for its inset assertion`).toHaveCount(1);
  await expectPopupItemInset(popup, activeItem, `${label} active Select row`);
  await expect(popup).toHaveCSS("padding-top", "4px");
  await popup.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
  });
  if (screenshotPath) await page.screenshot({ path: screenshotPath, animations: "disabled" });
  const checkedText = await checkedItems.innerText();
  const alignmentMode = await popup.getAttribute("data-align-trigger");
  expect(alignmentMode, `${label}: shared Select must use trigger-edge positioning`).toBe("false");
  expect(await popup.getAttribute("data-align"), `${label}: shared Selects use the product's consistent trailing-edge anchor`).toBe("end");
  expect(await popup.locator('[data-position="popper"]').count(), `${label}: shared Select uses Radix popper positioning`).toBeGreaterThan(0);
  const gap = await expectPopupOutsideTrigger(page, trigger, popup, label, context, screenshotPath);
  await page.keyboard.press("ArrowDown");
  await expectOneInteractiveItemState(items, `${label} keyboard Select state`);
  await expect(checkedItems, `${label}: moving the highlight must not change the chosen value`).toHaveText(checkedText);
  await page.keyboard.press("Escape");
  await expect(popup, `${label}: Escape must close the Select popup`).toBeHidden();
  return gap;
}

async function checkSelectInstances(
  page: Page,
  routeLabel: string,
  expectedCount: number,
  context: VisualContext,
  screenshotPath?: string,
  scope: Locator = page.locator("body"),
) {
  const triggers = scope.locator('[data-slot="select-trigger"]');
  await expect(triggers, `${routeLabel} must render every expected Select instance`).toHaveCount(expectedCount);
  const gaps: number[] = [];
  for (let index = 0; index < expectedCount; index += 1) {
    const capture = index === 0 ? screenshotPath : undefined;
    gaps.push(await openAndCheckSelect(page, triggers.nth(index), `${routeLabel} Select ${index + 1}`, context, capture));
  }
  return gaps;
}

async function checkTaskRowStatusInstances(
  page: Page,
  routeLabel: string,
  context: VisualContext,
  screenshotPath?: string,
  scope: Locator = page.locator(".task-table-wrap"),
) {
  const triggers = scope.locator(".task-status-trigger:visible");
  const count = await triggers.count();
  expect(count, `${routeLabel} must render task status controls`).toBeGreaterThan(0);
  const gaps: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const capture = index === 0 ? screenshotPath : undefined;
    gaps.push(await openAndCheckSelect(page, triggers.nth(index), `${routeLabel} task status ${index + 1}`, context, capture));
  }
  return gaps;
}

async function checkDropdownMenuTrigger(
  page: Page,
  trigger: Locator,
  label: string,
  context: VisualContext,
  screenshotPath?: string,
) {
  await trigger.scrollIntoViewIfNeeded();
  await expect(trigger, `${label} trigger must be enabled`).toBeEnabled();
  await trigger.click();
  const menu = page.getByRole("menu").last();
  await expect(menu, `${label} menu must open`).toBeVisible();
  const items = menu.locator('[role^="menuitem"]');
  await expectNoPaintedInteractiveItems(items, `${label} default state`);
  await expectPopupOutsideTrigger(page, trigger, menu, label, context, screenshotPath);
  if (await items.count()) {
    await page.keyboard.press("ArrowDown");
    await expectOneInteractiveItemState(items, `${label} keyboard state`);
    const activeItem = menu.locator('[role^="menuitem"]:focus, [role^="menuitem"][data-highlighted]');
    await expect(activeItem, `${label}: one active row is required for inset measurement`).toHaveCount(1);
    await expectPopupItemInset(menu, activeItem, `${label} active row`);
  }
  await page.keyboard.press("Escape");
  await expect(menu, `${label} must close with Escape`).toBeHidden();
}

async function checkDropdownMenuInstances(
  page: Page,
  routeLabel: string,
  context: VisualContext,
  screenshotPath?: string,
  scope: Locator = page.locator("body"),
) {
  const triggers = scope.locator('[data-slot="dropdown-menu-trigger"]:visible');
  const count = await triggers.count();
  expect(count, `${routeLabel} must expose its rendered DropdownMenu triggers`).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    const trigger = triggers.nth(index);
    await checkDropdownMenuTrigger(
      page,
      trigger,
      `${routeLabel} DropdownMenu ${index + 1}`,
      context,
      index === 0 ? screenshotPath : undefined,
    );
  }

  return count;
}

async function checkTaskRowMenuInstances(
  page: Page,
  routeLabel: string,
  context: VisualContext,
  screenshotPath?: string,
  scope: Locator = page.locator(".task-table-wrap"),
) {
  const triggers = scope.locator('button[aria-haspopup="menu"]:visible');
  const count = await triggers.count();
  expect(count, `${routeLabel} must render task row action controls`).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    await checkDropdownMenuTrigger(
      page,
      triggers.nth(index),
      `${routeLabel} task row menu ${index + 1}`,
      context,
      index === 0 ? screenshotPath : undefined,
    );
  }
  return count;
}

async function expectPopoverOutsideTrigger(page: Page, trigger: Locator, label: string, context: VisualContext, screenshotPath?: string) {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const popup = page.locator('[data-slot="popover-content"]').last();
  await expect(popup, `${label}: popover must open`).toBeVisible();
  const gap = await expectPopupOutsideTrigger(page, trigger, popup, label, context, screenshotPath);
  await page.keyboard.press("Escape");
  await expect(popup, `${label}: Escape must close the popover`).toBeHidden();
  return gap;
}

async function verifyVisualContext(page: Page, context: VisualContext) {
  let selectInstances = 0;
  let popoverInstances = 0;
  let dropdownMenuInstances = 0;
  const dropdownMenuCounts: number[] = [];

  await page.setViewportSize({ width: context.width, height: context.height });
  await page.goto(`${context.prefix}projects/`);
  await chooseTheme(page, context.locale, context.theme);

  const screenshotBase = `${screenshotRoot}/${context.name}`;
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}projects/`,
    2,
    context,
    `${screenshotBase}-projects-status.png`,
  )).length;
  const projectMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}projects/`,
    context,
    `${screenshotBase}-projects-menu.png`,
  );
  dropdownMenuCounts.push(projectMenus);
  dropdownMenuInstances += projectMenus;

  const nextPageName = context.locale === "vi" ? "Trang sau" : "Next page";
  await page.getByRole("button", { name: nextPageName }).click();
  const projectPageTwoMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}projects/ page 2`,
    context,
    `${screenshotBase}-projects-page-two-menu.png`,
  );
  dropdownMenuCounts.push(projectPageTwoMenus);
  dropdownMenuInstances += projectPageTwoMenus;

  await page.goto(`${context.prefix}tasks/`);
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}tasks/ list toolbar`,
    3,
    context,
    `${screenshotBase}-tasks-all-statuses.png`,
    page.locator(".tasks-toolbar"),
  )).length;
  selectInstances += (await checkTaskRowStatusInstances(
    page,
    `${context.prefix}tasks/ list`,
    context,
    `${screenshotBase}-task-row-status.png`,
  )).length;
  const taskListMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}tasks/ list`,
    context,
    `${screenshotBase}-tasks-list-menu.png`,
  );
  dropdownMenuCounts.push(taskListMenus);
  dropdownMenuInstances += taskListMenus;
  const taskRowMenus = await checkTaskRowMenuInstances(
    page,
    `${context.prefix}tasks/ list`,
    context,
    `${screenshotBase}-tasks-row-menu.png`,
  );
  dropdownMenuCounts.push(taskRowMenus);
  dropdownMenuInstances += taskRowMenus;
  await page.getByRole("button", { name: nextPageName }).click();
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}tasks/ list page 2 toolbar`,
    3,
    context,
    `${screenshotBase}-tasks-page-two-status.png`,
    page.locator(".tasks-toolbar"),
  )).length;
  selectInstances += (await checkTaskRowStatusInstances(
    page,
    `${context.prefix}tasks/ list page 2`,
    context,
    `${screenshotBase}-tasks-page-two-row-status.png`,
  )).length;
  const taskListPageTwoMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}tasks/ list page 2`,
    context,
    `${screenshotBase}-tasks-page-two-menu.png`,
  );
  dropdownMenuCounts.push(taskListPageTwoMenus);
  dropdownMenuInstances += taskListPageTwoMenus;
  const taskPageTwoRowMenus = await checkTaskRowMenuInstances(
    page,
    `${context.prefix}tasks/ list page 2`,
    context,
    `${screenshotBase}-tasks-page-two-row-menu.png`,
  );
  dropdownMenuCounts.push(taskPageTwoRowMenus);
  dropdownMenuInstances += taskPageTwoRowMenus;

  const boardTab = page.getByRole("tab").nth(1);
  await boardTab.click();
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}tasks/ board`,
    13,
    context,
    `${screenshotBase}-tasks-board-status.png`,
  )).length;
  const taskBoardMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}tasks/ board`,
    context,
    `${screenshotBase}-tasks-board-menu.png`,
  );
  dropdownMenuCounts.push(taskBoardMenus);
  dropdownMenuInstances += taskBoardMenus;
  await page.locator(".kanban-card-open").first().click();
  const taskDetails = page.locator('[data-slot="sheet-content"]');
  await expect(taskDetails).toBeVisible();
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}tasks/ task details`,
    1,
    context,
    `${screenshotBase}-task-details-status.png`,
    taskDetails,
  )).length;
  await page.keyboard.press("Escape");
  await expect(taskDetails).toBeHidden();

  const newTaskLabel = context.locale === "vi" ? "Công việc mới" : "New task";
  await page.getByRole("button", { name: newTaskLabel }).click();
  const taskEditor = page.locator(".task-editor-dialog");
  await expect(taskEditor).toBeVisible();
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}tasks/ task editor`,
    3,
    context,
    `${screenshotBase}-task-editor-select.png`,
    taskEditor,
  )).length;

  const dueDateLabel = context.locale === "vi" ? "Hạn hoàn thành" : "Due date";
  const dateButton = taskEditor.locator('button[aria-label^="Due date:"], button[aria-label^="Hạn hoàn thành:"]');
  await expect(dateButton, `${dueDateLabel} picker trigger must render`).toHaveCount(1);
  await expectPopoverOutsideTrigger(
    page,
    dateButton,
    `${context.prefix}tasks/ ${dueDateLabel} calendar`,
    context,
    `${screenshotBase}-due-date-calendar.png`,
  );
  popoverInstances += 1;

  const assigneeName = context.locale === "vi" ? "Người phụ trách" : "Assignee";
  const assigneeTrigger = taskEditor.getByRole("combobox", { name: assigneeName });
  await expect(assigneeTrigger, `${assigneeName} combobox trigger must render`).toHaveCount(1);
  await expectPopoverOutsideTrigger(
    page,
    assigneeTrigger,
    `${context.prefix}tasks/ ${assigneeName} combobox`,
    context,
    `${screenshotBase}-assignee-combobox.png`,
  );
  popoverInstances += 1;
  await page.keyboard.press("Escape");

  await page.goto(`${context.prefix}settings/`);
  selectInstances += (await checkSelectInstances(
    page,
    `${context.prefix}settings/`,
    1,
    context,
    `${screenshotBase}-settings-timezone.png`,
  )).length;
  const settingsMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}settings/`,
    context,
    `${screenshotBase}-settings-menu.png`,
  );
  dropdownMenuCounts.push(settingsMenus);
  dropdownMenuInstances += settingsMenus;

  const preferencesTab = context.locale === "vi" ? "Tùy chọn" : "Preferences";
  await page.getByRole("tab", { name: preferencesTab }).click();
  const settingsPreferenceMenus = await checkDropdownMenuInstances(
    page,
    `${context.prefix}settings/ preferences`,
    context,
  );
  dropdownMenuCounts.push(settingsPreferenceMenus);
  dropdownMenuInstances += settingsPreferenceMenus;

  const additionalRoutes = [
    { path: "", name: "landing" },
    { path: "dashboard/", name: "dashboard" },
    { path: "sign-in/", name: "sign-in" },
    { path: "sign-up/", name: "sign-up" },
    { path: "forgot-password/", name: "forgot-password" },
  ];
  for (const route of additionalRoutes) {
    await page.goto(`${context.prefix}${route.path}`);
    const routeMenus = await checkDropdownMenuInstances(
      page,
      `${context.prefix}${route.name}`,
      context,
    );
    dropdownMenuCounts.push(routeMenus);
    dropdownMenuInstances += routeMenus;
  }

  if (context.width <= 390) {
    await page.goto(`${context.prefix}dashboard/`);
    await page.locator(".mobile-nav-trigger").click();
    const mobileSheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
    await expect(mobileSheet).toBeVisible();
    const mobileSheetMenus = await checkDropdownMenuInstances(
      page,
      `${context.prefix}dashboard/ mobile navigation sheet`,
      context,
      undefined,
      mobileSheet,
    );
    dropdownMenuCounts.push(mobileSheetMenus);
    dropdownMenuInstances += mobileSheetMenus;
  }

  expect(selectInstances, "all runtime Select instances across list, board, dialog, detail, projects, and settings must be measured")
    .toBe(36);
  expect(popoverInstances, "each context must cover the due-date DatePicker and assignee Combobox overlays")
    .toBe(2);
  expect(dropdownMenuInstances, "all rendered DropdownMenu triggers across projects, task list/board, and settings must be exercised")
    .toBeGreaterThan(0);
  test.info().annotations.push({
    type: "overlay-coverage",
    description: `${selectInstances} Select, ${dropdownMenuInstances} DropdownMenu (${dropdownMenuCounts.join("/")}), and ${popoverInstances} Popover/Combobox instances checked.`,
  });
  console.log(`[overlay-coverage:${context.name}] Select=${selectInstances}; DropdownMenu=${dropdownMenuInstances} (${dropdownMenuCounts.join("/")}); Popover/Combobox=${popoverInstances}`);
}

for (const context of contexts) {
  test(`${context.name}: every Select and task-editor popup stays outside its trigger`, async ({ page }) => {
    test.setTimeout(150_000);
    await verifyVisualContext(page, context);
  });
}
