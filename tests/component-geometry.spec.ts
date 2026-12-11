import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

mkdirSync("screenshots/components", { recursive: true });

async function centerDelta(container: Locator, child: Locator, axis: "x" | "y" = "y") {
  const containerBox = await container.boundingBox();
  const childBox = await child.boundingBox();
  expect(containerBox, "alignment container must be visible").not.toBeNull();
  expect(childBox, "aligned child must be visible").not.toBeNull();
  const containerCenter = axis === "x"
    ? containerBox!.x + containerBox!.width / 2
    : containerBox!.y + containerBox!.height / 2;
  const childCenter = axis === "x"
    ? childBox!.x + childBox!.width / 2
    : childBox!.y + childBox!.height / 2;
  return Math.abs(containerCenter - childCenter);
}

async function expectCentered(container: Locator, child: Locator, label: string, axis: "x" | "y" = "y") {
  expect(await centerDelta(container, child, axis), `${label} must be geometrically centered within 1 CSS px`)
    .toBeLessThanOrEqual(1);
}

async function expectOverlayAnchored(page: Page, trigger: Locator, surface: Locator, viewportWidth: number, viewportHeight: number) {
  await surface.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
  const triggerBox = await trigger.boundingBox();
  const surfaceBox = await surface.boundingBox();
  expect(triggerBox, "overlay trigger must be visible").not.toBeNull();
  expect(surfaceBox, "overlay surface must be visible").not.toBeNull();

  const side = await surface.getAttribute("data-side");
  expect(side, "positioned overlay should expose its resolved side").toMatch(/^(top|right|bottom|left)$/);
  const anchorGap = side === "top"
    ? triggerBox!.y - (surfaceBox!.y + surfaceBox!.height)
    : side === "left"
      ? triggerBox!.x - (surfaceBox!.x + surfaceBox!.width)
      : side === "right"
        ? surfaceBox!.x - (triggerBox!.x + triggerBox!.width)
        : surfaceBox!.y - (triggerBox!.y + triggerBox!.height);
  expect(anchorGap, "overlay must not overlap its trigger").toBeGreaterThanOrEqual(-1);
  expect(surfaceBox!.x).toBeGreaterThanOrEqual(0);
  expect(surfaceBox!.y).toBeGreaterThanOrEqual(0);
  expect(surfaceBox!.x + surfaceBox!.width).toBeLessThanOrEqual(viewportWidth + 1);
  expect(surfaceBox!.y + surfaceBox!.height).toBeLessThanOrEqual(viewportHeight + 1);
  const align = await surface.getAttribute("data-align");
  if (align === "start") expect(Math.abs(surfaceBox!.x - triggerBox!.x), "start-aligned overlay should share the trigger's leading edge").toBeLessThanOrEqual(1);
  if (align === "end") expect(Math.abs(surfaceBox!.x + surfaceBox!.width - triggerBox!.x - triggerBox!.width), "end-aligned overlay should share the trigger's trailing edge").toBeLessThanOrEqual(1);

  await expectSemanticPopoverSurface(page, surface);
}

async function expectSemanticPopoverSurface(page: Page, surface: Locator) {
  const colors = await surface.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = "var(--popover)";
    document.body.append(probe);
    const expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { expected, actual: getComputedStyle(node).backgroundColor };
  });
  expect(colors.actual, "portal surface must use the semantic popover token").toBe(colors.expected);
}

