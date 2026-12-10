import { expect, test, type Page } from "@playwright/test";

const locales = [
  { id: "en", prefix: "", themeButton: "Choose color theme", light: "Light", dark: "Dark" },
  { id: "vi", prefix: "vi/", themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối" },
] as const;

async function setTheme(page: Page, locale: (typeof locales)[number], theme: "light" | "dark") {
  await page.getByRole("button", { name: locale.themeButton }).click();
  await page.getByRole("menuitemradio", { name: locale[theme] }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

for (const locale of locales) {
  for (const theme of ["light", "dark"] as const) {
    test(`${locale.id}/${theme}: Select keeps a balanced inset without reserving a phantom gutter`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${locale.prefix}projects/`);
      await setTheme(page, locale, theme);

      const trigger = page.locator('[data-slot="select-trigger"]').first();
      await trigger.click();
      const popup = page.locator('[data-slot="select-content"]:visible').last();
      await expect(popup).toBeVisible();
      const selected = popup.locator('[data-slot="select-item"][data-state="checked"]');
      await expect(selected).toHaveCount(1);

      const shortState = await popup.evaluate((node) => {
        const popupNode = node as HTMLElement;
        const item = popupNode.querySelector<HTMLElement>('[data-slot="select-item"][data-state="checked"]')!;
        const popupRect = popupNode.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const style = getComputedStyle(popupNode);
        return {
          gutter: style.scrollbarGutter,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          leftInset: itemRect.left - popupRect.left,
          rightInset: popupRect.right - itemRect.right,
          scrollHeight: popupNode.scrollHeight,
          clientHeight: popupNode.clientHeight,
          overflowY: style.overflowY,
        };
      });

      expect(shortState.gutter).toBe("auto");
      expect(shortState.paddingLeft).toBe("4px");
      expect(shortState.paddingRight).toBe("4px");
      expect(shortState.leftInset).toBeGreaterThanOrEqual(3.5);
      expect(shortState.rightInset).toBeGreaterThanOrEqual(3.5);
      expect(Math.abs(shortState.leftInset - shortState.rightInset)).toBeLessThanOrEqual(1);
      expect(shortState.scrollHeight).toBeLessThanOrEqual(shortState.clientHeight);
      await page.screenshot({ path: testInfo.outputPath(`${locale.id}-${theme}-select-short.png`), animations: "disabled" });

      const viewport = popup.locator("[data-radix-select-viewport]");
      await viewport.evaluate((node) => {
        const element = node as HTMLElement;
        element.style.setProperty("height", "56px", "important");
        element.style.setProperty("max-height", "56px", "important");
      });
      const overflowOwner = await viewport.evaluate((node) => {
        const owner = node as HTMLElement;
        const style = getComputedStyle(owner);
        return {
          gutter: style.scrollbarGutter,
          scrollTop: owner.scrollTop,
          scrollHeight: owner.scrollHeight,
          clientHeight: owner.clientHeight,
          overflowY: style.overflowY,
        };
      });
      expect(overflowOwner.overflowY).toBe("auto");
      expect(overflowOwner.gutter).toBe("auto");
      expect(overflowOwner.scrollHeight).toBeGreaterThan(overflowOwner.clientHeight);
      await page.keyboard.press("End");
      const finalItem = popup.locator('[data-slot="select-item"]').last();
      await expect(finalItem).toBeVisible();
      await expect(finalItem).toHaveAttribute("data-highlighted", "");
      await expect.poll(() => viewport.evaluate((node) => (node as HTMLElement).scrollTop)).toBeGreaterThan(0);
      await expect.poll(() => finalItem.evaluate((item) => {
        const itemRect = item.getBoundingClientRect();
        const viewportRect = item.closest<HTMLElement>("[data-radix-select-viewport]")!.getBoundingClientRect();
        return itemRect.bottom <= viewportRect.bottom + 0.5;
      })).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`${locale.id}-${theme}-select-overflow.png`), animations: "disabled" });
      await page.keyboard.press("Escape");
    });
  }
}
