import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

mkdirSync("screenshots/components", { recursive: true });
mkdirSync("test-results/spatial", { recursive: true });

const viewports = [
  { id: "mobile", width: 390, height: 844, inset: 16 },
  { id: "tablet", width: 768, height: 1024, inset: 20 },
  { id: "desktop", width: 1440, height: 900, inset: 20 },
] as const;
const locales = [
  { id: "en", prefix: "", themeButton: "Choose color theme", light: "Light", dark: "Dark" },
  { id: "vi", prefix: "vi/", themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối" },
] as const;

async function openMobileProjects(page: Page, locale: typeof locales[number], theme: "light" | "dark") {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${locale.prefix}projects/`);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: locale.themeButton }).click();
  await page.getByRole("menuitemradio", { name: theme === "light" ? locale.light : locale.dark }).click();
  await page.locator('[data-slot="dropdown-menu-content"]').waitFor({ state: "detached" });
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function readMobileProjectGeometry(page: Page) {
  return page.locator(".mobile-project-card").evaluateAll((nodes) => nodes.map((node) => {
    const card = node as HTMLElement;
    const checkbox = card.querySelector<HTMLElement>('[data-slot="checkbox"]')!.getBoundingClientRect();
    const titleElement = card.querySelector<HTMLElement>(".list-row-title")!;
    const title = titleElement.getBoundingClientRect();
    const stats = card.querySelector<HTMLElement>(".mobile-project-stats")!;
    const badge = stats.querySelector<HTMLElement>(".status-badge")!;
    const dueDate = stats.children[3] as HTMLElement;
    const grid = stats.getBoundingClientRect();
    const gridStyle = getComputedStyle(stats);
    const tracks = gridStyle.gridTemplateColumns.split(" ").map((track) => Number.parseFloat(track));
    const columnGap = Number.parseFloat(gridStyle.columnGap);
    const expectedStatusCenter = grid.left + tracks[0] + columnGap + tracks[1] / 2;
    const badgeBox = badge.getBoundingClientRect();
    const dueDateBox = dueDate.getBoundingClientRect();
    return {
      name: titleElement.textContent?.trim() ?? "",
      titleCenterY: title.top + title.height / 2,
      checkboxCenterY: checkbox.top + checkbox.height / 2,
      status: badge.textContent?.trim() ?? "",
      statusCenterX: badgeBox.left + badgeBox.width / 2,
      statusWidth: badgeBox.width,
      expectedStatusCenter,
      dueCenterX: dueDateBox.left + dueDateBox.width / 2,
    };
  }));
}

test("Work by status keeps balanced content insets across locales, themes, and breakpoints", async ({ page }) => {
  const measuredInsets: string[] = [];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    for (const locale of locales) {
      await page.goto(`${locale.prefix}dashboard/`);
      await page.evaluate(() => document.fonts.ready);

      for (const theme of ["light", "dark"] as const) {
        await page.getByRole("button", { name: locale.themeButton }).click();
        await page.getByRole("menuitemradio", { name: theme === "light" ? locale.light : locale.dark }).click();
        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
        else await expect(page.locator("html")).not.toHaveClass(/dark/);

        const panel = page.locator(".status-counts");
        await expect(panel).toBeVisible();
        await panel.scrollIntoViewIfNeeded();
        const metrics = await panel.evaluate((element) => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          const first = element.querySelector<HTMLElement>(".status-count-row:first-child")!.getBoundingClientRect();
          const last = element.querySelector<HTMLElement>(".status-count-row:last-child")!.getBoundingClientRect();
          const borderTop = Number.parseFloat(style.borderTopWidth);
          const borderRight = Number.parseFloat(style.borderRightWidth);
          const borderBottom = Number.parseFloat(style.borderBottomWidth);
          const borderLeft = Number.parseFloat(style.borderLeftWidth);
          return {
            paddingTop: Number.parseFloat(style.paddingTop),
            paddingRight: Number.parseFloat(style.paddingRight),
            paddingBottom: Number.parseFloat(style.paddingBottom),
            paddingLeft: Number.parseFloat(style.paddingLeft),
            top: first.top - box.top - borderTop,
            right: box.right - borderRight - last.right,
            bottom: box.bottom - borderBottom - last.bottom,
            left: first.left - box.left - borderLeft,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
          };
        });

        expect([metrics.paddingTop, metrics.paddingRight, metrics.paddingBottom, metrics.paddingLeft], `${locale.id}/${theme}/${viewport.id} computed spacing token`).toEqual([viewport.inset, viewport.inset, viewport.inset, viewport.inset]);
        expect(metrics.top, `${locale.id}/${theme}/${viewport.id} content top inset`).toBeGreaterThanOrEqual(viewport.inset - 1);
        expect(metrics.bottom, `${locale.id}/${theme}/${viewport.id} content bottom inset`).toBeGreaterThanOrEqual(viewport.inset - 1);
        expect(Math.abs(metrics.top - metrics.bottom), `${locale.id}/${theme}/${viewport.id} vertical inset balance`).toBeLessThanOrEqual(1);
        expect(metrics.left, `${locale.id}/${theme}/${viewport.id} content left inset`).toBeGreaterThanOrEqual(viewport.inset - 1);
        expect(metrics.right, `${locale.id}/${theme}/${viewport.id} content right inset`).toBeGreaterThanOrEqual(viewport.inset - 1);
        expect(Math.abs(metrics.left - metrics.right), `${locale.id}/${theme}/${viewport.id} horizontal inset balance`).toBeLessThanOrEqual(1);
        expect(metrics.scrollWidth, `${locale.id}/${theme}/${viewport.id} panel horizontal clipping`).toBeLessThanOrEqual(metrics.clientWidth + 1);
        expect(metrics.scrollHeight, `${locale.id}/${theme}/${viewport.id} panel vertical clipping`).toBeLessThanOrEqual(metrics.clientHeight + 1);

        measuredInsets.push(`${locale.id}/${theme}/${viewport.id}: ${metrics.top}/${metrics.right}/${metrics.bottom}/${metrics.left}px`);

        await panel.screenshot({ path: `screenshots/components/work-by-status-${locale.id}-${theme}-${viewport.id}.png` });
      }
    }
  }
  console.log(`Work by status content insets (top/right/bottom/left): ${measuredInsets.join("; ")}`);
});

test("mobile project checkboxes align with the first title line across themes, locales, and narrow widths", async ({ page }, testInfo) => {
  test.setTimeout(120_000);

  for (const locale of locales) {
    for (const theme of ["light", "dark"] as const) {
      await openMobileProjects(page, locale, theme);
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 780 });
        const cards = page.locator(".mobile-project-card");
        await expect(cards).toHaveCount(5);
        await expect(cards.filter({ hasText: "Customer research" })).toHaveCount(1);
        await expect(cards.filter({ hasText: "Atlas redesign" })).toHaveCount(1);
        const measurements = await readMobileProjectGeometry(page);
        const maxOffset = Math.max(...measurements.map((item) => Math.abs(item.checkboxCenterY - item.titleCenterY)));
        console.log(`${locale.id}/${theme}/${width}px checkbox/title maximum center offset: ${maxOffset.toFixed(2)}px`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale.id}/${theme}/${width}px Projects page has no horizontal overflow`).toBeLessThanOrEqual(width + 1);
        if (width === 390) {
          await page.screenshot({ path: testInfo.outputPath(`project-checkbox-${locale.id}-${theme}.png`), fullPage: true });
          if (locale.id === "en") {
            await cards.filter({ hasText: "Customer research" }).screenshot({ path: testInfo.outputPath(`customer-research-${theme}.png`) });
            await cards.filter({ hasText: "Atlas redesign" }).screenshot({ path: testInfo.outputPath(`atlas-redesign-${theme}.png`) });
          }
        }
        expect(maxOffset, `${locale.id}/${theme}/${width}px each checkbox aligns to its own first title line`).toBeLessThanOrEqual(1);

        const customerCheckbox = cards.filter({ hasText: "Customer research" }).locator('[data-slot="checkbox"]');
        await customerCheckbox.click();
        await expect(customerCheckbox).toHaveAttribute("aria-checked", "true");
        const selectedGeometry = await readMobileProjectGeometry(page);
        const selectedOffset = Math.max(...selectedGeometry.map((item) => Math.abs(item.checkboxCenterY - item.titleCenterY)));
        expect(selectedOffset, `${locale.id}/${theme}/${width}px checked rows preserve checkbox/title alignment`).toBeLessThanOrEqual(1);
        await customerCheckbox.click();
        await expect(customerCheckbox).toHaveAttribute("aria-checked", "false");
      }
    }
  }
});