async function selectTheme(page: Page, locale: "en" | "vi", theme: "Light" | "Dark") {
  const name = locale === "en" ? "Choose color theme" : "Chọn giao diện màu";
  await page.getByRole("button", { name }).click();
  const option = locale === "en" ? theme : theme === "Light" ? "Sáng" : "Tối";
  await page.getByRole("menuitemradio", { name: option }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

test("production icons, labels, and repeated rows meet the geometry contract", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("dashboard/");
    const rows = page.locator(".list-row");
    await expect(rows.first()).toBeVisible();

    for (let index = 0; index < await rows.count(); index += 1) {
      const row = rows.nth(index);
      const iconFrame = row.locator("[data-geometry$='icon-container']");
      if (await iconFrame.count()) {
        const icon = iconFrame.locator("svg");
        await expectCentered(iconFrame, icon, `dashboard row ${index} icon/frame`);
        await expectCentered(row, iconFrame, `dashboard row ${index} frame/row`);
        await expect(icon).toHaveCSS("display", "block");
        await expectCentered(row, row.locator(".list-row-main"), `dashboard row ${index} text/row`);
      }
      const status = row.locator(".status-badge");
      if (await status.count()) await expectCentered(row, status, `dashboard row ${index} status/row`);
    }
    await page.screenshot({ path: `screenshots/components/dashboard-rows-${width}.png`, fullPage: true });
    await rows.first().screenshot({ path: `screenshots/components/dashboard-project-row-${width}.png` });

    await page.goto("./");
    const toolbar = page.locator(".preview-toolbar");
    await expectCentered(toolbar, toolbar.locator("svg"), `landing preview status/${width}`);
    await expectCentered(toolbar, toolbar.locator(":scope > div"), `landing preview copy/${width}`);
    const previewRows = page.locator(".preview-task");
    for (let index = 0; index < await previewRows.count(); index += 1) {
      const row = previewRows.nth(index);
      const frame = row.locator("[data-geometry='preview-task-icon-container']");
      await expectCentered(frame, frame.locator("svg"), `landing preview icon ${index}/${width}`);
      await expectCentered(row, frame, `landing preview frame ${index}/${width}`);
      await expectCentered(row, row.locator(":scope > div"), `landing preview text ${index}/${width}`);
    }
    await page.screenshot({ path: `screenshots/components/landing-preview-${width}.png`, fullPage: true });
    await previewRows.first().screenshot({ path: `screenshots/components/landing-preview-row-${width}.png` });
  }

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("settings/");
  const tabs = page.locator(".settings-tabs [role='tab']");
  for (let index = 0; index < await tabs.count(); index += 1) {
    const tab = tabs.nth(index);
    const icon = tab.locator("svg");
    await expectCentered(tab, icon, `settings tab ${index} icon`);
    await expect(icon).toHaveCSS("display", "block");
  }
  await page.screenshot({ path: "screenshots/components/settings-tabs-768.png", fullPage: true });
  await tabs.nth(2).screenshot({ path: "screenshots/components/settings-notifications-tab.png" });
});

