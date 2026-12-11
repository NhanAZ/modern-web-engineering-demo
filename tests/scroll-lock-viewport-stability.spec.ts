import { expect, test, type Page } from "@playwright/test";

type Geometry = Awaited<ReturnType<typeof readViewportGeometry>>;

async function readViewportGeometry(page: Page) {
  return page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const bounds = element.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom, width: bounds.width };
    };
    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    return {
      innerWidth: window.innerWidth,
      rootClientWidth: document.documentElement.clientWidth,
      rootScrollHeight: document.documentElement.scrollHeight,
      viewportHeight: document.documentElement.clientHeight,
      scrollY: window.scrollY,
      rootGutter: rootStyle.scrollbarGutter,
      rootOverflowY: rootStyle.overflowY,
      bodyMarginRight: bodyStyle.marginRight,
      bodyPaddingRight: bodyStyle.paddingRight,
      removedScrollbarSize: bodyStyle.getPropertyValue("--removed-body-scroll-bar-size").trim(),
      bodyOverflowY: bodyStyle.overflowY,
      bodyScrollLock: document.body.getAttribute("data-scroll-locked"),
      rootLockCompensation: document.documentElement.hasAttribute("data-scroll-lock-compensated"),
      landmarks: {
        rail: rect(".desktop-rail"),
        topbar: rect(".workspace-topbar"),
        workspace: rect(".workspace-area"),
        page: rect(".page-content"),
        table: rect(".project-table-wrap"),
        tableSelectionHeader: rect(".project-table-wrap thead th:first-child"),
        tableSelectionCell: rect(".project-table-wrap tbody tr:first-child td:first-child"),
        tableActionHeader: rect(".project-table-wrap thead th:last-child"),
        tableActionCell: rect(".project-table-wrap tbody tr:first-child td:last-child"),
      },
    };
  });
}

function expectLandmarksStable(
  before: Geometry,
  after: Geometry,
  label: string,
  excludedLandmarks: readonly (keyof Geometry["landmarks"])[] = [],
) {
  expect(after.innerWidth, `${label}: viewport width must remain constant`).toBe(before.innerWidth);
  expect(Math.abs(after.scrollY - before.scrollY), `${label}: page scroll position must stay within 1 CSS px`).toBeLessThanOrEqual(1);
  for (const landmark of Object.keys(before.landmarks) as Array<keyof Geometry["landmarks"]>) {
    if (excludedLandmarks.includes(landmark)) continue;
    const initial = before.landmarks[landmark];
    const current = after.landmarks[landmark];
    expect(initial, `${label}: ${landmark} must exist before interaction`).not.toBeNull();
    expect(current, `${label}: ${landmark} must exist after interaction`).not.toBeNull();
    expect(Math.abs(initial!.left - current!.left), `${label}: ${landmark} left edge shift must be <= 1 CSS px`).toBeLessThanOrEqual(1);
    expect(Math.abs(initial!.right - current!.right), `${label}: ${landmark} right edge shift must be <= 1 CSS px`).toBeLessThanOrEqual(1);
    expect(Math.abs(initial!.top - current!.top), `${label}: ${landmark} top edge shift must be <= 1 CSS px`).toBeLessThanOrEqual(1);
    expect(Math.abs(initial!.bottom - current!.bottom), `${label}: ${landmark} bottom edge shift must be <= 1 CSS px`).toBeLessThanOrEqual(1);
    expect(Math.abs(initial!.width - current!.width), `${label}: ${landmark} width shift must be <= 1 CSS px`).toBeLessThanOrEqual(1);
  }
}

function expectRemoveScrollOwnsCompensation(before: Geometry, locked: Geometry, label: string) {
  expect(locked.bodyScrollLock, `${label}: modal primitive must retain body scroll lock`).not.toBeNull();
  expect(locked.bodyOverflowY, `${label}: lock must be provided by the primitive`).toBe("hidden");
  const nativeGutter = before.innerWidth - before.rootClientWidth;
  const bodyCompensation = Number.parseFloat(locked.bodyMarginRight) + Number.parseFloat(locked.bodyPaddingRight);
  const primitiveCompensates = nativeGutter > 1;
  expect(locked.rootGutter, `${label}: keep the native gutter only when the primitive has no measured compensation`)
    .toBe(primitiveCompensates ? "auto" : "stable");
  expect(locked.rootLockCompensation, `${label}: root gutter release must follow measured primitive compensation`)
    .toBe(primitiveCompensates);
  expect(Math.abs(bodyCompensation - nativeGutter), `${label}: RemoveScroll compensation must match the measured pre-lock gutter`).toBeLessThanOrEqual(1);
  if (primitiveCompensates) {
    expect(Math.abs(Number.parseFloat(locked.removedScrollbarSize) - nativeGutter), `${label}: library scrollbar size must match the measured classic gutter`).toBeLessThanOrEqual(1);
  }
}

