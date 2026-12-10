import { expect, test, type Locator, type Page } from "@playwright/test";

type Scenario = {
  locale: "en" | "vi";
  theme: "light" | "dark";
  width: number;
  height: number;
};

const scenarios: Scenario[] = [
  { locale: "en", theme: "light", width: 1440, height: 900 },
  { locale: "vi", theme: "dark", width: 390, height: 844 },
];

const targets = [
  { index: 0, id: "DAY-279", title: "Add invoice preview", name: "first" },
  { index: 2, id: "DAY-281", title: "Review empty state copy", name: "middle" },
  { index: 3, id: "DAY-259", title: "Update component usage notes", name: "last" },
];

async function openBoard(page: Page, scenario: Scenario) {
  await page.addInitScript(() => window.localStorage.removeItem("daymark-tasks"));
  await page.setViewportSize({ width: scenario.width, height: scenario.height });
  await page.goto(scenario.locale === "vi" ? "vi/tasks/" : "tasks/");

  const themeButton = scenario.locale === "vi" ? "Chọn giao diện màu" : "Choose color theme";
  const themeName = scenario.locale === "vi"
    ? scenario.theme === "dark" ? "Tối" : "Sáng"
    : scenario.theme === "dark" ? "Dark" : "Light";
  await page.getByRole("button", { name: themeButton }).click();
  await page.getByRole("menuitemradio", { name: themeName }).click();
  if (scenario.theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.locator(".task-view-tabs [role='tab']").nth(1).click();
  const viewport = page.locator(".kanban-viewport");
  await expect(viewport).toBeVisible();
  return viewport;
}

async function positionTarget(viewport: Locator, target: Locator, targetIndex: number, width: number) {
  const targetBox = await target.boundingBox();
  expect(targetBox, "drop target should have layout bounds").not.toBeNull();
  const targetPosition = await viewport.evaluate((node, input) => {
    const element = node as HTMLElement;
    const rect = element.getBoundingClientRect();
    const styles = getComputedStyle(element);
    const visibleRight = rect.left + element.clientLeft + element.clientWidth - parseFloat(styles.paddingRight);
    const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
    if (input.width > 700 && maxScroll === 0) return 0;
    if (input.targetIndex === 0) return 0;
    if (input.targetIndex === 3) return maxScroll;
    const delta = input.targetRight - visibleRight;
    return Math.max(0, Math.min(maxScroll, element.scrollLeft + delta));
  }, { targetIndex, targetRight: targetBox!.x + targetBox!.width, width });
  await viewport.evaluate((node, left) => {
    const element = node as HTMLElement;
    element.style.scrollBehavior = "auto";
    element.scrollLeft = left;
    element.style.removeProperty("scroll-behavior");
  }, targetPosition);
}

async function startNativeDrag(page: Page, viewport: Locator, source: Locator) {
  const cardBox = await source.boundingBox();
  const viewportBox = await viewport.boundingBox();
  expect(cardBox, "source card should have layout bounds").not.toBeNull();
  expect(viewportBox, "board scrollport should have layout bounds").not.toBeNull();

  const visibleLeft = Math.max(cardBox!.x + 10, viewportBox!.x + 3);
  const visibleRight = Math.min(cardBox!.x + cardBox!.width - 10, viewportBox!.x + viewportBox!.width - 3);
  expect(visibleRight).toBeGreaterThan(visibleLeft);
  const x = (visibleLeft + visibleRight) / 2;
  const y = Math.max(viewportBox!.y + 4, Math.min(cardBox!.y + 18, viewportBox!.y + viewportBox!.height - 4));

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8, y + 1, { steps: 2 });
  await expect(source).toHaveAttribute("data-dragging", "true");
}

async function expectDropFeedbackIsContained(page: Page, viewport: Locator, target: Locator) {
  const targetIndex = await target.evaluate((node) => Array.from(node.parentElement!.children).indexOf(node));
  const result = await page.evaluate(({ viewportSelector, targetIndex }) => {
    const scrollport = document.querySelector<HTMLElement>(viewportSelector);
    const column = document.querySelectorAll<HTMLElement>(".kanban-column")[targetIndex];
    if (!scrollport || !column) throw new Error("Kanban scrollport or target column is missing");

    const clip = scrollport.getBoundingClientRect();
    const columnBounds = column.getBoundingClientRect();
    const styles = getComputedStyle(column);
    const inactive = getComputedStyle(document.querySelectorAll<HTMLElement>(".kanban-column")[targetIndex === 0 ? 1 : 0]);
    const outlineExtent = styles.outlineStyle === "none"
      ? 0
      : parseFloat(styles.outlineWidth) + Math.max(0, parseFloat(styles.outlineOffset));
    return {
      clip: { left: clip.left + scrollport.clientLeft, right: clip.left + scrollport.clientLeft + scrollport.clientWidth },
      column: { left: columnBounds.left, right: columnBounds.right },
      scroll: {
        left: scrollport.scrollLeft,
        maximum: scrollport.scrollWidth - scrollport.clientWidth,
        gutter: getComputedStyle(scrollport).scrollbarGutter,
      },
      outlineStyle: styles.outlineStyle,
      outlineExtent,
      boxShadow: styles.boxShadow,
      borderColor: styles.borderTopColor,
      backgroundColor: styles.backgroundColor,
      inactiveBorderColor: inactive.borderTopColor,
      inactiveBackgroundColor: inactive.backgroundColor,
    };
  }, { viewportSelector: ".kanban-viewport", targetIndex });

  expect(result.outlineStyle, "drop feedback must not paint an outward outline past the column bounds").toBe("none");
  expect(result.outlineExtent, "drop feedback must not extend beyond the column bounds").toBe(0);
  expect(result.boxShadow, "drop feedback must not add an outward clipped shadow").toBe("none");
  expect(result.column.left, "column highlight left edge must remain inside its scrollport").toBeGreaterThanOrEqual(result.clip.left - 1);
  expect(result.column.right, "column highlight right edge must remain inside its scrollport").toBeLessThanOrEqual(result.clip.right + 1);
  expect(result.scroll.gutter, "horizontal-only Kanban scrolling must not reserve a vertical scrollbar gutter").toBe("auto");
  if (result.scroll.maximum > 0) {
    if (targetIndex === 0) expect(result.scroll.left).toBeLessThanOrEqual(1);
    else if (targetIndex === 3) expect(Math.abs(result.scroll.left - result.scroll.maximum)).toBeLessThanOrEqual(1);
    else expect(result.scroll.left).toBeGreaterThan(0);
  }
  expect(result.borderColor, "active drop target border must differ from the idle column").not.toBe(result.inactiveBorderColor);
  expect(result.backgroundColor, "active drop target surface must differ from the idle column").not.toBe(result.inactiveBackgroundColor);
  await expect(viewport).toBeVisible();
}