test("locale, theme, data select, dialog, and calendar overlays are measured and captured", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("daymark-geometry-reset")) {
      localStorage.clear();
      sessionStorage.setItem("daymark-geometry-reset", "done");
    }
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./");
  const themeTrigger = page.locator('button[aria-label="Choose color theme"]');
  await expect(themeTrigger).toHaveRole("button");
  await themeTrigger.click();
  const lightThemeMenu = page.getByRole("menu");
  await expect(lightThemeMenu.getByRole("menuitemradio")).toHaveCount(3);
  await expectOverlayAnchored(page, themeTrigger, lightThemeMenu, 1440, 900);
  await page.screenshot({ path: "screenshots/components/theme-menu-light-1440.png" });
  await lightThemeMenu.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  const localeTrigger = page.locator(".public-header-controls .locale-menu-trigger");
  await expect(localeTrigger).toHaveAccessibleName("Language: English");
  const triggerMetrics = await localeTrigger.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const label = node.querySelector("span")!.getBoundingClientRect();
    const icon = node.querySelector("svg")!.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      startPadding: style.paddingLeft,
      endPadding: style.paddingRight,
      iconEndInset: rect.right - icon.right,
      labelIconGap: icon.left - label.right,
    };
  });
  expect(triggerMetrics.height).toBe(36);
  expect(triggerMetrics.startPadding).toBe("12px");
  expect(triggerMetrics.endPadding).toBe("12px");
  expect(triggerMetrics.iconEndInset).toBeGreaterThanOrEqual(12);
  expect(triggerMetrics.labelIconGap).toBeGreaterThanOrEqual(8);
  await expectCentered(localeTrigger, localeTrigger.locator("svg"), "locale chevron/button");
  await expectCentered(localeTrigger, localeTrigger.locator("span"), "locale text/button");

  await localeTrigger.click();
  const languageMenu = page.getByRole("menu");
  await expect(languageMenu.getByRole("menuitemradio")).toHaveCount(2);
  await expect(languageMenu.getByRole("menuitemradio").nth(0)).toHaveAccessibleName("English");
  await expect(languageMenu.getByRole("menuitemradio").nth(1)).toHaveAccessibleName("Tiếng Việt");
  await expect(languageMenu.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  await expectOverlayAnchored(page, localeTrigger, languageMenu, 1440, 900);
  await page.screenshot({ path: "screenshots/components/locale-menu-en-light-1440.png" });
  await page.keyboard.press("Escape");
  await expect(languageMenu).toBeHidden();
  await localeTrigger.click();
  await languageMenu.getByRole("menuitemradio", { name: "Tiếng Việt" }).click();
  await expect(page).toHaveURL(/\/vi\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "vi-VN");

  await page.setViewportSize({ width: 768, height: 1024 });
  const publicHeader = page.locator(".public-header");
  await expectCentered(publicHeader.locator(".brand-lockup"), publicHeader.locator(".public-header-auth"), "public header brand/auth row");
  await expectCentered(publicHeader.locator(".brand-lockup"), publicHeader.locator(".public-header-controls"), "public header brand/locale row");
  const viTrigger = page.locator(".public-header-controls .locale-menu-trigger");
  await expect(viTrigger).toHaveAccessibleName("Ngôn ngữ: Tiếng Việt");
  await expect(page.locator(".public-nav a")).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  const navOverflow = await page.locator(".public-nav a").evaluateAll((nodes) =>
    nodes.filter((node) => (node as HTMLElement).scrollWidth > (node as HTMLElement).clientWidth + 1)
      .map((node) => (node as HTMLElement).textContent),
  );
  expect(navOverflow, "Vietnamese navigation labels must not clip or wrap inside their controls").toEqual([]);
  await viTrigger.click();
  const viMenu = page.getByRole("menu");
  await expectOverlayAnchored(page, viTrigger, viMenu, 768, 1024);
  await page.screenshot({ path: "screenshots/components/locale-menu-vi-light-768.png" });
  await page.keyboard.press("Escape");

  await selectTheme(page, "vi", "Dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileLocaleTrigger = page.locator(".public-header-controls .locale-menu-trigger");
  await expect(mobileLocaleTrigger).toHaveAccessibleName("Ngôn ngữ: Tiếng Việt");
  const mobileLocaleLabel = mobileLocaleTrigger.locator("span");
  const mobileLocaleTextMetrics = await mobileLocaleLabel.evaluate((node) => ({
    clientWidth: node.clientWidth,
    scrollWidth: node.scrollWidth,
  }));
  expect(mobileLocaleTextMetrics.scrollWidth, "Vietnamese locale label must remain fully visible on mobile")
    .toBeLessThanOrEqual(mobileLocaleTextMetrics.clientWidth);
  await expectCentered(mobileLocaleTrigger, mobileLocaleTrigger.locator("svg"), "mobile locale chevron/button");
  await expectCentered(mobileLocaleTrigger, mobileLocaleLabel, "mobile locale text/button");
  await mobileLocaleTrigger.click();
  const darkLocaleMenu = page.getByRole("menu");
  await expectOverlayAnchored(page, mobileLocaleTrigger, darkLocaleMenu, 390, 844);
  await page.screenshot({ path: "screenshots/components/locale-menu-vi-dark-390.png" });
  await page.keyboard.press("Escape");

  await page.goto("projects/");
  await page.setViewportSize({ width: 1440, height: 900 });
  const statusTrigger = page.locator('[data-slot="select-trigger"][aria-label="Filter by status"]');
  await expect(statusTrigger).toHaveRole("combobox");
  await expectCentered(statusTrigger, statusTrigger.locator("svg"), "project status chevron/trigger");
  const selectTriggerMetrics = await statusTrigger.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const icon = node.querySelector("svg")!.getBoundingClientRect();
    const style = getComputedStyle(node);
    return { height: rect.height, iconEndInset: rect.right - icon.right, paddingLeft: style.paddingLeft, paddingRight: style.paddingRight };
  });
  expect(selectTriggerMetrics.height).toBe(32);
  expect(selectTriggerMetrics.iconEndInset).toBeGreaterThanOrEqual(8);
  expect(selectTriggerMetrics.paddingLeft).toBe("10px");
  expect(selectTriggerMetrics.paddingRight).toBe("8px");
  await statusTrigger.click();
  const statusMenu = page.getByRole("listbox");
  await expect(statusMenu.getByRole("option")).toHaveCount(4);
  const statusMenuBox = await statusMenu.boundingBox();
  expect(statusMenuBox).not.toBeNull();
  expect(statusMenuBox!.x).toBeGreaterThanOrEqual(0);
  expect(statusMenuBox!.y).toBeGreaterThanOrEqual(0);
  expect(statusMenuBox!.x + statusMenuBox!.width).toBeLessThanOrEqual(1441);
  expect(statusMenuBox!.y + statusMenuBox!.height).toBeLessThanOrEqual(901);
  await expectSemanticPopoverSurface(page, statusMenu);
  const selectedStatus = statusMenu.getByRole("option", { selected: true });
  await expectOverlayAnchored(page, statusTrigger, statusMenu, 1440, 900);
  await expectCentered(selectedStatus, selectedStatus.locator("svg"), "selected Select indicator/row");
  await page.screenshot({ path: "screenshots/components/project-status-select-dark-1440.png" });
  await page.keyboard.press("Escape");

  await page.goto("tasks/");
  await page.getByRole("button", { name: "New task" }).click();
  const taskDialog = page.getByRole("dialog");
  await expect(taskDialog).toBeVisible();
  const dialogBox = await taskDialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(1441);
  expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(901);
  await expectSemanticPopoverSurface(page, taskDialog);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: "screenshots/components/task-editor-dialog-dark-1440.png" });
  const dueDateTrigger = taskDialog.locator('button[aria-label^="Due date:"]');
  await expect(dueDateTrigger).toBeVisible();
  await expectCentered(dueDateTrigger, dueDateTrigger.locator("svg").last(), "date-picker trailing chevron/button");
  await expectCentered(dueDateTrigger, dueDateTrigger.locator("svg").first(), "date-picker leading icon/button");
  const dueDateMetrics = await dueDateTrigger.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const trailingIcon = node.querySelectorAll("svg").item(1).getBoundingClientRect();
    return { iconEndInset: rect.right - trailingIcon.right, paddingLeft: getComputedStyle(node).paddingLeft, paddingRight: getComputedStyle(node).paddingRight };
  });
  expect(dueDateMetrics.iconEndInset).toBeGreaterThanOrEqual(8);
  expect(dueDateMetrics.paddingLeft).toBe(dueDateMetrics.paddingRight);
  await dueDateTrigger.click();
  const calendar = page.getByRole("grid");
  await expect(calendar).toBeVisible();
  const calendarSurface = calendar.locator("xpath=ancestor::*[@data-slot='popover-content']");
  await expectOverlayAnchored(page, dueDateTrigger, calendarSurface, 1440, 900);
  await page.screenshot({ path: "screenshots/components/task-calendar-dark-1440.png" });
  await page.keyboard.press("Escape");
  await expect(calendar).toBeHidden();
});