async function readDocumentScrollState(page: Page) {
  return page.evaluate(() => {
    const root = document.scrollingElement as HTMLElement;
    const bodyStyle = getComputedStyle(document.body);
    const rootStyle = getComputedStyle(document.documentElement);
    const nativeScrollbarStyle = getComputedStyle(root, "::-webkit-scrollbar");
    return {
      scrollY: root.scrollTop,
      scrollHeight: root.scrollHeight,
      clientHeight: root.clientHeight,
      scrollbarGutterWidth: window.innerWidth - document.documentElement.clientWidth,
      scrollbarGutter: rootStyle.scrollbarGutter,
      scrollbarWidthPolicy: rootStyle.scrollbarWidth,
      nativeScrollbarDisplay: nativeScrollbarStyle.display,
      nativeScrollbarPaintWidth: nativeScrollbarStyle.width,
      rootOverflowY: rootStyle.overflowY,
      bodyOverflowY: bodyStyle.overflowY,
      bodyMarginRight: bodyStyle.marginRight,
      bodyPaddingRight: bodyStyle.paddingRight,
      bodyLock: document.body.getAttribute("data-scroll-locked"),
      rootCompensated: document.documentElement.hasAttribute("data-scroll-lock-compensated"),
    };
  });
}

function expectDocumentScrollingUnchanged(before: Awaited<ReturnType<typeof readDocumentScrollState>>, current: Awaited<ReturnType<typeof readDocumentScrollState>>, label: string) {
  expect(current.bodyLock, `${label}: ordinary menus must not acquire modal body scroll lock`).toBeNull();
  expect(current.bodyOverflowY, `${label}: body overflow must not be hidden by an ordinary menu`).not.toBe("hidden");
  expect(current.scrollbarWidthPolicy, `${label}: native scrollbar must not be authored as hidden`).not.toBe("none");
  expect(current.nativeScrollbarDisplay, `${label}: native scrollbar pseudo-element must not be hidden`).not.toBe("none");
  expect(Number.parseFloat(current.nativeScrollbarPaintWidth), `${label}: native scrollbar must retain a visible CSS width`).toBeGreaterThan(0);
  expect(current.rootCompensated, `${label}: modal scrollbar compensation must stay inactive`).toBe(false);
  expect(current.scrollHeight, `${label}: page must remain vertically scrollable`).toBeGreaterThan(current.clientHeight);
  expect(current.scrollbarGutterWidth, `${label}: native scrollbar width must remain unchanged`).toBe(before.scrollbarGutterWidth);
  expect(current.scrollbarGutter, `${label}: root gutter policy must remain unchanged`).toBe(before.scrollbarGutter);
  expect(current.bodyMarginRight, `${label}: menu must not change body margin compensation`).toBe(before.bodyMarginRight);
  expect(current.bodyPaddingRight, `${label}: menu must not change body padding compensation`).toBe(before.bodyPaddingRight);
}

async function openOverflowingProjects(page: Page, width = 1440, height = 700) {
  await page.setViewportSize({ width, height });
  await page.goto("projects/");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight > document.documentElement.clientHeight)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 36));
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