test("native Kanban drag feedback stays contained at first, middle, and last columns", async ({ page }) => {
  for (const scenario of scenarios) {
    for (const item of targets) {
      const viewport = await openBoard(page, scenario);
      const columns = page.locator(".kanban-column");
      const target = columns.nth(item.index);
      await positionTarget(viewport, target, item.index, scenario.width);
      const source = page.locator(".kanban-card").filter({ hasText: item.title });
      await expect(source).toBeVisible();

      await startNativeDrag(page, viewport, source);
      await expect(source).toHaveCSS("opacity", "0.55");
      const targetBox = await target.boundingBox();
      expect(targetBox).not.toBeNull();
      await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 18, { steps: 10 });
      await expect(target).toHaveAttribute("data-over", "true");
      await expect(source).toHaveAttribute("data-dragging", "true");
      await expect(page.locator(".kanban-column[data-over='true']")).toHaveCount(1);
      await expectDropFeedbackIsContained(page, viewport, target);
      await page.evaluate(() => {
        (window as Window & { __dropIds?: string[] }).__dropIds = [];
        document.addEventListener("drop", (event) => {
          (window as Window & { __dropIds?: string[] }).__dropIds?.push((event as DragEvent).dataTransfer?.getData("text/plain") ?? "");
        }, true);
      });

      await page.mouse.up();
      await expect(target).toHaveAttribute("data-over", "false");
      await expect(source).toHaveAttribute("data-dragging", "false");
      await expect.poll(() => page.evaluate(() => (window as Window & { __dropIds?: string[] }).__dropIds)).toContain(item.id);
      await expect(target.getByText(item.title)).toBeVisible();
      await expect(page.locator(".kanban-column[data-over='true']")).toHaveCount(0);
    }
  }
});

test("cancelled Kanban drags clear their visual state without moving the task", async ({ page }) => {
  const viewport = await openBoard(page, { locale: "en", theme: "light", width: 1440, height: 900 });
  const source = page.locator(".kanban-card").filter({ hasText: "Map the account setup flow" });
  const sourceColumn = page.locator(".kanban-column").nth(1);
  const target = page.locator(".kanban-column").nth(3);
  await startNativeDrag(page, viewport, source);
  const targetBox = await target.boundingBox();
  expect(targetBox).not.toBeNull();
  await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 18, { steps: 10 });
  await expect(target).toHaveAttribute("data-over", "true");
  await page.mouse.move(12, 12, { steps: 8 });
  await page.mouse.up();
  await expect(source).toHaveAttribute("data-dragging", "false");
  await expect(page.locator(".kanban-column[data-over='true']")).toHaveCount(0);
  await expect(sourceColumn.getByText("Map the account setup flow")).toBeVisible();
});

test("Kanban status Select remains the keyboard-accessible move alternative", async ({ page }) => {
  await openBoard(page, { locale: "vi", theme: "dark", width: 1440, height: 900 });
  const card = page.locator(".kanban-card").filter({ hasText: "Map the account setup flow" });
  const status = card.getByRole("combobox");
  await status.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("option", { name: "Hoàn tất" })).toHaveAttribute("data-highlighted", "");
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Hoàn tất");
  await expect(page.locator(".kanban-column").nth(3).getByText("Map the account setup flow")).toBeVisible();
});

test("Kanban drop target states retain reviewed visual boundaries", async ({ page }) => {
  for (const scenario of scenarios) {
    for (const item of targets) {
      const viewport = await openBoard(page, scenario);
      const target = page.locator(".kanban-column").nth(item.index);
      await positionTarget(viewport, target, item.index, scenario.width);
      // Chromium cancels native HTML drag when a screenshot is requested; snapshot the same production state separately.
      await target.evaluate((node) => node.setAttribute("data-over", "true"));
      await expectDropFeedbackIsContained(page, viewport, target);
      const snapshotName = "kanban-drop-" + scenario.locale + "-" + scenario.theme + "-" + scenario.width + "-" + item.name + ".png";
      // Keep the reviewed baseline while allowing small Windows/Linux font-raster differences; geometry remains exact.
      await expect(viewport).toHaveScreenshot(snapshotName, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.03 });
    }
  }
});