test("mobile project statuses and due dates share their track center while badges keep natural widths", async ({ page }, testInfo) => {
  test.setTimeout(120_000);

  for (const locale of locales) {
    for (const theme of ["light", "dark"] as const) {
      await openMobileProjects(page, locale, theme);
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 780 });
        const measurements = await readMobileProjectGeometry(page);
        const maxStatusOffset = Math.max(...measurements.map((item) => Math.abs(item.statusCenterX - item.expectedStatusCenter)));
        const maxDateOffset = Math.max(...measurements.map((item) => Math.abs(item.dueCenterX - item.expectedStatusCenter)));
        console.log(`${locale.id}/${theme}/${width}px status/date maximum track-center offsets: ${maxStatusOffset.toFixed(2)}/${maxDateOffset.toFixed(2)}px`);
        if (width === 390) await page.screenshot({ path: testInfo.outputPath(`project-status-${locale.id}-${theme}.png`), fullPage: true });
        expect(maxStatusOffset, `${locale.id}/${theme}/${width}px every status is centered in its track`).toBeLessThanOrEqual(1);
        expect(maxDateOffset, `${locale.id}/${theme}/${width}px due dates share the status-column axis`).toBeLessThanOrEqual(1);

        if (locale.id === "en") {
          const variableStatuses = measurements.filter((item) => ["At risk", "On track"].includes(item.status));
          expect(variableStatuses.map((item) => item.status).sort(), "English data includes the reported natural-width status labels").toEqual(["At risk", "On track", "On track", "On track"]);
          expect(new Set(variableStatuses.map((item) => item.statusWidth)).size, "status badges retain their natural, differing widths").toBeGreaterThan(1);
        }
      }
    }
  }
});