test("Projects Select lock preserves root, rail, topbar, main, and table geometry", async ({ page }, testInfo) => {
  await openOverflowingProjects(page);
  const trigger = page.getByRole("combobox", { name: "Filter by status" });
  await expect(trigger).toBeVisible();
  const before = await readViewportGeometry(page);
  expect(before.rootGutter).toBe("stable");
  expect(before.rootScrollHeight).toBeGreaterThan(before.viewportHeight);
  if (testInfo.project.name.includes("classic")) {
    expect(before.innerWidth - before.rootClientWidth, "headed classic mode must expose a measurable native scrollbar gutter").toBeGreaterThan(1);
  }

  await trigger.click();
  const popup = page.getByRole("listbox");
  await expect(popup).toBeVisible();
  await expect(page.getByRole("option", { name: "All statuses" })).toBeVisible();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).not.toBeNull();
  const locked = await readViewportGeometry(page);
  console.log(`[scroll-lock-select:${testInfo.project.name}] ${JSON.stringify({ before, locked })}`);
  expectRemoveScrollOwnsCompensation(before, locked, "Projects Select");
  expectLandmarksStable(before, locked, "Projects Select open");
  await page.screenshot({ path: testInfo.outputPath(`projects-select-${testInfo.project.name}-open.png`) });

  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).toBeNull();
  const after = await readViewportGeometry(page);
  expect(after.rootGutter).toBe(before.rootGutter);
  expect(after.rootLockCompensation).toBe(false);
  expect(after.bodyMarginRight).toBe(before.bodyMarginRight);
  expect(after.bodyPaddingRight).toBe(before.bodyPaddingRight);
  expectLandmarksStable(before, after, "Projects Select closed");
});