test("project action menu keeps each icon and label on a single aligned row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("projects/");
  await page.getByRole("button", { name: /^Actions for / }).first().click();

  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await menu.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
  const items = menu.locator('[data-slot="dropdown-menu-item"]');
  await expect(items).toHaveCount(3);

  const metrics = await Promise.all([0, 1, 2].map(async (index) => {
    const item = items.nth(index);
    const box = await item.boundingBox();
    expect(box, `project action item ${index} must be visible`).not.toBeNull();
    const icon = item.locator("svg");
    if (await icon.count()) await expectCentered(item, icon, `project action item ${index} icon/row`);
    return { height: box!.height, text: (await item.innerText()).trim() };
  }));

  expect(metrics.map(({ height }) => height), "project action labels must not wrap into multi-line menu rows")
    .toEqual([metrics[0].height, metrics[0].height, metrics[0].height]);
  expect(metrics.every(({ height }) => height <= 32), "project action rows should retain the compact single-line control height")
    .toBe(true);
  expect(await menu.evaluate((node) => node.getBoundingClientRect().width), "project action menu must provide enough room for its labels")
    .toBeGreaterThanOrEqual(176);

  await page.screenshot({ path: "screenshots/components/project-row-actions-light-1440.png" });
});

test("shared button icons stay centered across English and Vietnamese routes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const routes = [
    { path: "./", locale: "en-US" },
    { path: "dashboard/", locale: "en-US" },
    { path: "projects/", locale: "en-US" },
    { path: "tasks/", locale: "en-US" },
    { path: "settings/", locale: "en-US" },
    { path: "sign-in/", locale: "en-US" },
    { path: "sign-up/", locale: "en-US" },
    { path: "forgot-password/", locale: "en-US" },
    { path: "vi/", locale: "vi-VN" },
    { path: "vi/dashboard/", locale: "vi-VN" },
    { path: "vi/projects/", locale: "vi-VN" },
    { path: "vi/tasks/", locale: "vi-VN" },
    { path: "vi/settings/", locale: "vi-VN" },
    { path: "vi/sign-in/", locale: "vi-VN" },
    { path: "vi/sign-up/", locale: "vi-VN" },
    { path: "vi/forgot-password/", locale: "vi-VN" },
  ];

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.locator("html")).toHaveAttribute("lang", route.locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const misaligned = await page.locator('[data-slot="button"]:visible').evaluateAll((nodes) => {
      const failures: string[] = [];
      for (const node of nodes) {
        const control = node as HTMLElement;
        const controlRect = control.getBoundingClientRect();
        const controlCenter = controlRect.y + controlRect.height / 2;
        const label = control.getAttribute("aria-label") || control.textContent?.trim().slice(0, 48) || control.tagName;
        for (const icon of control.querySelectorAll("svg")) {
          const iconStyle = getComputedStyle(icon);
          if (iconStyle.display === "none" || icon.getClientRects().length === 0) continue;
          const iconRect = icon.getBoundingClientRect();
          const delta = Math.abs(controlCenter - (iconRect.y + iconRect.height / 2));
          if (delta > 1) failures.push(`${label}: SVG center delta ${delta.toFixed(2)}px`);
        }
        for (const child of control.children) {
          const childElement = child as HTMLElement;
          const childStyle = getComputedStyle(childElement);
          if (childStyle.display === "none" || childStyle.visibility === "hidden" || childStyle.position === "absolute" || childElement.classList.contains("sr-only") || childElement.getClientRects().length === 0) continue;
          const childRect = childElement.getBoundingClientRect();
          const delta = Math.abs(controlCenter - (childRect.y + childRect.height / 2));
          if (delta > 1) failures.push(`${label}: child center delta ${delta.toFixed(2)}px`);
        }
      }
      return failures;
    });
    expect(misaligned, `${route.path} has button icon/label geometry outside the 1px contract`).toEqual([]);
  }
});

