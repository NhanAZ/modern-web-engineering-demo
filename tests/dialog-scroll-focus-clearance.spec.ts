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