test("ordinary DropdownMenus preserve native scrollbar visibility and document scrolling through open and close", async ({ page }, testInfo) => {
  await openOverflowingProjects(page);
  await page.evaluate(() => {
    const trackedWindow = window as typeof window & { __dropdownLifecycle?: string[]; __scrollLockChanges?: string[] };
    trackedWindow.__dropdownLifecycle = [];
    trackedWindow.__scrollLockChanges = [];
    const recordMenuState = (node: Node) => {
      if (!(node instanceof Element)) return;
      const menu = node.matches('[data-slot="dropdown-menu-content"]')
        ? node
        : node.querySelector('[data-slot="dropdown-menu-content"]');
      if (menu) trackedWindow.__dropdownLifecycle?.push(menu.getAttribute("data-state") ?? "mounted");
    };
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes" && record.attributeName === "data-state" && record.target instanceof Element && record.target.matches('[data-slot="dropdown-menu-content"]')) {
          trackedWindow.__dropdownLifecycle?.push(record.target.getAttribute("data-state") ?? "removed");
        }
        if (record.type === "childList") record.addedNodes.forEach(recordMenuState);
        if (record.type === "attributes" && record.attributeName === "data-scroll-locked") {
          trackedWindow.__scrollLockChanges?.push(document.body.getAttribute("data-scroll-locked") ?? "released");
        }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ["data-state", "data-scroll-locked"], childList: true, subtree: true });
  });

  const triggers = [
    { label: "Notifications", trigger: page.getByRole("button", { name: "Notifications", exact: true }) },
    { label: "Account", trigger: page.getByRole("button", { name: "Account", exact: true }) },
    { label: "ThemeMenu", trigger: page.getByRole("button", { name: "Choose color theme" }) },
    { label: "LocaleSwitcher", trigger: page.getByRole("button", { name: /^Language:/ }) },
  ];

  for (const { label, trigger } of triggers) {
    await expect(trigger, `${label}: trigger must be available`).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 40));
    const before = await readDocumentScrollState(page);
    expect(before.scrollHeight, `${label}: page needs a real document scroll range`).toBeGreaterThan(before.clientHeight);
    if (testInfo.project.name.includes("classic")) {
      expect(before.scrollbarGutterWidth, `${label}: classic-scrollbar project must show a native scrollbar gutter`).toBeGreaterThan(1);
    }
    if (testInfo.project.name.includes("overlay")) {
      expect(before.scrollbarGutterWidth, `${label}: overlay-scrollbar project must use a zero-width native gutter`).toBeLessThanOrEqual(1);
    }
    testInfo.annotations.push({ type: "native-scrollbar", description: `${label}: ${before.scrollbarGutterWidth > 1 ? `classic (${before.scrollbarGutterWidth}px)` : "overlay/no-width"} scrollbar; document scroll range ${before.scrollHeight - before.clientHeight}px.` });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    const triggerElement = await trigger.elementHandle();
    expect(triggerElement, `${label}: trigger DOM node must be available`).not.toBeNull();
    const lifecycleStart = await page.evaluate(() => (window as typeof window & { __dropdownLifecycle?: string[] }).__dropdownLifecycle?.length ?? 0);

    await trigger.click();
    await expect.poll(() => triggerElement!.getAttribute("aria-expanded"), `${label}: opening state must be reflected on the trigger`).toBe("true");
    const popup = page.getByRole("menu").last();
    await expect(popup, `${label}: popup must reach its open state`).toBeVisible();
    await expect(popup).toHaveAttribute("data-state", "open");
    const opened = await readDocumentScrollState(page);
    expectDocumentScrollingUnchanged(before, opened, `${label} open`);
    expect(Math.abs(opened.scrollY - before.scrollY), `${label}: opening must preserve the current scroll position`).toBeLessThanOrEqual(1);

    const viewport = page.viewportSize();
    expect(viewport, `${label}: browser viewport must be configured`).not.toBeNull();
    const pointer = { x: Math.max(2, (viewport?.width ?? 1440) - 2), y: Math.floor((viewport?.height ?? 700) / 2) };
    await page.mouse.move(pointer.x, pointer.y);
    await page.mouse.wheel(0, 160);
    await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop), `${label}: wheel input must scroll the page while the menu stays open`).toBeGreaterThan(opened.scrollY);
    await expect(popup, `${label}: wheel scrolling outside the menu must not dismiss the overlay`).toBeVisible();
    const scrollingOpen = await readDocumentScrollState(page);
    expectDocumentScrollingUnchanged(before, scrollingOpen, `${label} scrolling while open`);
    console.log(`[dropdown-scroll:${testInfo.project.name}] ${label}: scrollbar gutter ${before.scrollbarGutterWidth}px -> ${opened.scrollbarGutterWidth}px; scrollY ${before.scrollY}px -> ${scrollingOpen.scrollY}px while open.`);
    await page.screenshot({ path: testInfo.outputPath(`ordinary-menu-${label.toLowerCase()}-${testInfo.project.name}-open.png`) });

    await page.keyboard.press("Escape");
    await expect.poll(() => triggerElement!.getAttribute("aria-expanded"), `${label}: closing state must restore the trigger`).toBe("false");
    await expect(popup, `${label}: popup must finish closing`).toBeHidden();
    const after = await readDocumentScrollState(page);
    expectDocumentScrollingUnchanged(before, after, `${label} closed again`);
    expect(Math.abs(after.scrollY - scrollingOpen.scrollY), `${label}: dismissal must preserve the user's new scroll position`).toBeLessThanOrEqual(1);
    const transitions = await page.evaluate((start) => (window as typeof window & { __dropdownLifecycle?: string[] }).__dropdownLifecycle?.slice(start) ?? [], lifecycleStart);
    expect(transitions, `${label}: opening and closing phases must both be observed`).toContain("open");
    expect(transitions, `${label}: closing phase must be observed before the content is removed`).toContain("closed");
    const lockChanges = await page.evaluate(() => (window as typeof window & { __scrollLockChanges?: string[] }).__scrollLockChanges ?? []);
    expect(lockChanges, `${label}: DropdownMenu must never acquire or release document scroll lock`).toEqual([]);

    await page.mouse.wheel(0, -80);
    await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop), `${label}: reverse page scrolling must remain available after dismissal`).toBeLessThan(after.scrollY);
  }
});

