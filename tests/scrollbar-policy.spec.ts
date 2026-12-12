import { expect, test, type Locator, type Page } from "@playwright/test";

const locales = [
  { id: "en", prefix: "", themeButton: "Choose color theme", light: "Light", dark: "Dark" },
  { id: "vi", prefix: "vi/", themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối" },
] as const;

async function selectTheme(page: Page, locale: (typeof locales)[number], theme: "light" | "dark") {
  await page.getByRole("button", { name: locale.themeButton }).click();
  await page.getByRole("menuitemradio", { name: locale[theme] }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function expectAutomaticGutter(locator: Locator, owner: string) {
  await expect.poll(() => locator.evaluate((element) => getComputedStyle(element).scrollbarGutter), owner).toBe("auto");
}

for (const locale of locales) {
  test(`${locale.id}: root and nested scroll owners use theme-aware native scrollbars`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 720 });
    await page.goto(`${locale.prefix}projects/`);
    const themeColors = new Set<string>();
    let widthSuppressedByEngine = false;

    for (const theme of ["light", "dark"] as const) {
      await selectTheme(page, locale, theme);
      const rootStyle = await page.evaluate(() => {
        const root = document.documentElement;
        const style = getComputedStyle(root);
        return {
          width: style.scrollbarWidth,
          color: style.scrollbarColor,
          gutter: style.scrollbarGutter,
          thumbToken: style.getPropertyValue("--scrollbar-thumb").trim(),
          pageScrollHeight: document.scrollingElement!.scrollHeight,
          pageClientHeight: document.scrollingElement!.clientHeight,
          pageScrollWidth: document.scrollingElement!.scrollWidth,
          pageClientWidth: document.scrollingElement!.clientWidth,
          probeWidths: (() => {
            const probe = document.createElement("div");
            probe.style.cssText = "position:fixed;top:0;left:0;width:40px;height:40px;overflow:auto;scrollbar-width:thin";
            probe.append(Object.assign(document.createElement("div"), { style: "height:100px" }));
            document.body.append(probe);
            const thin = getComputedStyle(probe).scrollbarWidth;
            probe.style.scrollbarWidth = "auto";
            const automatic = getComputedStyle(probe).scrollbarWidth;
            probe.remove();
            return { thin, automatic };
          })(),
          pseudoThumbColor: getComputedStyle(root, "::-webkit-scrollbar-thumb").backgroundColor,
          supportsScrollbarColor: CSS.supports("scrollbar-color: red blue"),
        };
      });
      const engineSuppressesWidth = rootStyle.probeWidths.thin === "none" && rootStyle.probeWidths.automatic === "none";
      widthSuppressedByEngine = engineSuppressesWidth;
      if (engineSuppressesWidth) {
        test.info().annotations.push({ type: "scrollbar-rendering", description: "Firefox automation reports computed none for both explicit thin and auto probes; native scrollbar width appearance is not verified in this runtime." });
      }
      expect(rootStyle.width === "thin" || engineSuppressesWidth).toBe(true);
      expect(rootStyle.supportsScrollbarColor ? rootStyle.color : rootStyle.pseudoThumbColor).not.toBe("");
      if (rootStyle.supportsScrollbarColor) expect(rootStyle.color).not.toBe("auto");
      else expect(rootStyle.pseudoThumbColor).not.toBe("rgba(0, 0, 0, 0)");
      expect(rootStyle.gutter).toBe("stable");
      expect(rootStyle.thumbToken).not.toBe("");
      expect(rootStyle.pageScrollHeight).toBeGreaterThan(rootStyle.pageClientHeight);
      expect(rootStyle.pageScrollWidth).toBeLessThanOrEqual(rootStyle.pageClientWidth + 1);
      themeColors.add(rootStyle.supportsScrollbarColor ? rootStyle.color : rootStyle.pseudoThumbColor);
      await page.screenshot({ path: `test-results/scrollbars/${locale.id}-${theme}-projects.png`, fullPage: true, animations: "disabled" });
    }
    expect(themeColors.size).toBe(2);

    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`${locale.prefix}projects/`);
    const table = page.locator('.project-table-wrap [data-slot="table-container"]');
    await expect(table).toBeVisible();
    const tableState = await table.evaluate((element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      return {
        width: style.scrollbarWidth,
        color: style.scrollbarColor,
        pseudoThumbColor: getComputedStyle(node, "::-webkit-scrollbar-thumb").backgroundColor,
        supportsScrollbarColor: CSS.supports("scrollbar-color: red blue"),
        overflowX: style.overflowX,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        scrollLeft: node.scrollLeft,
      };
    });
    expect(tableState.width === "thin" || tableState.width === "none" && widthSuppressedByEngine).toBe(true);
    expect(tableState.supportsScrollbarColor ? tableState.color : tableState.pseudoThumbColor).not.toBe("");
    if (tableState.supportsScrollbarColor) expect(tableState.color).not.toBe("auto");
    expect(tableState.overflowX).toBe("auto");
    expect(tableState.scrollWidth).toBeGreaterThan(tableState.clientWidth);
    await table.evaluate((element) => { (element as HTMLElement).scrollLeft = (element as HTMLElement).scrollWidth; });
    await expect.poll(() => table.evaluate((element) => (element as HTMLElement).scrollLeft)).toBeGreaterThan(0);
    const tableParent = await page.locator(".project-table-wrap").evaluate((element) => {
      const node = element as HTMLElement;
      return {
        overflowX: getComputedStyle(node).overflowX,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      };
    });
    expect(tableParent.overflowX).toBe("visible");
    expect(tableParent.scrollWidth).toBeLessThanOrEqual(tableParent.clientWidth + 1);

    await page.getByRole("combobox").first().click();
    const selectContent = page.locator('[data-slot="select-content"]:visible').last();
    await expect(selectContent).toBeVisible();
    const selectState = await selectContent.evaluate((element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      return {
        width: style.scrollbarWidth,
        color: style.scrollbarColor,
        pseudoThumbColor: getComputedStyle(node, "::-webkit-scrollbar-thumb").backgroundColor,
        supportsScrollbarColor: CSS.supports("scrollbar-color: red blue"),
        gutter: style.scrollbarGutter,
        overflowY: style.overflowY,
      };
    });
    expect(selectState.width === "thin" || selectState.width === "none" && widthSuppressedByEngine).toBe(true);
    expect(selectState.supportsScrollbarColor ? selectState.color : selectState.pseudoThumbColor).not.toBe("");
    if (selectState.supportsScrollbarColor) expect(selectState.color).not.toBe("auto");
    expect(selectState.gutter).toBe("auto");
    expect(selectState.overflowY).toBe("auto");
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${locale.prefix}projects/`);
    await page.locator('.project-table-wrap button[aria-haspopup="menu"]').first().click();
    const actionMenu = page.locator('[data-slot="dropdown-menu-content"]:visible').last();
    await expect(actionMenu).toBeVisible();
    const menuState = await actionMenu.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        width: style.scrollbarWidth,
        color: style.scrollbarColor,
        pseudoThumbColor: getComputedStyle(element, "::-webkit-scrollbar-thumb").backgroundColor,
        supportsScrollbarColor: CSS.supports("scrollbar-color: red blue"),
        gutter: style.scrollbarGutter,
        overflowY: style.overflowY,
      };
    });
    expect(menuState.width === "thin" || menuState.width === "none" && widthSuppressedByEngine).toBe(true);
    expect(menuState.supportsScrollbarColor ? menuState.color : menuState.pseudoThumbColor).not.toBe("");
    if (menuState.supportsScrollbarColor) expect(menuState.color).not.toBe("auto");
    expect(menuState.gutter).toBe("auto");
    expect(menuState.overflowY).toBe("auto");
    await page.keyboard.press("Escape");

    await page.keyboard.press("Control+k");
    const commandList = page.locator('[data-slot="command-list"]');
    await expect(commandList).toBeVisible();
    await commandList.evaluate((element) => {
      const node = element as HTMLElement;
      node.style.setProperty("max-height", "72px");
    });
    const commandState = await commandList.evaluate((element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      return {
        width: style.scrollbarWidth,
        color: style.scrollbarColor,
        pseudoThumbColor: getComputedStyle(node, "::-webkit-scrollbar-thumb").backgroundColor,
        supportsScrollbarColor: CSS.supports("scrollbar-color: red blue"),
        overflowY: style.overflowY,
        gutter: style.scrollbarGutter,
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight,
        hiddenUtility: node.classList.contains("no-scrollbar"),
      };
    });
    expect(commandState.width === "thin" || commandState.width === "none" && widthSuppressedByEngine).toBe(true);
    expect(commandState.supportsScrollbarColor ? commandState.color : commandState.pseudoThumbColor).not.toBe("");
    if (commandState.supportsScrollbarColor) expect(commandState.color).not.toBe("auto");
    expect(commandState.overflowY).toBe("auto");
    expect(commandState.gutter).toBe("auto");
    expect(commandState.scrollHeight).toBeGreaterThan(commandState.clientHeight);
    expect(commandState.hiddenUtility).toBe(false);
    await commandList.evaluate((element) => { (element as HTMLElement).scrollTop = (element as HTMLElement).scrollHeight; });
    await expect.poll(() => commandList.evaluate((element) => (element as HTMLElement).scrollTop)).toBeGreaterThan(0);
    expect(await page.locator(".no-scrollbar").count()).toBe(0);
    test.info().annotations.push({ type: "sidebar-scroll-owner", description: "The shadcn Sidebar owns navigation scrolling; the Command list independently owns its own scroll region." });
    await page.screenshot({ path: `test-results/scrollbars/${locale.id}-command-scroll-owner.png`, animations: "disabled" });
  });
}

test("document scrolling remains available to wheel, keyboard, and native scrollbar dragging", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto("projects/");
  await page.mouse.wheel(0, 500);
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator("h1").click({ force: true });
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(0);

  const metrics = await page.evaluate(() => ({
    viewportWidth: innerWidth,
    clientWidth: document.documentElement.clientWidth,
    initialTop: document.scrollingElement!.scrollTop,
  }));
  const classicScrollbarWidth = metrics.viewportWidth - metrics.clientWidth;
  if (classicScrollbarWidth > 0) {
    await page.evaluate(() => { document.scrollingElement!.scrollTop = 0; });
    const scrollbarX = metrics.viewportWidth - Math.max(2, classicScrollbarWidth / 2);
    await page.mouse.move(scrollbarX, 12);
    await page.mouse.down();
    await page.mouse.move(scrollbarX, 220, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).not.toBe(metrics.initialTop);
  } else {
    test.info().annotations.push({ type: "native-scrollbar-drag", description: "Overlay scrollbar engine; no separate classic track or thumb is exposed for pointer-drag verification." });
  }
});

test("only the measured task editor reserves a nested gutter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("projects/");
  await expectAutomaticGutter(page.locator(".project-table-wrap [data-slot='table-container']"), "project table");

  await page.locator('[data-slot="select-trigger"]').first().click();
  await expectAutomaticGutter(page.locator('[data-slot="select-content"]:visible').last(), "Select popup surface");
  await expectAutomaticGutter(page.locator("[data-radix-select-viewport]"), "Select choice viewport");
  await page.keyboard.press("Escape");

  await page.locator('.project-table-wrap button[aria-haspopup="menu"]').first().click();
  await expectAutomaticGutter(page.locator('[data-slot="dropdown-menu-content"]:visible').last(), "project action menu");
  await page.keyboard.press("Escape");

  await page.keyboard.press("Control+k");
  await expectAutomaticGutter(page.locator('[data-slot="command-list"]'), "Command list");
  await page.keyboard.press("Escape");

  await page.goto("tasks/");
  await page.getByRole("button", { name: "New task" }).click();
  await expect.poll(() => page.locator('[data-slot="dialog-body"]').evaluate((element) => getComputedStyle(element).scrollbarGutter), "task editor body").toBe("stable");
  await expectAutomaticGutter(page.locator("#task-description"), "task description control");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^Open task / }).first().click();
  await expectAutomaticGutter(page.locator(".task-details-body"), "task detail Sheet body");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("projects/");
  await page.locator(".mobile-nav-trigger").click();
  await expectAutomaticGutter(page.locator('[data-slot="sidebar-content"]'), "mobile navigation Sidebar content");
  await expectAutomaticGutter(page.locator('[data-slot="sidebar"][data-mobile="true"]:visible'), "mobile navigation Sidebar surface");

  const rootGutter = await page.locator("html").evaluate((element) => getComputedStyle(element).scrollbarGutter);
  expect(rootGutter).toBe("stable");
});

test("touch scrolling remains available at mobile DPR 2", async ({ browser }) => {
  if (browser.browserType().name() !== "chromium") {
    test.skip(true, "Touch drag is exercised with Chromium CDP; WebKit and Firefox use separate native input stacks.");
  }
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173/modern-web-engineering-demo/",
    viewport: { width: 390, height: 600 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("projects/");
    const protocol = await context.newCDPSession(page);
    await protocol.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    await page.evaluate(() => { document.scrollingElement!.scrollTop = 0; });
    const before = await page.evaluate(() => ({
      top: document.scrollingElement!.scrollTop,
      height: document.scrollingElement!.scrollHeight,
      clientHeight: document.scrollingElement!.clientHeight,
    }));
    expect(before.height).toBeGreaterThan(before.clientHeight);
    await protocol.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 330, y: 520, id: 0 }] });
    await protocol.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 330, y: 220, id: 0 }] });
    await protocol.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(before.top);
  } finally {
    await context.close();
  }
});

test("task dialog remains contained at 125% page scale and DPR 2", async ({ browser }) => {
  if (browser.browserType().name() !== "chromium") {
    test.skip(true, "125% page scale is emulated through Chromium CDP; other engines retain short-viewport coverage.");
  }
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173/modern-web-engineering-demo/",
    viewport: { width: 390, height: 520 },
    deviceScaleFactor: 2,
  });
  try {
    const page = await context.newPage();
    await page.goto("tasks/");
    await page.getByRole("button", { name: "New task" }).click();
    const dialog = page.locator(".task-editor-dialog");
    const textarea = dialog.locator("#task-description");
    await textarea.fill("Description for a task that must remain reachable while zoomed.\n".repeat(36));
    const protocol = await context.newCDPSession(page);
    await protocol.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.25 });
    await expect.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(1.25, 2);
    await expect(page.getByRole("button", { name: "Create task" })).toBeVisible();
    const state = await page.evaluate(() => {
      const dialogNode = document.querySelector<HTMLElement>(".task-editor-dialog")!;
      const body = dialogNode.querySelector<HTMLElement>("[data-slot='dialog-body']")!;
      const footer = dialogNode.querySelector<HTMLElement>("[data-slot='dialog-footer']")!;
      return {
        dialogTop: dialogNode.getBoundingClientRect().top,
        dialogBottom: dialogNode.getBoundingClientRect().bottom,
        footerTop: footer.getBoundingClientRect().top,
        footerBottom: footer.getBoundingClientRect().bottom,
        bodyScrollHeight: body.scrollHeight,
        bodyClientHeight: body.clientHeight,
        bodyOverflowY: getComputedStyle(body).overflowY,
        pageWidth: document.documentElement.clientWidth,
        pageScrollWidth: document.documentElement.scrollWidth,
        dpr: devicePixelRatio,
      };
    });
    expect(state.dpr).toBe(2);
    expect(state.dialogTop).toBeGreaterThanOrEqual(0);
    expect(state.footerTop).toBeGreaterThanOrEqual(state.dialogTop);
    // Permit only floating-point geometry noise; this is 0.01 CSS px (< 0.02 device px at DPR 2).
    expect(state.footerBottom).toBeLessThanOrEqual(state.dialogBottom + 0.01);
    expect(state.bodyOverflowY).toBe("auto");
    expect(state.bodyScrollHeight).toBeGreaterThan(state.bodyClientHeight);
    expect(state.pageScrollWidth).toBeLessThanOrEqual(state.pageWidth + 1);
  } finally {
    await context.close();
  }
});

test("modal scroll locking does not shift the document scrollbar gutter or workspace bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto("projects/");
  const before = await page.evaluate(() => {
    const rect = document.querySelector<HTMLElement>(".workspace-topbar")!.getBoundingClientRect();
    return { left: rect.left, width: rect.width, clientWidth: document.documentElement.clientWidth };
  });
  await page.getByRole("button", { name: "New project" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const during = await page.evaluate(() => {
    const rect = document.querySelector<HTMLElement>(".workspace-topbar")!.getBoundingClientRect();
    return { left: rect.left, width: rect.width, clientWidth: document.documentElement.clientWidth };
  });
  expect(Math.abs(during.left - before.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(during.width - before.width)).toBeLessThanOrEqual(1);
  expect(during.clientWidth).toBe(before.clientWidth);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