test("authentication field labels keep the same typography across nested layouts and locales", async ({ page }) => {
  for (const route of ["sign-in/", "sign-up/", "forgot-password/", "vi/sign-in/", "vi/sign-up/", "vi/forgot-password/"]) {
    await page.goto(route);
    const typography = await page.locator(".auth-form [data-slot='label']").evaluateAll((labels) => labels.map((label) => {
      const style = getComputedStyle(label);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
    }));
    expect(typography.length, `${route} should render at least one field label`).toBeGreaterThan(0);
    expect(new Set(typography.map(({ fontSize }) => fontSize)).size, `${route} labels should share a font size`).toBe(1);
    expect(new Set(typography.map(({ lineHeight }) => lineHeight)).size, `${route} labels should share a line height`).toBe(1);
    expect(new Set(typography.map(({ fontWeight }) => fontWeight)).size, `${route} labels should share a font weight`).toBe(1);
    const copyStyles = await page.evaluate(() => ({
      description: getComputedStyle(document.querySelector(".auth-card > p:not(.auth-disclosure):not(.auth-footer)")!).fontSize,
      disclosure: getComputedStyle(document.querySelector(".auth-disclosure")!).fontSize,
      footer: document.querySelector(".auth-footer") ? getComputedStyle(document.querySelector(".auth-footer")!).fontSize : null,
    }));
    expect(copyStyles.description, `${route} description should retain body copy size`).toBe("14px");
    expect(copyStyles.disclosure, `${route} disclosure should use its muted caption size`).toBe("12px");
    if (route.includes("sign-in") || route.includes("sign-up")) {
      expect(copyStyles.footer, `${route} footer copy should use its compact size`).toBe("13px");
    }
  }
});