test("non-modal DropdownMenu inside the mobile Sidebar preserves the modal scroll lock", async ({ page }) => {
  await openOverflowingProjects(page, 390, 700);
  const before = await readDocumentScrollState(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
  await expect(sheet).toBeVisible();
  const sheetOpen = await readDocumentScrollState(page);
  expect(sheetOpen.bodyLock, "the genuine modal Sheet must own the page scroll lock").not.toBeNull();
  expect(sheetOpen.bodyOverflowY).toBe("hidden");

  const localeTrigger = sheet.getByRole("button", { name: /^Language:/ });
  const localeTriggerElement = await localeTrigger.elementHandle();
  expect(localeTriggerElement).not.toBeNull();
  await localeTrigger.click();
  const menu = page.getByRole("menu").last();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "English" })).toBeVisible();
  const menuOpen = await readDocumentScrollState(page);
  expect(menuOpen.bodyLock, "the nested non-modal menu must preserve its parent Sheet lock").toBe(sheetOpen.bodyLock);
  expect(menuOpen.bodyMarginRight).toBe(sheetOpen.bodyMarginRight);
  expect(menuOpen.bodyPaddingRight).toBe(sheetOpen.bodyPaddingRight);
  expect(menuOpen.rootCompensated).toBe(sheetOpen.rootCompensated);

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect.poll(() => localeTriggerElement!.getAttribute("aria-expanded")).toBe("false");
  const menuClosed = await readDocumentScrollState(page);
  expect(menuClosed.bodyLock, "closing the menu must not release the Sheet's lock").toBe(sheetOpen.bodyLock);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  const after = await readDocumentScrollState(page);
  expect(after.bodyLock).toBeNull();
  expect(after.rootCompensated).toBe(false);
  expect(after.scrollY).toBe(before.scrollY);
});

test("nested Select and non-modal Popover preserve a parent Dialog lock", async ({ page }) => {
  await openOverflowingProjects(page);
  const before = await readViewportGeometry(page);
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).not.toBeNull();
  const dialogLocked = await readViewportGeometry(page);
  expectRemoveScrollOwnsCompensation(before, dialogLocked, "Create task Dialog");
  expectLandmarksStable(before, dialogLocked, "Create task Dialog open");

  const statusTrigger = dialog.getByRole("combobox", { name: "Status" });
  await statusTrigger.click();
  const selectPopup = page.getByRole("listbox");
  await expect(selectPopup).toBeVisible();
  const nestedSelect = await readViewportGeometry(page);
  expect(Number(nestedSelect.bodyScrollLock), "nested modal primitive must retain a positive body lock count")
    .toBeGreaterThan(0);
  expect(nestedSelect.bodyMarginRight).toBe(dialogLocked.bodyMarginRight);
  expect(nestedSelect.bodyPaddingRight).toBe(dialogLocked.bodyPaddingRight);
  expect(nestedSelect.rootGutter).toBe(dialogLocked.rootGutter);
  expect(nestedSelect.rootLockCompensation).toBe(dialogLocked.rootLockCompensation);
  expectLandmarksStable(dialogLocked, nestedSelect, "Nested Select open");
  await page.keyboard.press("Escape");
  await expect(selectPopup).toBeHidden();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).not.toBeNull();

  const dueDate = dialog.getByRole("button", { name: /^Due date:/ });
  await expect(dueDate).toBeVisible();
  await dueDate.click();
  const popover = page.locator('[data-slot="popover-content"]');
  await expect(popover).toBeVisible();
  const nestedPopover = await readViewportGeometry(page);
  expect(nestedPopover.bodyScrollLock, "parent modal lock must remain active beneath a non-modal Popover")
    .toBe(dialogLocked.bodyScrollLock);
  expect(nestedPopover.bodyMarginRight).toBe(dialogLocked.bodyMarginRight);
  expect(nestedPopover.bodyPaddingRight).toBe(dialogLocked.bodyPaddingRight);
  expectLandmarksStable(dialogLocked, nestedPopover, "Non-modal Popover inside Dialog");
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).not.toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.locator("body").getAttribute("data-scroll-locked")).toBeNull();
  const after = await readViewportGeometry(page);
  expect(after.rootGutter).toBe(before.rootGutter);
  expect(after.rootLockCompensation).toBe(false);
  expectLandmarksStable(before, after, "Nested overlays closed");
});

test("mobile navigation Sidebar locks scroll without shifting its workspace", async ({ page }) => {
  await openOverflowingProjects(page, 390, 700);
  const before = await readViewportGeometry(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
  await expect(sheet).toBeVisible();
  const locked = await readViewportGeometry(page);
  expectRemoveScrollOwnsCompensation(before, locked, "Mobile navigation Sheet");
  expectLandmarksStable(before, locked, "Mobile navigation Sidebar open", ["rail"]);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  const after = await readViewportGeometry(page);
  expect(after.bodyScrollLock).toBeNull();
  expect(after.rootGutter).toBe(before.rootGutter);
  expect(after.rootLockCompensation).toBe(false);
  expectLandmarksStable(before, after, "Mobile navigation Sidebar closed", ["rail"]);
});
