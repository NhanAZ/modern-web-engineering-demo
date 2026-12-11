import { expect, test, type Page } from "@playwright/test";

const locales = [
  { id: "en", prefix: "", themeButton: "Choose color theme", light: "Light", dark: "Dark", create: "Create task", newTask: "New task" },
  { id: "vi", prefix: "vi/", themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối", create: "Tạo công việc", newTask: "Công việc mới" },
] as const;

async function selectTheme(page: Page, locale: (typeof locales)[number], theme: "light" | "dark") {
  await page.getByRole("button", { name: locale.themeButton }).click();
  await page.getByRole("menuitemradio", { name: locale[theme] }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function openTaskEditor(page: Page, locale: (typeof locales)[number], height: number, theme: "light" | "dark") {
  await page.setViewportSize({ width: 390, height });
  await page.goto(`${locale.prefix}tasks/`);
  await selectTheme(page, locale, theme);
  await page.getByRole("button", { name: locale.newTask }).click();
  const dialog = page.locator(".task-editor-dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function settleLayout(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

async function measureDialog(page: Page) {
  return page.evaluate(() => {
    const dialog = document.querySelector<HTMLElement>(".task-editor-dialog")!;
    const body = dialog.querySelector<HTMLElement>("[data-slot='dialog-body']")!;
    const textarea = dialog.querySelector<HTMLTextAreaElement>("#task-description")!;
    const header = dialog.querySelector<HTMLElement>("[data-slot='dialog-header']")!;
    const footer = dialog.querySelector<HTMLElement>("[data-slot='dialog-footer']")!;
    const rect = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height };
    };
    return {
      dialog: {
        ...rect(dialog),
        clientHeight: dialog.clientHeight,
        clientWidth: dialog.clientWidth,
        scrollHeight: dialog.scrollHeight,
        scrollWidth: dialog.scrollWidth,
        scrollTop: dialog.scrollTop,
        overflowX: getComputedStyle(dialog).overflowX,
        overflowY: getComputedStyle(dialog).overflowY,
      },
      body: {
        ...rect(body),
        clientHeight: body.clientHeight,
        scrollHeight: body.scrollHeight,
        scrollWidth: body.scrollWidth,
        overflowX: getComputedStyle(body).overflowX,
        overflowY: getComputedStyle(body).overflowY,
        scrollTop: body.scrollTop,
      },
      header: rect(header),
      footer: rect(footer),
      textarea: {
        ...rect(textarea),
        clientHeight: textarea.clientHeight,
        scrollHeight: textarea.scrollHeight,
        maxHeight: getComputedStyle(textarea).maxHeight,
        resize: getComputedStyle(textarea).resize,
        overflowY: getComputedStyle(textarea).overflowY,
      },
      viewport: { width: innerWidth, height: innerHeight },
      page: {
        scrollX: window.scrollX,
        scrollY: window.scrollY,
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      },
    };
  });
}

for (const locale of locales) {
  test(`${locale.id}: Description growth keeps dialog actions visible and page position stable`, async ({ page }) => {
    await openTaskEditor(page, locale, 844, "light");
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      document.scrollingElement!.scrollTop = 240;
    });
    const pageScrollBefore = await page.evaluate(() => window.scrollY);
    const textarea = page.locator("#task-description");
    const initial = await textarea.boundingBox();
    expect(initial).not.toBeNull();

    const browserName = page.context().browser()?.browserType().name();
    if (browserName === "webkit") {
      await textarea.fill(Array.from({ length: 36 }, (_, index) => `Description line ${index + 1} for resize containment.`).join("\n"));
      test.info().annotations.push({ type: "native-resize", description: "WebKit verified content growth, resize capability, max size, and dialog containment; Playwright's WebKit runner did not expose an operable native resize handle for pointer-drag verification." });
    } else {
      await page.mouse.move(initial!.x + initial!.width - 8, initial!.y + initial!.height - 8);
      await page.mouse.down();
      await page.mouse.move(initial!.x + initial!.width - 8, initial!.y + initial!.height + 380, { steps: 14 });
      await page.mouse.up();
    }
    await settleLayout(page);

    const state = await measureDialog(page);
    expect(state.textarea.resize).toBe("vertical");
    expect(state.textarea.maxHeight).not.toBe("none");
    expect(state.textarea.height).toBeGreaterThan(initial!.height + 80);
    expect(state.textarea.height).toBeLessThanOrEqual(Number.parseFloat(state.textarea.maxHeight) + 1);
    expect(state.dialog.overflowY).toBe("hidden");
    expect(state.body.overflowY).toBe("auto");
    expect(state.body.scrollHeight).toBeGreaterThan(state.body.clientHeight);
    expect(state.dialog.scrollTop).toBe(0);
    expect(state.dialog.scrollWidth).toBeLessThanOrEqual(state.dialog.clientWidth + 1);
    expect(state.footer.top).toBeGreaterThanOrEqual(state.dialog.top - 1);
    expect(state.footer.bottom).toBeLessThanOrEqual(state.dialog.bottom + 1);
    expect(state.footer.height).toBeGreaterThan(0);
    expect(state.page.scrollWidth).toBeLessThanOrEqual(state.page.width + 1);

    await page.screenshot({ path: `test-results/scroll-dialog/${locale.id}-light-resized.png`, animations: "disabled" });
    const createButton = page.getByRole("button", { name: locale.create });
    await expect(createButton).toBeVisible();
    await createButton.focus();
    await expect(createButton).toBeFocused();
    await createButton.press("Enter");
    await expect(page.getByRole("alert")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".task-editor-dialog")).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(pageScrollBefore);
  });

  test(`${locale.id}: long localized task content scrolls inside the bounded dialog body`, async ({ page }) => {
    await openTaskEditor(page, locale, 520, "dark");
    const theme = "dark";
    const dialog = page.locator(".task-editor-dialog");
    const textarea = dialog.locator("#task-description");
    const longText = locale.id === "vi"
      ? "Bối cảnh dự án và tiêu chí nghiệm thu cho nhóm. ".repeat(180)
      : "Project context and acceptance notes for the team. ".repeat(180);
    await textarea.fill(longText);
    await settleLayout(page);

    let state = await measureDialog(page);
    expect(state.body.scrollHeight).toBeGreaterThan(state.body.clientHeight);
    expect(state.body.overflowY).toBe("auto");
    expect(state.dialog.scrollTop).toBe(0);
    expect(state.textarea.scrollHeight).toBeGreaterThan(state.textarea.clientHeight);
    expect(state.textarea.height).toBeLessThanOrEqual(Number.parseFloat(state.textarea.maxHeight) + 1);
    expect(state.footer.top).toBeGreaterThanOrEqual(state.dialog.top - 1);
    expect(state.footer.bottom).toBeLessThanOrEqual(state.dialog.bottom + 1);
    expect(state.textarea.width).toBeLessThanOrEqual(state.body.width + 1);
    expect(await textarea.inputValue()).toBe(longText);

    const beforeBodyScroll = state;
    expect(beforeBodyScroll.header.top).toBeGreaterThanOrEqual(beforeBodyScroll.dialog.top - 1);
    expect(beforeBodyScroll.header.top).toBeGreaterThanOrEqual(0);
    expect(beforeBodyScroll.header.bottom).toBeLessThanOrEqual(beforeBodyScroll.body.top + 1);

    const dueDate = dialog.locator(".task-editor-body .field").last().getByRole("button");
    await dueDate.focus();
    await expect(dueDate).toBeFocused();
    state = await measureDialog(page);
    expect(state.body.scrollTop).toBeGreaterThan(0);
    expect(Math.abs(state.header.top - beforeBodyScroll.header.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(state.header.bottom - beforeBodyScroll.header.bottom)).toBeLessThanOrEqual(1);
    expect(Math.abs(state.footer.bottom - beforeBodyScroll.footer.bottom)).toBeLessThanOrEqual(1);
    expect(state.header.top).toBeGreaterThanOrEqual(0);
    expect(state.footer.bottom).toBeLessThanOrEqual(state.dialog.bottom + 1);
    await page.screenshot({ path: `test-results/scroll-dialog/${locale.id}-${theme}-long-content.png`, animations: "disabled" });

    const createButton = dialog.getByRole("button", { name: locale.create });
    await createButton.focus();
    await expect(createButton).toBeFocused();
    await expect(createButton).toBeVisible();
    await createButton.click();
    await expect(page.getByRole("alert")).toBeVisible();
  });
}

test("short dialog viewport keeps all actions reachable without horizontal overflow", async ({ page }) => {
  const locale = locales[0];
  await openTaskEditor(page, locale, 420, "dark");
  await settleLayout(page);
  const state = await measureDialog(page);
  expect(state.dialog.top).toBeGreaterThanOrEqual(0);
  expect(state.dialog.bottom).toBeLessThanOrEqual(state.viewport.height);
  expect(state.dialog.overflowY).toBe("hidden");
  expect(state.body.scrollHeight).toBeGreaterThan(state.body.clientHeight);
  expect(state.dialog.scrollTop).toBe(0);
  expect(state.body.scrollWidth).toBeLessThanOrEqual(state.body.width + 1);
  await expect(page.getByRole("button", { name: locale.create })).toBeVisible();
  await page.screenshot({ path: "test-results/scroll-dialog/en-dark-short-viewport.png", animations: "disabled" });
});

for (const locale of locales) {
  test(`${locale.id}: mobile navigation and task details use bounded sheet scroll regions`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 360 });
    await page.goto(`${locale.prefix}dashboard/`);
    await selectTheme(page, locale, "dark");
    await page.locator(".mobile-nav-trigger").click();
    const navigation = page.locator('[data-slot="sidebar"][data-mobile="true"]');
    await expect(navigation).toBeVisible();
    const navigationState = await navigation.evaluate((element) => {
      const node = element as HTMLElement;
      const rect = node.getBoundingClientRect();
      const footer = node.querySelector<HTMLElement>('[data-slot="sidebar-footer"]')!;
      return { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, overflowY: getComputedStyle(node).overflowY, scrollTop: node.scrollTop, rect: { top: rect.top, bottom: rect.bottom }, footerTop: footer.getBoundingClientRect().top };
    });
    const navigationBody = navigation.locator('[data-slot="sidebar-content"]');
    const navigationBodyState = await navigationBody.evaluate((element) => {
      const node = element as HTMLElement;
      return { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, overflowY: getComputedStyle(node).overflowY };
    });
    expect(navigationState.overflowY).toBe("hidden");
    expect(navigationState.scrollTop).toBe(0);
    expect(navigationState.scrollHeight).toBeLessThanOrEqual(navigationState.clientHeight + 1);
    expect(navigationBodyState.overflowY).toBe("auto");
    expect(navigationBodyState.scrollHeight).toBeGreaterThan(navigationBodyState.clientHeight);
    await navigationBody.evaluate((element) => { (element as HTMLElement).scrollTop = (element as HTMLElement).scrollHeight; });
    await expect.poll(() => navigationBody.evaluate((element) => (element as HTMLElement).scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => navigation.locator('[data-slot="sidebar-footer"]').evaluate((element) => element.getBoundingClientRect().top)).toBeCloseTo(navigationState.footerTop, 0);
    await expect.poll(() => navigation.evaluate((element) => (element as HTMLElement).scrollTop)).toBe(0);
    const footerBounds = await navigation.locator('[data-slot="sidebar-footer"]').boundingBox();
    expect(footerBounds!.y + footerBounds!.height).toBeLessThanOrEqual(navigationState.rect.bottom + 1);
    await expect(navigation.locator(".mobile-preferences")).toBeVisible();
    await expect(navigation.locator(".account-trigger")).toBeVisible();
    await page.screenshot({ path: `test-results/scroll-dialog/${locale.id}-dark-mobile-navigation-sheet.png`, animations: "disabled" });
    await page.keyboard.press("Escape");
    await expect(navigation).toBeHidden();

    await page.goto(`${locale.prefix}tasks/`);
    await page.locator(".task-title-button").first().click();
    const sheet = page.locator(".task-details-sheet");
    await expect(sheet).toBeVisible();
    const body = sheet.locator('[data-slot="sheet-body"]');
    const footer = sheet.locator('[data-slot="sheet-footer"]');
    const sheetState = await sheet.evaluate((element) => {
      const node = element as HTMLElement;
      const rect = node.getBoundingClientRect();
      const header = node.querySelector<HTMLElement>("[data-slot='sheet-header']")!.getBoundingClientRect();
      const footerRect = node.querySelector<HTMLElement>("[data-slot='sheet-footer']")!.getBoundingClientRect();
      return {
        top: rect.top,
        bottom: rect.bottom,
        scrollTop: node.scrollTop,
        overflowY: getComputedStyle(node).overflowY,
        header: { top: header.top, bottom: header.bottom },
        footer: { top: footerRect.top, bottom: footerRect.bottom },
      };
    });
    const bodyState = await body.evaluate((element) => {
      const node = element as HTMLElement;
      return {
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        overflowY: getComputedStyle(node).overflowY,
        scrollbarWidth: getComputedStyle(node).scrollbarWidth,
      };
    });
    const scrollbarProbe = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;top:0;left:0;width:40px;height:40px;overflow:auto;scrollbar-width:thin";
      probe.append(Object.assign(document.createElement("div"), { style: "height:100px" }));
      document.body.append(probe);
      const thin = getComputedStyle(probe).scrollbarWidth;
      probe.style.scrollbarWidth = "auto";
      const automatic = getComputedStyle(probe).scrollbarWidth;
      probe.remove();
      return { thin, automatic };
    });
    const scrollbarWidthSuppressed = scrollbarProbe.thin === "none" && scrollbarProbe.automatic === "none";
    if (scrollbarWidthSuppressed) {
      test.info().annotations.push({ type: "scrollbar-rendering", description: "This engine reports computed none for both explicit thin and auto probes; native scrollbar width appearance is not verified in this runtime." });
    }
    expect(sheetState.overflowY).toBe("hidden");
    expect(sheetState.scrollTop).toBe(0);
    expect(sheetState.header.top).toBeGreaterThanOrEqual(sheetState.top - 1);
    expect(sheetState.footer.bottom).toBeLessThanOrEqual(sheetState.bottom + 1);
    expect(bodyState.overflowY).toBe("auto");
    expect(bodyState.scrollHeight).toBeGreaterThan(bodyState.clientHeight);
    expect(bodyState.scrollWidth).toBeLessThanOrEqual(bodyState.clientWidth + 1);
    expect(bodyState.scrollbarWidth === "thin" || scrollbarWidthSuppressed).toBe(true);
    expect(bodyState.clientHeight).toBeGreaterThanOrEqual(72);
    expect(await body.locator(".task-detail-grid .field").count()).toBe(4);
    await page.screenshot({ path: `test-results/scroll-dialog/${locale.id}-dark-task-detail-sheet-top.png`, animations: "disabled" });
    await body.evaluate((element) => { (element as HTMLElement).scrollTop = (element as HTMLElement).scrollHeight; });
    await expect.poll(() => body.evaluate((element) => (element as HTMLElement).scrollTop)).toBeGreaterThan(0);
    await expect(footer.getByRole("button").last()).toBeVisible();
    await page.screenshot({ path: `test-results/scroll-dialog/${locale.id}-dark-task-detail-sheet.png`, animations: "disabled" });
  });
}
