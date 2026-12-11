import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

mkdirSync("test-results/overlay-clearance", { recursive: true });

const MINIMUM_VIEWPORT_CLEARANCE = 12;
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
  { name: "narrow-mobile", width: 320, height: 740 },
];

async function selectTheme(page: Page, theme: "Light" | "Dark") {
  await page.getByRole("button", { name: "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function waitForPositioning(popup: Locator) {
  await popup.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

for (const viewport of VIEWPORTS) {
  test(`${viewport.name}: account menu retains clearance at every viewport corner in both themes`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("dashboard/");

    for (const theme of ["Light", "Dark"] as const) {
      await selectTheme(page, theme);
      const workspaceArea = page.locator(".workspace-area");
      if (viewport.width >= 820) {
        await workspaceArea.evaluate((node) => {
          (node as HTMLElement).style.pointerEvents = "none";
        });
      }
      let trigger = page.locator(".desktop-rail .account-trigger:visible").first();
      if (viewport.width < 820) {
        await page.locator(".mobile-nav-trigger").click();
        const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
        await expect(sheet).toBeVisible();
        await waitForPositioning(sheet);
        await sheet.evaluate((node) => {
          node.scrollTop = node.scrollHeight;
        });
        trigger = sheet.locator(".account-trigger:visible").first();
      } else {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      }
      await expect(trigger).toBeVisible();
      const original = await trigger.boundingBox();
      expect(original, "the account menu trigger must have a rendered box").not.toBeNull();

      const corners = [
        { name: "top-left", x: 16, y: 16 },
        { name: "top-right", x: viewport.width - original!.width - 16, y: 16 },
        { name: "bottom-left", x: 16, y: viewport.height - original!.height - 16 },
        { name: "bottom-right", x: viewport.width - original!.width - 16, y: viewport.height - original!.height - 16 },
      ];

      for (const corner of corners) {
        await trigger.evaluate((node, position) => {
          const element = node as HTMLElement;
          element.style.setProperty("position", "fixed", "important");
          element.style.setProperty("left", `${position.x}px`, "important");
          element.style.setProperty("top", `${position.y}px`, "important");
          element.style.setProperty("right", "auto", "important");
          element.style.setProperty("bottom", "auto", "important");
          element.style.setProperty("margin", "0", "important");
          element.style.setProperty("z-index", "99999", "important");
        }, corner);
        await trigger.click();
        const popup = page.locator('[data-slot="dropdown-menu-content"]:visible').last();
        await expect(popup, `${viewport.name}/${theme}/${corner.name}: account menu opens`).toBeVisible();
        await waitForPositioning(popup);

        const [triggerBox, popupBox, measurement] = await Promise.all([
          trigger.boundingBox(),
          popup.boundingBox(),
          popup.evaluate((node) => {
            const rect = node.getBoundingClientRect();
            const visible = window.visualViewport;
            const styles = getComputedStyle(node);
            return {
              viewport: {
                left: visible?.offsetLeft ?? 0,
                top: visible?.offsetTop ?? 0,
                right: (visible?.offsetLeft ?? 0) + (visible?.width ?? window.innerWidth),
                bottom: (visible?.offsetTop ?? 0) + (visible?.height ?? window.innerHeight),
              },
              rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
              side: node.getAttribute("data-side"),
              align: node.getAttribute("data-align"),
              shadow: styles.boxShadow,
              border: styles.border,
              outline: styles.outline,
              overflow: styles.overflow,
              pixelRatio: window.devicePixelRatio,
            };
          }),
        ]);
        expect(triggerBox, `${corner.name}: anchor must remain rendered`).not.toBeNull();
        expect(popupBox, `${corner.name}: popup must remain rendered`).not.toBeNull();
        expect(measurement.side, `${corner.name}: primitive must resolve a side`).toMatch(/^(top|bottom|left|right)$/);

        const clearance = {
          left: measurement.rect.left - measurement.viewport.left,
          top: measurement.rect.top - measurement.viewport.top,
          right: measurement.viewport.right - measurement.rect.right,
          bottom: measurement.viewport.bottom - measurement.rect.bottom,
        };
        for (const [edge, value] of Object.entries(clearance)) {
          expect(value, `${viewport.name}/${theme}/${corner.name}: popup needs ${MINIMUM_VIEWPORT_CLEARANCE}px ${edge} viewport clearance; actual ${value.toFixed(2)}px`).toBeGreaterThanOrEqual(MINIMUM_VIEWPORT_CLEARANCE - 0.01);
        }

        const anchorGap = measurement.side === "top"
          ? triggerBox!.y - (popupBox!.y + popupBox!.height)
          : measurement.side === "bottom"
            ? popupBox!.y - (triggerBox!.y + triggerBox!.height)
            : measurement.side === "left"
              ? triggerBox!.x - (popupBox!.x + popupBox!.width)
              : popupBox!.x - (triggerBox!.x + triggerBox!.width);
        expect(anchorGap, `${corner.name}: popup must preserve the shared anchor gap`).toBeGreaterThanOrEqual(3);
        expect(anchorGap, `${corner.name}: popup must preserve the shared anchor gap`).toBeLessThanOrEqual(5);

        const report = `${viewport.name}/${theme}/${corner.name}: side=${measurement.side}/${measurement.align}; clearance=${Object.values(clearance).map((value) => value.toFixed(2)).join("/")}px; anchorGap=${anchorGap.toFixed(2)}px; dpr=${measurement.pixelRatio}; shadow=${measurement.shadow}; border=${measurement.border}; outline=${measurement.outline}; overflow=${measurement.overflow}`;
        console.log(`[overlay-clearance] ${report}`);
        test.info().annotations.push({ type: "overlay-clearance", description: report });
        await page.screenshot({
          path: `test-results/overlay-clearance/${viewport.name}-${theme.toLowerCase()}-${corner.name}.png`,
          animations: "disabled",
        });
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
      }

      await trigger.evaluate((node) => {
        const element = node as HTMLElement;
        for (const property of ["position", "left", "top", "right", "bottom", "margin", "z-index"]) {
          element.style.removeProperty(property);
        }
      });
      if (viewport.width >= 820) {
        await workspaceArea.evaluate((node) => {
          (node as HTMLElement).style.removeProperty("pointer-events");
        });
      }
      if (viewport.width < 820) {
        await page.keyboard.press("Escape");
        await expect(page.locator('[data-slot="sidebar"][data-mobile="true"]')).toBeHidden();
      }
    }
  });
}

test("desktop at DPR 2: account popup retains 12px viewport clearance", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173/modern-web-engineering-demo/",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  try {
    await page.goto("dashboard/");
    await selectTheme(page, "Dark");
    await expect.poll(() => page.evaluate(() => window.devicePixelRatio)).toBe(2);
    await page.locator(".workspace-area").evaluate((node) => {
      (node as HTMLElement).style.pointerEvents = "none";
    });
    const trigger = page.locator(".desktop-rail .account-trigger:visible").first();
    const original = await trigger.boundingBox();
    expect(original).not.toBeNull();
    await trigger.evaluate((node, size) => {
      const element = node as HTMLElement;
      element.style.setProperty("position", "fixed", "important");
      element.style.setProperty("left", `${1440 - size.width - 16}px`, "important");
      element.style.setProperty("top", `${900 - size.height - 16}px`, "important");
      element.style.setProperty("right", "auto", "important");
      element.style.setProperty("bottom", "auto", "important");
      element.style.setProperty("margin", "0", "important");
      element.style.setProperty("z-index", "99999", "important");
    }, { width: original!.width, height: original!.height });
    await trigger.click();
    const popup = page.locator('[data-slot="dropdown-menu-content"]:visible').last();
    await expect(popup).toBeVisible();
    await waitForPositioning(popup);
    const geometry = await popup.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const visible = window.visualViewport;
      return {
        left: rect.left - (visible?.offsetLeft ?? 0),
        top: rect.top - (visible?.offsetTop ?? 0),
        right: (visible?.offsetLeft ?? 0) + (visible?.width ?? window.innerWidth) - rect.right,
        bottom: (visible?.offsetTop ?? 0) + (visible?.height ?? window.innerHeight) - rect.bottom,
        side: node.getAttribute("data-side"),
        ratio: window.devicePixelRatio,
      };
    });
    expect(geometry.ratio).toBe(2);
    const edges: [string, number][] = [
      ["left", geometry.left],
      ["top", geometry.top],
      ["right", geometry.right],
      ["bottom", geometry.bottom],
    ];
    for (const [edge, clearance] of edges) {
      expect(clearance, `DPR 2 popup must retain 12px ${edge} clearance`).toBeGreaterThanOrEqual(MINIMUM_VIEWPORT_CLEARANCE - 0.01);
    }
    await page.screenshot({ path: "test-results/overlay-clearance/desktop-dpr2-dark-bottom-right.png", animations: "disabled" });
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
  } finally {
    await context.close();
  }
});