const contentContainerSelector = [
  ".surface",
  ".list-row",
  ".activity-item",
  ".table-footer",
  ".mobile-project-card",
  ".kanban-column",
  ".kanban-card",
  ".appearance-option",
  ".workspace-preview",
  ".pricing-panel",
  '[data-slot="table-head"]',
  '[data-slot="table-cell"]',
  '[data-slot="dialog-content"]',
  '[data-slot="alert-dialog-content"]',
  '[data-slot="dropdown-menu-content"]',
  '[data-slot="select-content"]',
  '[data-slot="popover-content"]',
].join(", ");

async function inspectContentContainers(page: import("@playwright/test").Page, label: string) {
  const results = await page.locator(contentContainerSelector).evaluateAll((nodes) => nodes.flatMap((node) => {
    const element = node as HTMLElement;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    if (style.display === "none" || style.visibility === "hidden" || box.width === 0 || box.height === 0) return [];

    const borderTop = Number.parseFloat(style.borderTopWidth);
    const borderRight = Number.parseFloat(style.borderRightWidth);
    const borderBottom = Number.parseFloat(style.borderBottomWidth);
    const borderLeft = Number.parseFloat(style.borderLeftWidth);
    const textRects: DOMRect[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode) {
      const parent = textNode.parentElement;
      if (parent && !parent.closest('[aria-hidden="true"], .sr-only, [hidden], .project-table-wrap, .task-table-wrap, .kanban-viewport, [data-slot="table-container"]') && textNode.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(textNode);
        textRects.push(...Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0));
      }
      textNode = walker.nextNode();
    }

    const content = textRects.length ? {
      top: Math.min(...textRects.map((rect) => rect.top)),
      right: Math.max(...textRects.map((rect) => rect.right)),
      bottom: Math.max(...textRects.map((rect) => rect.bottom)),
      left: Math.min(...textRects.map((rect) => rect.left)),
    } : null;
    return [{
      label: `${element.tagName.toLowerCase()}.${element.getAttribute("data-slot") || Array.from(element.classList).slice(0, 2).join(".") || "container"}[${element.textContent?.trim().slice(0, 32) || "empty"}]`,
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
      bounds: {
        top: box.top + borderTop,
        right: box.right - borderRight,
        bottom: box.bottom - borderBottom,
        left: box.left + borderLeft,
      },
      content,
      expandedCheckboxHitArea: Boolean(element.querySelector('[role="checkbox"]')),
      scroll: {
        width: element.scrollWidth - element.clientWidth,
        height: element.scrollHeight - element.clientHeight,
        overflowX: style.overflowX,
        overflowY: style.overflowY,
      },
    }];
  }));

  expect(results.length, `${label} should expose bordered content containers`).toBeGreaterThan(0);
  const violations = results.flatMap((item) => {
    const failures: string[] = [];
    if (item.content) {
      if (item.content.top < item.bounds.top + 2) failures.push(`${item.label}: top content inset < 2px`);
      if (item.content.right > item.bounds.right - 2) failures.push(`${item.label}: right content inset < 2px`);
      if (item.content.bottom > item.bounds.bottom - 2) failures.push(`${item.label}: bottom content inset < 2px`);
      if (item.content.left < item.bounds.left + 2) failures.push(`${item.label}: left content inset < 2px`);
    }
    // The checkbox primitive's pseudo-element intentionally expands its hit target beyond the table cell.
    if (item.scroll.width > 1 && !["auto", "scroll"].includes(item.scroll.overflowX) && !item.expandedCheckboxHitArea) failures.push(`${item.label}: clipped/overflowing width ${item.scroll.width}px (${item.scroll.overflowX})`);
    if (item.scroll.height > 1 && !["auto", "scroll"].includes(item.scroll.overflowY)) failures.push(`${item.label}: clipped/overflowing height ${item.scroll.height}px (${item.scroll.overflowY})`);
    return failures;
  });
  expect(violations, `${label} content clearance and overflow`).toEqual([]);

  const repeatedFamilies = [
    ".surface-content",
    ".list-row",
    ".activity-item",
    ".table-footer",
    ".settings-section",
    ".appearance-option",
    ".kanban-column",
    ".kanban-card",
    ".mobile-project-card",
    ".pricing-panel",
  ];
  for (const selector of repeatedFamilies) {
    const paddings = await page.locator(`${selector}:visible`).evaluateAll((nodes) => Array.from(new Set(nodes.map((node) => {
      const style = getComputedStyle(node);
      return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join("/ ");
    }))));
    expect(paddings.length, `${label} ${selector} siblings should share the same inset contract`).toBeLessThanOrEqual(1);
  }
  return results;
}

