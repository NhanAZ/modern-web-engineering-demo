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

function expectLandmarksStable(before: Geometry, after: Geometry, label: string) {
  expect(after.innerWidth, `${label}: viewport width must remain constant`).toBe(before.innerWidth);
  expect(Math.abs(after.scrollY - before.scrollY), `${label}: page scroll position must stay within 1 CSS px`).toBeLessThanOrEqual(1);
  for (const landmark of Object.keys(before.landmarks) as Array<keyof Geometry["landmarks"]>) {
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

test("modal DropdownMenu uses the same viewport compensation policy", async ({ page }) => {
  await openOverflowingProjects(page);
  const before = await readViewportGeometry(page);
  const trigger = page.getByRole("button", { name: "Notifications" });
  await trigger.click();
  const popup = page.getByRole("menu").last();
  await expect(popup).toBeVisible();
  const locked = await readViewportGeometry(page);
  expectRemoveScrollOwnsCompensation(before, locked, "Notifications DropdownMenu");
  expectLandmarksStable(before, locked, "Notifications DropdownMenu open");
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  const after = await readViewportGeometry(page);
  expect(after.bodyScrollLock).toBeNull();
  expect(after.rootGutter).toBe(before.rootGutter);
  expect(after.rootLockCompensation).toBe(false);
  expectLandmarksStable(before, after, "Notifications DropdownMenu closed");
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

test("mobile navigation Sheet locks scroll without shifting its workspace", async ({ page }) => {
  await openOverflowingProjects(page, 390, 700);
  const before = await readViewportGeometry(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await expect(sheet).toBeVisible();
  const locked = await readViewportGeometry(page);
  expectRemoveScrollOwnsCompensation(before, locked, "Mobile navigation Sheet");
  expectLandmarksStable(before, locked, "Mobile navigation Sheet open");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  const after = await readViewportGeometry(page);
  expect(after.bodyScrollLock).toBeNull();
  expect(after.rootGutter).toBe(before.rootGutter);
  expect(after.rootLockCompensation).toBe(false);
  expectLandmarksStable(before, after, "Mobile navigation Sheet closed");
});