test("visual viewport at 125% scale: account popup stays clear of the visible edge", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173/modern-web-engineering-demo/",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  try {
    await page.goto("dashboard/");
    await selectTheme(page, "Light");
    const protocol = await context.newCDPSession(page);
    await protocol.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.25 });
    await expect.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(1.25, 2);
    const visible = await page.evaluate(() => ({
      left: window.visualViewport?.offsetLeft ?? 0,
      top: window.visualViewport?.offsetTop ?? 0,
      width: window.visualViewport?.width ?? window.innerWidth,
      height: window.visualViewport?.height ?? window.innerHeight,
      scale: window.visualViewport?.scale ?? 1,
    }));
    await page.locator(".workspace-area").evaluate((node) => {
      (node as HTMLElement).style.pointerEvents = "none";
    });
    const trigger = page.locator(".desktop-rail .account-trigger:visible").first();
    const original = await trigger.boundingBox();
    expect(original).not.toBeNull();
    await trigger.evaluate((node, position) => {
      const element = node as HTMLElement;
      element.style.setProperty("position", "fixed", "important");
      element.style.setProperty("left", `${position.x}px`, "important");
      element.style.setProperty("top", `${position.y}px`, "important");
      element.style.setProperty("right", "auto", "important");
      element.style.setProperty("bottom", "auto", "important");
      element.style.setProperty("margin", "0", "important");
      element.style.setProperty("z-index", "99999", "important");
    }, {
      x: visible.left + 16,
      y: visible.top + visible.height - original!.height - 16,
    });
    await trigger.click();
    const popup = page.locator('[data-slot="dropdown-menu-content"]:visible').last();
    await expect(popup).toBeVisible();
    await waitForPositioning(popup);
    const bounds = await popup.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const view = window.visualViewport;
      const left = view?.offsetLeft ?? 0;
      const top = view?.offsetTop ?? 0;
      return {
        left: rect.left - left,
        top: rect.top - top,
        right: left + (view?.width ?? window.innerWidth) - rect.right,
        bottom: top + (view?.height ?? window.innerHeight) - rect.bottom,
        side: node.getAttribute("data-side"),
      };
    });
    for (const [edge, clearance] of [["left", bounds.left], ["top", bounds.top], ["right", bounds.right], ["bottom", bounds.bottom]] as const) {
      expect(clearance, `125% visual viewport popup must retain 12px ${edge} clearance`).toBeGreaterThanOrEqual(MINIMUM_VIEWPORT_CLEARANCE - 0.01);
    }
    expect(bounds.side).toMatch(/^(top|bottom|left|right)$/);
    await page.screenshot({ path: "test-results/overlay-clearance/desktop-page-scale-125-light.png", animations: "disabled" });
    console.log(`[overlay-clearance:page-scale] scale=${visible.scale}; clearance=${bounds.left.toFixed(2)}/${bounds.top.toFixed(2)}/${bounds.right.toFixed(2)}/${bounds.bottom.toFixed(2)}px; side=${bounds.side}`);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
  } finally {
    await context.close();
  }
});