async function inspectSharedSurfaceInsets(page: import("@playwright/test").Page, viewport: number, label: string) {
  const expected = viewport <= 620 ? 16 : 20;
  const results = await page.locator(".surface-content:visible").evaluateAll((nodes) => nodes.map((node) => {
    const element = node as HTMLElement;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const children = Array.from(element.children).filter((child) => {
      const rect = child.getBoundingClientRect();
      const childStyle = getComputedStyle(child);
      return rect.width > 0 && rect.height > 0 && childStyle.visibility !== "hidden";
    }).map((child) => child.getBoundingClientRect());
    const borderTop = Number.parseFloat(style.borderTopWidth);
    const borderRight = Number.parseFloat(style.borderRightWidth);
    const borderBottom = Number.parseFloat(style.borderBottomWidth);
    const borderLeft = Number.parseFloat(style.borderLeftWidth);
    return {
      selector: `${element.tagName.toLowerCase()}.${Array.from(element.classList).join(".")}`,
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(Number.parseFloat),
      insets: children.length ? [
        children[0].top - box.top - borderTop,
        box.right - borderRight - Math.max(...children.map((child) => child.right)),
        box.bottom - borderBottom - children.at(-1)!.bottom,
        Math.min(...children.map((child) => child.left)) - box.left - borderLeft,
      ] : [],
    };
  }));

  expect(results.length, `${label} should use the shared padded surface variant`).toBeGreaterThan(0);
  for (const result of results) {
    expect(result.padding, `${label} ${result.selector} computed inset token`).toEqual([expected, expected, expected, expected]);
    expect(result.insets.length, `${label} ${result.selector} must render content`).toBe(4);
    for (const inset of result.insets) expect(Math.abs(inset - expected), `${label} ${result.selector} rendered content inset`).toBeLessThanOrEqual(1);
  }
  return results;
}

