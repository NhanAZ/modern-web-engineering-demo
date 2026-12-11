import { expect, test, type Page } from "@playwright/test";

const locales = [
  { id: "en", prefix: "", themeButton: "Choose color theme", light: "Light", dark: "Dark", newTask: "New task" },
  { id: "vi", prefix: "vi/", themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối", newTask: "Công việc mới" },
] as const;

async function setTheme(page: Page, locale: (typeof locales)[number], theme: "light" | "dark") {
  await page.getByRole("button", { name: locale.themeButton }).click();
  await page.getByRole("menuitemradio", { name: locale[theme] }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function settleLayout(page: Page, stableElementSelector?: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    let stableFrames = 0;
    for (let frame = 0; frame < 20 && stableFrames < 2; frame += 1) {
      await nextFrame();
      const activeAnimations = document.getAnimations().filter((animation) => animation.playState === "running");
      if (activeAnimations.length > 0) {
        stableFrames = 0;
        await Promise.all(activeAnimations.map((animation) => animation.finished.catch(() => undefined)));
      } else {
        stableFrames += 1;
      }
    }
    await nextFrame();
  });
  if (stableElementSelector) {
    await expect.poll(() => page.locator(stableElementSelector).evaluate((element) => {
      const node = element as HTMLElement;
      return Math.abs(node.getBoundingClientRect().width - node.offsetWidth);
    })).toBeLessThan(0.5);
  }
}

for (const locale of locales) {
  for (const theme of ["light", "dark"] as const) {
    test(`${locale.id}/${theme}: long Description stays balanced and clear of the dialog scrollbars on a short viewport`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 390, height: 420 });
      await page.goto(`${locale.prefix}tasks/`);
      await setTheme(page, locale, theme);
      await page.getByRole("button", { name: locale.newTask }).click();
      await settleLayout(page, ".task-editor-dialog");

      const dialog = page.locator(".task-editor-dialog");
      const body = dialog.locator('[data-slot="dialog-body"]');
      const textarea = dialog.locator("#task-description");
      const emptyState = await textarea.boundingBox();
      expect(emptyState).not.toBeNull();
      await textarea.fill("A short description.");
      await settleLayout(page, ".task-editor-dialog");
      const shortState = await textarea.boundingBox();
      expect(shortState).not.toBeNull();
      expect(Math.abs(shortState!.height - emptyState!.height)).toBeLessThanOrEqual(1);

      await page.mouse.move(emptyState!.x + emptyState!.width - 8, emptyState!.y + emptyState!.height - 8);
      await page.mouse.down();
      await page.mouse.move(emptyState!.x + emptyState!.width - 8, emptyState!.y + emptyState!.height + 140, { steps: 8 });
      await page.mouse.up();
      await settleLayout(page, ".task-editor-dialog");
      const resizedState = await textarea.boundingBox();
      expect(resizedState).not.toBeNull();
      expect(resizedState!.height).toBeGreaterThan(shortState!.height + 10);

      const longDescription = locale.id === "vi"
        ? "Mô tả dài để kiểm tra cân bằng vùng cuộn và khả năng đọc nội dung của hộp thoại. ".repeat(48)
        : "Long description for checking scroll balance and readable dialog content. ".repeat(48);
      await textarea.fill(longDescription);
      await settleLayout(page, ".task-editor-dialog");

      const geometry = await textarea.evaluate((element) => {
        const control = element as HTMLTextAreaElement;
        const scrollport = control.closest<HTMLElement>("[data-slot='dialog-body']")!;
        const controlRect = control.getBoundingClientRect();
        const portRect = scrollport.getBoundingClientRect();
        const portLeft = portRect.left + scrollport.clientLeft;
        const portTop = portRect.top + scrollport.clientTop;
        const style = getComputedStyle(scrollport);
        const controlStyle = getComputedStyle(control);
        const footer = document.querySelector<HTMLElement>("[data-slot='dialog-footer']")!.getBoundingClientRect();
        const dialog = document.querySelector<HTMLElement>(".task-editor-dialog")!.getBoundingClientRect();
        return {
          viewportHeight: window.innerHeight,
          textareaHeight: controlRect.height,
          textareaMaxHeight: Number.parseFloat(controlStyle.maxHeight),
          textareaScrollHeight: control.scrollHeight,
          textareaClientHeight: control.clientHeight,
          textareaScrollWidth: control.scrollWidth,
          textareaClientWidth: control.clientWidth,
          bodyScrollHeight: scrollport.scrollHeight,
          bodyClientHeight: scrollport.clientHeight,
          bodyScrollTop: scrollport.scrollTop,
          bodyOverflowY: style.overflowY,
          bodyGutter: style.scrollbarGutter,
          bodyPaddingRight: Number.parseFloat(style.paddingRight),
          rightClearance: portLeft + scrollport.clientWidth - controlRect.right,
          bottomClearance: portTop + scrollport.clientHeight - controlRect.bottom,
          focusPaint: controlStyle.boxShadow !== "none" || controlStyle.outlineStyle !== "none",
          footerTopClearance: footer.top - dialog.top,
          footerBottomClearance: dialog.bottom - footer.bottom,
          footerVisible: footer.top >= dialog.top - 1 && footer.bottom <= dialog.bottom + 1,
          horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });

      expect(geometry.bodyOverflowY).toBe("auto");
      expect(geometry.bodyScrollHeight).toBeGreaterThan(geometry.bodyClientHeight);
      expect(geometry.bodyGutter).toBe("stable");
      expect(geometry.textareaHeight).toBeLessThanOrEqual(geometry.bodyClientHeight * 0.55);
      expect(geometry.textareaMaxHeight).toBeLessThanOrEqual(Math.min(geometry.viewportHeight * 0.24, 192) + 1);
      expect(geometry.textareaScrollHeight).toBeGreaterThan(geometry.textareaClientHeight);
      expect(geometry.textareaScrollWidth).toBeLessThanOrEqual(geometry.textareaClientWidth + 1);
      expect(geometry.focusPaint).toBe(true);
      expect(geometry.bodyPaddingRight).toBeGreaterThanOrEqual(8);
      expect(geometry.rightClearance).toBeGreaterThanOrEqual(7);
      expect(geometry.bottomClearance).toBeGreaterThanOrEqual(7);
      expect(geometry.footerVisible, JSON.stringify(geometry)).toBe(true);
      expect(geometry.horizontalOverflow).toBe(false);
      await page.screenshot({ path: testInfo.outputPath(`${locale.id}-${theme}-short-viewport-long-description.png`), animations: "disabled" });

      await textarea.press("Control+End");
      expect(await textarea.evaluate((element) => (element as HTMLTextAreaElement).selectionEnd)).toBe(longDescription.length);
      await textarea.evaluate((element) => { (element as HTMLTextAreaElement).scrollTop = 0; });
      await body.evaluate((element) => { (element as HTMLElement).scrollTop = 0; });
      const textAreaBox = await textarea.boundingBox();
      expect(textAreaBox).not.toBeNull();
      await page.mouse.move(textAreaBox!.x + textAreaBox!.width / 2, textAreaBox!.y + textAreaBox!.height / 2);
      await page.mouse.wheel(0, 120);
      await expect.poll(() => textarea.evaluate((element) => (element as HTMLTextAreaElement).scrollTop)).toBeGreaterThan(0);
      expect(await body.evaluate((element) => (element as HTMLElement).scrollTop)).toBe(0);

      await textarea.evaluate((element) => {
        const control = element as HTMLTextAreaElement;
        control.scrollTop = control.scrollHeight;
      });
      await page.mouse.wheel(0, 120);
      await expect.poll(() => body.evaluate((element) => (element as HTMLElement).scrollTop)).toBeGreaterThan(0);
      const bodyAtEnd = await body.evaluate((element) => {
        const node = element as HTMLElement;
        node.scrollTop = node.scrollHeight;
        return { scrollTop: node.scrollTop, maxScrollTop: node.scrollHeight - node.clientHeight };
      });
      await page.mouse.wheel(0, 160);
      const bodyScrollAtEnd = await body.evaluate((element) => (element as HTMLElement).scrollTop);
      expect(Math.abs(bodyScrollAtEnd - bodyAtEnd.maxScrollTop)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      const unbrokenText = "x".repeat(1800);
      await textarea.fill(unbrokenText);
      await settleLayout(page, ".task-editor-dialog");
      const unbrokenState = await textarea.evaluate((element) => {
        const node = element as HTMLTextAreaElement;
        return { scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight };
      });
      expect(unbrokenState.scrollWidth).toBeLessThanOrEqual(unbrokenState.clientWidth + 1);
      expect(unbrokenState.scrollHeight).toBeGreaterThan(unbrokenState.clientHeight);
      expect(await textarea.inputValue()).toBe(unbrokenText);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });

    test(`${locale.id}/${theme}: focused controls stay inside the scrollable task dialog paint bounds`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${locale.prefix}tasks/`);
      await setTheme(page, locale, theme);
      await page.getByRole("button", { name: locale.newTask }).click();
      await settleLayout(page, ".task-editor-dialog");
      const dialog = page.locator(".task-editor-dialog");
      const body = dialog.locator('[data-slot="dialog-body"]');
      const title = dialog.locator("#task-title");
      const textarea = dialog.locator("#task-description");
      const shortState = await title.evaluate((node) => ({
        width: node.getBoundingClientRect().width,
        gutter: getComputedStyle(node.closest<HTMLElement>("[data-slot='dialog-body']")!).scrollbarGutter,
        bodyScrollHeight: node.closest<HTMLElement>("[data-slot='dialog-body']")!.scrollHeight,
        bodyClientHeight: node.closest<HTMLElement>("[data-slot='dialog-body']")!.clientHeight,
      }));
      expect(shortState.gutter).toBe("stable");
      expect(shortState.bodyScrollHeight).toBeLessThanOrEqual(shortState.bodyClientHeight);
      const longDescription = locale.id === "vi"
        ? "Mô tả ngắn để kiểm tra cuộn.\n".repeat(120)
        : "Short line to check scrolling.\n".repeat(120);
      await textarea.fill(longDescription);
      await settleLayout(page);
      await expect.poll(() => body.evaluate((node) => (node as HTMLElement).scrollHeight > (node as HTMLElement).clientHeight)).toBe(true);

      const measure = async (control: typeof title) => control.evaluate((element) => {
        const node = element as HTMLElement;
        const scrollport = node.closest<HTMLElement>("[data-slot='dialog-body']")!;
        const controlRect = node.getBoundingClientRect();
        const portRect = scrollport.getBoundingClientRect();
        const style = getComputedStyle(scrollport);
        const portLeft = portRect.left + scrollport.clientLeft;
        const portTop = portRect.top + scrollport.clientTop;
        const portRight = portLeft + scrollport.clientWidth;
        const portBottom = portTop + scrollport.clientHeight;
        const controlStyle = getComputedStyle(node);
        return {
          gutter: style.scrollbarGutter,
          paddingTop: Number.parseFloat(style.paddingTop),
          paddingRight: Number.parseFloat(style.paddingRight),
          paddingBottom: Number.parseFloat(style.paddingBottom),
          paddingLeft: Number.parseFloat(style.paddingLeft),
          leftClearance: controlRect.left - portLeft,
          rightClearance: portRight - controlRect.right,
          topClearance: controlRect.top - portTop,
          bottomClearance: portBottom - controlRect.bottom,
          focused: node.matches(":focus-visible"),
          focusPaint: controlStyle.boxShadow !== "none" || controlStyle.outlineStyle !== "none",
          controlWidth: controlRect.width,
          scrollHeight: scrollport.scrollHeight,
          clientHeight: scrollport.clientHeight,
        };
      });

      await title.focus();
      const titleGeometry = await measure(title);
      expect(titleGeometry.focused).toBe(true);
      expect(titleGeometry.focusPaint).toBe(true);
      expect(titleGeometry.paddingTop).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.paddingRight).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.paddingBottom).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.paddingLeft).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.leftClearance).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.rightClearance).toBeGreaterThanOrEqual(4);
      expect(titleGeometry.topClearance).toBeGreaterThanOrEqual(4);
      expect(Math.abs(titleGeometry.controlWidth - shortState.width)).toBeLessThanOrEqual(1);
      const contentAxes = await dialog.evaluate((node) => {
        const dialogNode = node as HTMLElement;
        const input = dialogNode.querySelector<HTMLElement>("#task-title")!.getBoundingClientRect();
        const heading = dialogNode.querySelector<HTMLElement>("[data-slot='dialog-title']")!.getBoundingClientRect();
        const footerAction = dialogNode.querySelector<HTMLElement>("[data-slot='dialog-footer'] button[type='submit']")!.getBoundingClientRect();
        const body = dialogNode.querySelector<HTMLElement>("[data-slot='dialog-body']")!;
        const style = getComputedStyle(body);
        const nativeGutter = body.offsetWidth - body.clientWidth - Number.parseFloat(style.borderLeftWidth) - Number.parseFloat(style.borderRightWidth);
        return { inputLeft: input.left, titleLeft: heading.left, inputRight: input.right, actionRight: footerAction.right, nativeGutter };
      });
      expect(Math.abs(contentAxes.inputLeft - contentAxes.titleLeft)).toBeLessThanOrEqual(1);
      expect(contentAxes.actionRight).toBeGreaterThanOrEqual(contentAxes.inputRight);
      expect(Math.abs(contentAxes.actionRight - contentAxes.inputRight - contentAxes.nativeGutter)).toBeLessThanOrEqual(1);

      await textarea.focus();
      const textareaGeometry = await measure(textarea);
      expect(textareaGeometry.focused).toBe(true);
      expect(textareaGeometry.focusPaint).toBe(true);
      expect(textareaGeometry.leftClearance).toBeGreaterThanOrEqual(4);
      expect(textareaGeometry.rightClearance).toBeGreaterThanOrEqual(4);
      expect(textareaGeometry.scrollHeight).toBeGreaterThan(textareaGeometry.clientHeight);
      expect(textareaGeometry.gutter).toBe("stable");
      await page.screenshot({ path: testInfo.outputPath(`${locale.id}-${theme}-dialog-focused-textarea.png`), animations: "disabled" });

      const lastControl = body.locator("button").last();
      await lastControl.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      const lastGeometry = await measure(lastControl);
      expect(lastGeometry.focused).toBe(true);
      expect(lastGeometry.focusPaint).toBe(true);
      expect(lastGeometry.bottomClearance).toBeGreaterThanOrEqual(4);
      expect(lastGeometry.scrollHeight).toBeGreaterThan(lastGeometry.clientHeight);
      expect(await page.getByRole("button", { name: locale.id === "vi" ? "Tạo công việc" : "Create task" }).isVisible()).toBe(true);
    });
  }
}