test("mobile task editor nested scroller: calendar stays anchored and clear at the lower boundary", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await page.goto("tasks/");
  await selectTheme(page, "Dark");
  await page.getByRole("button", { name: "New task" }).click();

  const editor = page.locator(".task-editor-dialog");
  await expect(editor).toBeVisible();
  const body = editor.locator('[data-slot="dialog-body"]');
  const scroller = await body.evaluate((node) => {
    const element = node as HTMLElement;
    const shell = element.closest<HTMLElement>(".task-editor-dialog")!;
    element.scrollTop = element.scrollHeight;
    return {
      scrollTop: element.scrollTop,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      overflowY: getComputedStyle(element).overflowY,
      shellScrollTop: shell.scrollTop,
      shellOverflowY: getComputedStyle(shell).overflowY,
    };
  });
  expect(scroller.overflowY).toMatch(/auto|scroll/);
  expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
  expect(scroller.scrollTop).toBeGreaterThan(0);
  expect(scroller.shellScrollTop).toBe(0);
  expect(scroller.shellOverflowY).toBe("hidden");

  const trigger = editor.locator('button[aria-label^="Due date:"]');
  await trigger.scrollIntoViewIfNeeded();
  await expect(trigger).toBeVisible();
  await trigger.click();
  const popup = page.locator('[data-slot="popover-content"]:visible').last();
  await expect(popup).toBeVisible();
  await waitForPositioning(popup);

  const [triggerBox, popupBox, geometry] = await Promise.all([
    trigger.boundingBox(),
    popup.boundingBox(),
    popup.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const visible = window.visualViewport;
      const styles = getComputedStyle(node);
      return {
        left: rect.left - (visible?.offsetLeft ?? 0),
        top: rect.top - (visible?.offsetTop ?? 0),
        right: (visible?.offsetLeft ?? 0) + (visible?.width ?? window.innerWidth) - rect.right,
        bottom: (visible?.offsetTop ?? 0) + (visible?.height ?? window.innerHeight) - rect.bottom,
        side: node.getAttribute("data-side"),
        shadow: styles.boxShadow,
        border: styles.border,
        overflow: styles.overflow,
      };
    }),
  ]);
  expect(triggerBox).not.toBeNull();
  expect(popupBox).not.toBeNull();
  expect(geometry.side).toMatch(/^(top|bottom|left|right)$/);
  for (const [edge, clearance] of [["left", geometry.left], ["top", geometry.top], ["right", geometry.right], ["bottom", geometry.bottom]] as const) {
    expect(clearance, `nested-scroller calendar must retain 12px ${edge} viewport clearance`).toBeGreaterThanOrEqual(MINIMUM_VIEWPORT_CLEARANCE - 0.01);
  }

  const anchorGap = geometry.side === "top"
    ? triggerBox!.y - (popupBox!.y + popupBox!.height)
    : geometry.side === "bottom"
      ? popupBox!.y - (triggerBox!.y + triggerBox!.height)
      : geometry.side === "left"
        ? triggerBox!.x - (popupBox!.x + popupBox!.width)
        : popupBox!.x - (triggerBox!.x + triggerBox!.width);
  expect(anchorGap).toBeGreaterThanOrEqual(3);
  expect(anchorGap).toBeLessThanOrEqual(5);
  expect(geometry.shadow).not.toBe("none");
  console.log(`[overlay-clearance:nested-scroll] scrollTop=${scroller.scrollTop}/${scroller.scrollHeight - scroller.clientHeight}; side=${geometry.side}; clearance=${geometry.left.toFixed(2)}/${geometry.top.toFixed(2)}/${geometry.right.toFixed(2)}/${geometry.bottom.toFixed(2)}px; anchorGap=${anchorGap.toFixed(2)}px`);
  test.info().annotations.push({
    type: "overlay-nested-scroll",
    description: `Task editor scrollTop=${scroller.scrollTop}/${scroller.scrollHeight - scroller.clientHeight}; popup side=${geometry.side}; clearance=${geometry.left.toFixed(2)}/${geometry.top.toFixed(2)}/${geometry.right.toFixed(2)}/${geometry.bottom.toFixed(2)}px; anchor gap=${anchorGap.toFixed(2)}px; shadow=${geometry.shadow}; border=${geometry.border}; overflow=${geometry.overflow}`,
  });
  await page.screenshot({ path: "test-results/overlay-clearance/mobile-task-editor-calendar-nested-scroll-dark.png", animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
});