async function inspectFormControlInsets(page: import("@playwright/test").Page, label: string) {
  const controls = await page.locator('[data-slot="input"]:visible, [data-slot="textarea"]:visible, [data-slot="select-trigger"]:visible').evaluateAll((nodes) => nodes.map((node) => {
    const element = node as HTMLElement;
    const style = getComputedStyle(element);
    return {
      slot: element.getAttribute("data-slot"),
      name: element.getAttribute("aria-label") || element.getAttribute("placeholder") || element.textContent?.trim().slice(0, 32),
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(Number.parseFloat),
      box: element.getBoundingClientRect().toJSON(),
      scroll: { width: element.scrollWidth - element.clientWidth, height: element.scrollHeight - element.clientHeight },
    };
  }));

  for (const control of controls) {
    expect(control.padding[1], `${label} ${control.slot} right inset`).toBeGreaterThanOrEqual(8);
    expect(control.padding[3], `${label} ${control.slot} left inset`).toBeGreaterThanOrEqual(8);
    expect(control.scroll.width, `${label} ${control.slot} horizontal clipping`).toBeLessThanOrEqual(1);
    expect(control.scroll.height, `${label} ${control.slot} vertical clipping`).toBeLessThanOrEqual(1);
  }
  return controls.length;
}

test("Daymark content containers retain clear insets without clipping across routes and presentation variants", async ({ page }) => {
  // This full route/locale/theme/viewport matrix exceeds three minutes on hosted Linux CI.
  test.setTimeout(360_000);
  const routeCases = [
    { id: "landing", path: "", screenshot: ".pricing-panel" },
    { id: "dashboard", path: "dashboard/", screenshot: ".status-counts" },
    { id: "projects", path: "projects/", screenshot: ".surface" },
    { id: "tasks", path: "tasks/", screenshot: ".surface" },
    { id: "settings", path: "settings/", screenshot: ".settings-section" },
  ] as const;
  const visualMatrix = [
    { id: "mobile", width: 390, height: 844 },
    { id: "desktop", width: 1440, height: 900 },
  ] as const;
  const counts = new Map<string, number>();

  for (const viewport of visualMatrix) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const locale of locales) {
      for (const theme of ["light", "dark"] as const) {
        await page.goto(`${locale.prefix}dashboard/`);
        await page.getByRole("button", { name: locale.themeButton }).click();
        await page.getByRole("menuitemradio", { name: theme === "light" ? locale.light : locale.dark }).click();
        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
        else await expect(page.locator("html")).not.toHaveClass(/dark/);

        for (const route of routeCases) {
          await page.goto(`${locale.prefix}${route.path}`);
          await page.evaluate(() => document.fonts.ready);

          if (route.id === "tasks") {
            const listResult = await inspectContentContainers(page, `${locale.id}/${theme}/${viewport.id}/tasks-list`);
            for (const item of listResult) counts.set(item.label, (counts.get(item.label) ?? 0) + 1);
            await page.locator('[data-slot="tabs-trigger"]').nth(1).click();
          }
          if (route.id === "settings") {
            const settingsTabs = page.locator('[data-slot="tabs-trigger"]');
            for (let index = 0; index < await settingsTabs.count(); index += 1) {
              await settingsTabs.nth(index).click();
              const tabResult = await inspectContentContainers(page, `${locale.id}/${theme}/${viewport.id}/settings-tab-${index}`);
              for (const item of tabResult) counts.set(item.label, (counts.get(item.label) ?? 0) + 1);
              const insetResults = await inspectSharedSurfaceInsets(page, viewport.width, `${locale.id}/${theme}/${viewport.id}/settings-tab-${index}`);
              for (const item of insetResults) counts.set(`shared-inset:${item.selector}`, (counts.get(`shared-inset:${item.selector}`) ?? 0) + 1);
              counts.set("form-control", (counts.get("form-control") ?? 0) + await inspectFormControlInsets(page, `${locale.id}/${theme}/${viewport.id}/settings-tab-${index}`));
            }
          } else {
            const result = await inspectContentContainers(page, `${locale.id}/${theme}/${viewport.id}/${route.id}`);
            for (const item of result) counts.set(item.label, (counts.get(item.label) ?? 0) + 1);
          }
          if (["projects", "tasks"].includes(route.id)) {
            counts.set("form-control", (counts.get("form-control") ?? 0) + await inspectFormControlInsets(page, `${locale.id}/${theme}/${viewport.id}/${route.id}`));
          }
          if (route.id === "dashboard") {
            const insetResults = await inspectSharedSurfaceInsets(page, viewport.width, `${locale.id}/${theme}/${viewport.id}/${route.id}`);
            for (const item of insetResults) counts.set(`shared-inset:${item.selector}`, (counts.get(`shared-inset:${item.selector}`) ?? 0) + 1);
          }
          const pageWidth = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
          expect(pageWidth.content, `${locale.id}/${theme}/${viewport.id}/${route.id} document overflow`).toBeLessThanOrEqual(pageWidth.viewport + 1);

          if (viewport.id === "desktop" && locale.id === "en" && theme === "light") {
            const capture = page.locator(route.screenshot).first();
            await expect(capture).toBeVisible();
            await capture.screenshot({ path: `test-results/spatial/content-${route.id}-light.png` });
          }
        }

        if (viewport.id === "desktop") {
          await page.goto(`${locale.prefix}tasks/`);
          const selectTrigger = page.locator(".tasks-toolbar [data-slot='select-trigger']").first();
          await selectTrigger.click();
          const selectContent = page.locator('[data-slot="select-content"]:visible');
          await expect(selectContent).toBeVisible();
          const selectMetrics = await inspectContentContainers(page, `${locale.id}/${theme}/Select open`);
          expect(selectMetrics.some((item) => item.label.includes("select-content"))).toBeTruthy();
          await selectContent.screenshot({ path: `test-results/spatial/content-select-${locale.id}-${theme}.png` });
          await page.keyboard.press("Escape");

          const rowMenuTrigger = page.locator(".task-table-wrap button[aria-haspopup='menu']").first();
          await rowMenuTrigger.click();
          const dropdown = page.locator('[data-slot="dropdown-menu-content"]:visible');
          await expect(dropdown).toBeVisible();
          await inspectContentContainers(page, `${locale.id}/${theme}/Dropdown open`);
          await dropdown.screenshot({ path: `test-results/spatial/content-dropdown-${locale.id}-${theme}.png` });
          await dropdown.getByRole("menuitem").last().click();
          const alert = page.locator('[data-slot="alert-dialog-content"]:visible');
          await expect(alert).toBeVisible();
          await inspectContentContainers(page, `${locale.id}/${theme}/AlertDialog open`);
          await alert.screenshot({ path: `test-results/spatial/content-alert-dialog-${locale.id}-${theme}.png` });
          await page.keyboard.press("Escape");

          await page.locator(".page-heading-action button").click();
          const dialog = page.locator('[data-slot="dialog-content"]:visible');
          await expect(dialog).toBeVisible();
          await inspectContentContainers(page, `${locale.id}/${theme}/Dialog open`);
          await inspectFormControlInsets(page, `${locale.id}/${theme}/Dialog open`);
          await dialog.screenshot({ path: `test-results/spatial/content-dialog-${locale.id}-${theme}.png` });
          const dateTrigger = dialog.locator('[data-slot="popover-trigger"]').first();
          await dateTrigger.click();
          const popover = page.locator('[data-slot="popover-content"]:visible');
          await expect(popover).toBeVisible();
          await inspectContentContainers(page, `${locale.id}/${theme}/Popover open`);
          await popover.screenshot({ path: `test-results/spatial/content-combobox-popover-${locale.id}-${theme}.png` });
          await page.keyboard.press("Escape");
          const dateTriggers = dialog.locator('[data-slot="popover-trigger"]');
          await expect(dateTriggers).toHaveCount(2);
          await dateTriggers.nth(1).click();
          const calendarPopover = page.locator('[data-slot="popover-content"][data-state="open"]');
          await expect(calendarPopover).toBeVisible();
          await inspectContentContainers(page, `${locale.id}/${theme}/Calendar popover open`);
          await calendarPopover.screenshot({ path: `test-results/spatial/content-calendar-popover-${locale.id}-${theme}.png` });
          await page.keyboard.press("Escape");
          await page.keyboard.press("Escape");
        }
      }
    }
  }

  console.log(`Spatial containment audit inspected ${Array.from(counts.values()).reduce((sum, count) => sum + count, 0)} rendered content-container instances across landing, dashboard, projects, tasks, settings, both locales, both themes, and mobile/desktop layouts.`);
});
