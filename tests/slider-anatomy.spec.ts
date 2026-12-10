import { expect, test, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const localeControls = {
  en: { themeButton: "Choose color theme", preferences: "Preferences", light: "Light", dark: "Dark" },
  vi: { themeButton: "Chọn giao diện màu", preferences: "Tùy chọn", light: "Sáng", dark: "Tối" },
} as const;

async function openPage(page: Page, locale: Locale, theme: Theme, route = "settings/") {
  const localizedRoute = locale === "vi" ? `vi/${route}` : route;
  await page.goto(localizedRoute);
  const copy = localeControls[locale];
  await page.getByRole("button", { name: copy.themeButton }).click();
  await page.getByRole("menuitemradio", { name: theme === "Light" ? copy.light : copy.dark }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  if (route === "settings/") await page.getByRole("tab", { name: copy.preferences }).click();
}

async function getScaleCenters(page: Page) {
  return page.locator(".density-scale").evaluate((scale) => {
    const root = scale.querySelector<HTMLElement>('[data-slot="slider"]')!;
    const track = root.querySelector<HTMLElement>('[data-slot="slider-track"]')!;
    const thumb = root.querySelector<HTMLElement>('[data-slot="slider-thumb"]')!;
    const trackRect = track.getBoundingClientRect();
    const thumbRect = thumb.getBoundingClientRect();
    const labels = Array.from(scale.querySelectorAll<HTMLElement>(".density-labels > span"));
    const textCenters = labels.map((label) => {
      const range = document.createRange();
      range.selectNodeContents(label);
      const rect = range.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
    return {
      track: { left: trackRect.left, center: trackRect.left + trackRect.width / 2, right: trackRect.right, width: trackRect.width },
      thumbWidth: thumbRect.width,
      thumbCenter: thumbRect.left + thumbRect.width / 2,
      textCenters,
      labelsInsideScale: labels.every((label) => {
        const range = document.createRange();
        range.selectNodeContents(label);
        const rect = range.getBoundingClientRect();
        const bounds = scale.getBoundingClientRect();
        return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1;
      }),
    };
  });
}

test("Slider anatomy, paint contrast, and scale-label anchors hold across themes, locales, and viewports", async ({ browser }) => {
  test.setTimeout(90_000);
  const viewports = [
    { name: "desktop", width: 1440, height: 1000, dpr: 1 },
    { name: "tablet", width: 768, height: 900, dpr: 1 },
    { name: "mobile", width: 390, height: 844, dpr: 2 },
  ] as const;

  for (const locale of ["en", "vi"] as const) {
    for (const theme of ["Light", "Dark"] as const) {
      for (const viewport of viewports) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          deviceScaleFactor: viewport.dpr,
        });
        const page = await context.newPage();
        await openPage(page, locale, theme);

        const slider = page.getByRole("slider", { name: /density|mật độ/i });
        const scale = page.locator(".density-scale");
        const root = scale.locator('[data-slot="slider"]');
        const track = root.locator('[data-slot="slider-track"]');
        const range = root.locator('[data-slot="slider-range"]');
        const thumb = root.locator('[data-slot="slider-thumb"]');
        await expect(slider).toBeVisible();
        await expect(track).toBeVisible();
        await expect(range).toBeVisible();
        await expect(thumb).toBeVisible();
        await expect(scale.locator(".density-labels > span")).toHaveCount(3);
        await expect(slider).toHaveAttribute("aria-describedby", "density-scale-labels");

        await slider.focus();
        await page.keyboard.press("Home");
        await expect(slider).toHaveAttribute("aria-valuenow", "30");
        let centers = await getScaleCenters(page);
        expect(Math.abs(centers.thumbCenter - (centers.track.left + centers.thumbWidth / 2)), `${locale}/${theme}/${viewport.name}: minimum thumb anchor`).toBeLessThanOrEqual(1);
        expect(Math.abs(centers.thumbCenter - centers.textCenters[0]), `${locale}/${theme}/${viewport.name}: minimum label alignment`).toBeLessThanOrEqual(1);

        for (let value = 31; value <= 50; value++) await page.keyboard.press("ArrowRight");
        await expect(slider).toHaveAttribute("aria-valuenow", "50");
        centers = await getScaleCenters(page);
        expect(Math.abs(centers.thumbCenter - centers.track.center), `${locale}/${theme}/${viewport.name}: midpoint thumb anchor`).toBeLessThanOrEqual(1);
        expect(Math.abs(centers.thumbCenter - centers.textCenters[1]), `${locale}/${theme}/${viewport.name}: midpoint label alignment`).toBeLessThanOrEqual(1);
        expect(centers.track.width, `${locale}/${theme}/${viewport.name}: usable track width`).toBeGreaterThan(150);
        expect(centers.labelsInsideScale, `${locale}/${theme}/${viewport.name}: endpoint labels stay within their content inset`).toBe(true);

        const anatomy = await page.evaluate(() => {
          const root = document.querySelector<HTMLElement>('.density-scale [data-slot="slider"]')!;
          const track = root.querySelector<HTMLElement>('[data-slot="slider-track"]')!;
          const range = root.querySelector<HTMLElement>('[data-slot="slider-range"]')!;
          const thumb = root.querySelector<HTMLElement>('[data-slot="slider-thumb"]')!;
          const labels = Array.from(document.querySelectorAll<HTMLElement>('.density-labels > span'));
          const surface = root.closest<HTMLElement>(".settings-section")!;
          const rect = (element: Element) => {
            const box = element.getBoundingClientRect();
            return { width: box.width, height: box.height };
          };
          const style = (element: Element) => {
            const value = getComputedStyle(element);
            return { display: value.display, visibility: value.visibility, opacity: Number(value.opacity), background: value.backgroundColor, color: value.color, border: value.borderColor, shadow: value.boxShadow };
          };
          const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          const rgba = (value: string) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = value;
            context.fillRect(0, 0, 1, 1);
            return Array.from(context.getImageData(0, 0, 1, 1).data);
          };
          const blend = (top: number[], bottom: number[]) => {
            const alpha = top[3] / 255;
            return [0, 1, 2].map((index) => top[index] * alpha + bottom[index] * (1 - alpha)).concat(255);
          };
          const compositeBackground = (element: Element) => {
            const ancestors: Element[] = [];
            for (let node: Element | null = element; node; node = node.parentElement) ancestors.unshift(node);
            let color = [255, 255, 255, 255];
            for (const node of ancestors) color = blend(rgba(getComputedStyle(node).backgroundColor), color);
            return color;
          };
          const luminance = (color: number[]) => {
            const channel = (value: number) => {
              const srgb = value / 255;
              return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
          };
          const contrast = (foreground: number[], background: number[]) => {
            const top = luminance(foreground);
            const bottom = luminance(background);
            return (Math.max(top, bottom) + 0.05) / (Math.min(top, bottom) + 0.05);
          };
          const trackPaint = rgba(style(track).background);
          const rangePaint = rgba(style(range).background);
          const thumbPaint = rgba(style(thumb).background);
          const thumbBorderPaint = rgba(style(thumb).border);
          const surfacePaint = compositeBackground(surface);
          const trackRect = rect(track);
          const thumbRect = rect(thumb);
          const rangeRect = rect(range);
          return {
            track: { ...rect(track), ...style(track) },
            range: { ...rect(range), ...style(range) },
            thumb: { ...rect(thumb), ...style(thumb) },
            labels: labels.map((label) => ({ ...rect(label), ...style(label) })),
            labelContrasts: labels.map((label) => contrast(rgba(getComputedStyle(label).color), surfacePaint)),
            trackContrast: contrast(trackPaint, surfacePaint),
            rangeContrast: contrast(rangePaint, trackPaint),
            thumbTrackContrast: contrast(thumbPaint, trackPaint),
            thumbRangeContrast: contrast(thumbPaint, rangePaint),
            thumbBorderContrast: contrast(thumbBorderPaint, trackPaint),
            centered: Math.abs(trackRect.height / 2 + track.getBoundingClientRect().top - (thumb.getBoundingClientRect().top + thumbRect.height / 2)),
            rangeTrackDelta: Math.abs(trackRect.height - rangeRect.height),
          };
        });

        for (const [name, part] of Object.entries({ track: anatomy.track, range: anatomy.range, thumb: anatomy.thumb })) {
          expect(part.width, `${locale}/${theme}/${viewport.name}: ${name} width`).toBeGreaterThan(0);
          expect(part.height, `${locale}/${theme}/${viewport.name}: ${name} height`).toBeGreaterThan(0);
          expect(part.display, `${locale}/${theme}/${viewport.name}: ${name} display`).not.toBe("none");
          expect(part.visibility, `${locale}/${theme}/${viewport.name}: ${name} visibility`).toBe("visible");
          expect(part.opacity, `${locale}/${theme}/${viewport.name}: ${name} opacity`).toBeGreaterThan(0);
          expect(part.background, `${locale}/${theme}/${viewport.name}: ${name} paint`).not.toBe("rgba(0, 0, 0, 0)");
        }
        expect(anatomy.track.height, `${locale}/${theme}/${viewport.name}: track height`).toBe(6);
        expect(anatomy.rangeTrackDelta, `${locale}/${theme}/${viewport.name}: range fills the track height`).toBe(0);
        expect(anatomy.thumb.width, `${locale}/${theme}/${viewport.name}: thumb diameter`).toBe(16);
        expect(anatomy.thumb.height, `${locale}/${theme}/${viewport.name}: thumb diameter`).toBe(16);
        expect(anatomy.centered, `${locale}/${theme}/${viewport.name}: thumb is centered on track`).toBeLessThanOrEqual(1);
        expect(anatomy.trackContrast, `${locale}/${theme}/${viewport.name}: track contrast`).toBeGreaterThanOrEqual(4.5);
        expect(anatomy.rangeContrast, `${locale}/${theme}/${viewport.name}: selected range contrast`).toBeGreaterThanOrEqual(3);
        expect(anatomy.thumbTrackContrast, `${locale}/${theme}/${viewport.name}: thumb contrast on track`).toBeGreaterThanOrEqual(3);
        expect(anatomy.thumbRangeContrast, `${locale}/${theme}/${viewport.name}: thumb contrast on range`).toBeGreaterThanOrEqual(3);
        expect(anatomy.thumbBorderContrast, `${locale}/${theme}/${viewport.name}: thumb border contrast`).toBeGreaterThanOrEqual(3);
        for (const label of anatomy.labels) {
          expect(label.width, `${locale}/${theme}/${viewport.name}: label width`).toBeGreaterThan(0);
          expect(label.height, `${locale}/${theme}/${viewport.name}: label height`).toBeGreaterThan(0);
          expect(label.display, `${locale}/${theme}/${viewport.name}: label display`).not.toBe("none");
          expect(label.visibility, `${locale}/${theme}/${viewport.name}: label visibility`).toBe("visible");
          expect(label.opacity, `${locale}/${theme}/${viewport.name}: label opacity`).toBeGreaterThan(0);
        }
        expect(anatomy.labels[0].color).toBe(anatomy.labels[1].color);
        expect(anatomy.labels[1].color).toBe(anatomy.labels[2].color);
        for (const [index, ratio] of anatomy.labelContrasts.entries()) {
          expect(ratio, `${locale}/${theme}/${viewport.name}: label ${index} text contrast`).toBeGreaterThanOrEqual(4.5);
        }

        await page.keyboard.press("End");
        await expect(slider).toHaveAttribute("aria-valuenow", "70");
        centers = await getScaleCenters(page);
        expect(Math.abs(centers.thumbCenter - (centers.track.right - centers.thumbWidth / 2)), `${locale}/${theme}/${viewport.name}: maximum thumb anchor`).toBeLessThanOrEqual(1);
        expect(Math.abs(centers.thumbCenter - centers.textCenters[2]), `${locale}/${theme}/${viewport.name}: maximum label alignment`).toBeLessThanOrEqual(1);

        if ((locale === "en" && viewport.name === "desktop") || (locale === "vi" && viewport.name === "mobile")) {
          await page.keyboard.press("Home");
          for (let value = 31; value <= 50; value++) await page.keyboard.press("ArrowRight");
          await slider.evaluate((element) => element.blur());
          const scaleScreenshot = page.locator(".density-scale");
          await scaleScreenshot.screenshot({ path: `test-results/slider-anatomy-${locale}-${theme.toLowerCase()}-${viewport.name}.png` });
        }

        await context.close();
      }
    }
  }
});

test("Slider accepts every discrete keyboard value, track clicks, dragging, hover, and focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openPage(page, "en", "Light");
  const slider = page.getByRole("slider", { name: /density/i });
  const track = page.locator('.density-scale [data-slot="slider-track"]');

  await slider.focus();
  await page.keyboard.press("Home");
  for (let value = 30; value <= 70; value++) {
    await expect(slider, `Keyboard slider value ${value}`).toHaveAttribute("aria-valuenow", String(value));
    if (value < 70) await page.keyboard.press("ArrowRight");
  }

  const trackBounds = await track.boundingBox();
  expect(trackBounds).not.toBeNull();
  for (const [ratio, value] of [[0.25, 40], [0.5, 50], [0.75, 60]] as const) {
    await page.mouse.click(trackBounds!.x + trackBounds!.width * ratio, trackBounds!.y + trackBounds!.height / 2);
    await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBe(value);
  }

  const thumbBounds = await slider.boundingBox();
  expect(thumbBounds).not.toBeNull();
  const startX = thumbBounds!.x + thumbBounds!.width / 2;
  const centerY = thumbBounds!.y + thumbBounds!.height / 2;
  await page.mouse.move(startX, centerY);
  await page.mouse.down();
  await page.mouse.move(trackBounds!.x + trackBounds!.width * 0.9, trackBounds!.y + trackBounds!.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBeGreaterThan(60);

  await slider.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toBeFocused();
  const focused = await slider.evaluate((element) => ({
    boxShadow: getComputedStyle(element).boxShadow,
    ring: getComputedStyle(element).outlineStyle,
  }));
  expect(`${focused.boxShadow} ${focused.ring}`).not.toMatch(/^none none$/);
  await slider.screenshot({ path: "test-results/slider-anatomy-focused.png" });
  await slider.hover();
  const hoveredShadow = await slider.evaluate((element) => getComputedStyle(element).boxShadow);
  expect(hoveredShadow).not.toBe("none");
  await slider.screenshot({ path: "test-results/slider-anatomy-hovered.png" });
});

test("Progress tracks and indicators remain complete, measurable, and contrasted in active layouts", async ({ browser }) => {
  for (const locale of ["en", "vi"] as const) {
    for (const theme of ["Light", "Dark"] as const) {
      for (const variant of [
        { route: "dashboard/", viewport: { width: 1440, height: 1000 }, name: "dashboard-desktop" },
        { route: "projects/", viewport: { width: 1440, height: 1000 }, name: "projects-desktop" },
        { route: "projects/", viewport: { width: 390, height: 844 }, name: "projects-mobile" },
      ]) {
        const context = await browser.newContext({ viewport: variant.viewport });
        const page = await context.newPage();
        await openPage(page, locale, theme, variant.route);
        const progressBars = page.locator('[data-slot="progress"]:visible');
        await expect(progressBars, `${locale}/${theme}/${variant.name}: Progress instances`).not.toHaveCount(0);

        const parts = await progressBars.evaluateAll((roots) => roots.map((root) => {
          const indicator = root.querySelector<HTMLElement>('[data-slot="progress-indicator"]');
          const rootRect = root.getBoundingClientRect();
          const indicatorRect = indicator?.getBoundingClientRect();
          const rootStyle = getComputedStyle(root);
          const indicatorStyle = indicator ? getComputedStyle(indicator) : null;
          const ariaValue = Number(root.getAttribute("aria-valuenow"));
          const surface = root.closest<HTMLElement>(".surface");
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d")!;
          const rgba = (value: string) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = value;
            context.fillRect(0, 0, 1, 1);
            return Array.from(context.getImageData(0, 0, 1, 1).data);
          };
          const blend = (top: number[], bottom: number[]) => {
            const alpha = top[3] / 255;
            return [0, 1, 2].map((index) => top[index] * alpha + bottom[index] * (1 - alpha)).concat(255);
          };
          const surfaceBackground = () => {
            const ancestors: Element[] = [];
            for (let node: Element | null = surface ?? root; node; node = node.parentElement) ancestors.unshift(node);
            let color = [255, 255, 255, 255];
            for (const node of ancestors) color = blend(rgba(getComputedStyle(node).backgroundColor), color);
            return color;
          };
          const luminance = (color: number[]) => {
            const channel = (value: number) => {
              const srgb = value / 255;
              return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
          };
          const contrast = (foreground: number[], background: number[]) => {
            const top = luminance(foreground);
            const bottom = luminance(background);
            return (Math.max(top, bottom) + 0.05) / (Math.min(top, bottom) + 0.05);
          };
          const visibleWidth = indicatorRect ? Math.max(0, Math.min(rootRect.right, indicatorRect.right) - Math.max(rootRect.left, indicatorRect.left)) : 0;
          const trackColor = rgba(rootStyle.backgroundColor);
          const indicatorColor = indicatorStyle ? rgba(indicatorStyle.backgroundColor) : [0, 0, 0, 0];
          return {
            value: ariaValue,
            track: { width: rootRect.width, height: rootRect.height, background: rootStyle.backgroundColor, display: rootStyle.display, visibility: rootStyle.visibility, opacity: Number(rootStyle.opacity) },
            indicator: indicator && indicatorRect ? { width: indicatorRect.width, height: indicatorRect.height, background: indicatorStyle!.backgroundColor, display: indicatorStyle!.display, visibility: indicatorStyle!.visibility, opacity: Number(indicatorStyle!.opacity) } : null,
            visibleFillRatio: visibleWidth / rootRect.width,
            trackContrast: contrast(trackColor, surfaceBackground()),
            indicatorContrast: contrast(indicatorColor, trackColor),
          };
        }));

        expect(parts.length, `${locale}/${theme}/${variant.name}: rendered Progress parts`).toBeGreaterThan(0);
        for (const [index, item] of parts.entries()) {
          expect(item.track.width, `${locale}/${theme}/${variant.name} Progress ${index}: width`).toBeGreaterThan(0);
          expect(item.track.height, `${locale}/${theme}/${variant.name} Progress ${index}: track height`).toBe(6);
          expect(item.track.display).not.toBe("none");
          expect(item.track.visibility).toBe("visible");
          expect(item.track.opacity).toBeGreaterThan(0);
          expect(item.indicator, `${locale}/${theme}/${variant.name} Progress ${index}: indicator exists`).not.toBeNull();
          expect(item.indicator!.width, `${locale}/${theme}/${variant.name} Progress ${index}: indicator width`).toBeGreaterThan(0);
          expect(item.indicator!.height, `${locale}/${theme}/${variant.name} Progress ${index}: indicator height`).toBe(6);
          expect(item.indicator!.display).not.toBe("none");
          expect(item.indicator!.visibility).toBe("visible");
          expect(item.indicator!.opacity).toBeGreaterThan(0);
          expect(item.trackContrast, `${locale}/${theme}/${variant.name} Progress ${index}: track contrast`).toBeGreaterThanOrEqual(4.5);
          expect(item.indicatorContrast, `${locale}/${theme}/${variant.name} Progress ${index}: indicator contrast`).toBeGreaterThanOrEqual(3);
          expect(Math.abs(item.visibleFillRatio - item.value / 100), `${locale}/${theme}/${variant.name} Progress ${index}: rendered percentage`).toBeLessThanOrEqual(0.025);
        }

        if (locale === "en" && variant.name === "projects-desktop") {
          await progressBars.first().screenshot({ path: `test-results/progress-anatomy-${theme.toLowerCase()}.png` });
        }
        await context.close();
      }
    }
  }
});
