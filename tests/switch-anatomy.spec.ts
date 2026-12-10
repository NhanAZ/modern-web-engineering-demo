import { expect, test, type Locator, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const labels = {
  en: { themeButton: "Choose color theme", light: "Light", dark: "Dark", notifications: "Notifications" },
  vi: { themeButton: "Chọn giao diện màu", light: "Sáng", dark: "Tối", notifications: "Thông báo" },
} as const;

async function openNotifications(page: Page, locale: Locale, theme: Theme) {
  const copy = labels[locale];
  await page.goto(locale === "vi" ? "vi/settings/" : "settings/");
  await page.getByRole("button", { name: copy.themeButton }).click();
  await page.getByRole("menuitemradio", { name: theme === "Light" ? copy.light : copy.dark }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("tab", { name: copy.notifications }).click();
}

async function matchesBackgroundToken(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return getComputedStyle(element).backgroundColor === expected;
  }, token);
}

async function measureSwitch(root: Locator) {
  return root.evaluate((element) => {
    const thumb = element.querySelector<HTMLElement>('[data-slot="switch-thumb"]')!;
    const trackBounds = element.getBoundingClientRect();
    const thumbBounds = thumb.getBoundingClientRect();
    const trackStyle = getComputedStyle(element);
    const thumbStyle = getComputedStyle(thumb);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (value: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data);
    };
    const blend = (top: number[], bottom: number[]) => {
      const alpha = top[3] / 255;
      const bottomAlpha = bottom[3] / 255;
      const outputAlpha = alpha + bottomAlpha * (1 - alpha);
      return [0, 1, 2].map((index) => (top[index] * alpha + bottom[index] * bottomAlpha * (1 - alpha)) / outputAlpha).concat(outputAlpha * 255);
    };
    const ancestors: Element[] = [];
    for (let node = element.parentElement; node; node = node.parentElement) ancestors.unshift(node);
    let surface = [255, 255, 255, 255];
    for (const ancestor of ancestors) surface = blend(rgba(getComputedStyle(ancestor).backgroundColor), surface);
    const trackColor = rgba(trackStyle.backgroundColor);
    const thumbColor = rgba(thumbStyle.backgroundColor);
    const luminance = (color: number[]) => {
      const channel = (value: number) => {
        const srgb = value / 255;
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
    };
    const contrast = (first: number[], second: number[]) => {
      const firstLuminance = luminance(first);
      const secondLuminance = luminance(second);
      return (Math.max(firstLuminance, secondLuminance) + 0.05) / (Math.min(firstLuminance, secondLuminance) + 0.05);
    };
    const state = element.getAttribute("data-state");
    return {
      state,
      track: {
        width: trackBounds.width,
        height: trackBounds.height,
        background: trackStyle.backgroundColor,
        display: trackStyle.display,
        visibility: trackStyle.visibility,
        opacity: Number(trackStyle.opacity),
      },
      thumb: {
        x: thumbBounds.x,
        y: thumbBounds.y,
        width: thumbBounds.width,
        height: thumbBounds.height,
        background: thumbStyle.backgroundColor,
        display: thumbStyle.display,
        visibility: thumbStyle.visibility,
        opacity: Number(thumbStyle.opacity),
        centerDeltaY: Math.abs(trackBounds.y + trackBounds.height / 2 - (thumbBounds.y + thumbBounds.height / 2)),
        startInset: thumbBounds.left - trackBounds.left,
        endInset: trackBounds.right - thumbBounds.right,
      },
      trackSurfaceContrast: contrast(trackColor, surface),
      thumbTrackContrast: contrast(thumbColor, trackColor),
      surfaceColor: surface,
      boxShadow: trackStyle.boxShadow,
    };
  });
}

test("Switch tracks, thumbs, and checked states stay visible across locales, themes, and responsive layouts", async ({ browser }) => {
  const variants = [
    { locale: "en" as const, theme: "Light" as const, name: "desktop", viewport: { width: 1440, height: 1000 } },
    { locale: "en" as const, theme: "Dark" as const, name: "mobile", viewport: { width: 390, height: 844 } },
    { locale: "vi" as const, theme: "Light" as const, name: "mobile", viewport: { width: 390, height: 844 } },
    { locale: "vi" as const, theme: "Dark" as const, name: "desktop", viewport: { width: 1440, height: 1000 } },
  ];

  for (const variant of variants) {
    const context = await browser.newContext({ viewport: variant.viewport });
    const page = await context.newPage();
    await openNotifications(page, variant.locale, variant.theme);
    const switches = page.getByRole("switch");
    await expect(switches).toHaveCount(3);

    for (let index = 0; index < await switches.count(); index++) {
      const control = switches.nth(index);
      const thumb = control.locator('[data-slot="switch-thumb"]');
      let checkedCenterX = 0;
      let uncheckedCenterX = 0;

      for (const checked of [false, true]) {
        const current = await control.getAttribute("aria-checked") === "true";
        if (current !== checked) await control.click();
        await expect(control).toHaveAttribute("aria-checked", String(checked));
        await expect(control).toHaveAttribute("data-state", checked ? "checked" : "unchecked");
        const backgroundToken = checked ? "--primary" : "--control-track";
        await expect.poll(() => matchesBackgroundToken(control, backgroundToken)).toBe(true);

        const metrics = await measureSwitch(control);
        const contextLabel = `${variant.locale}/${variant.theme}/${variant.name} Switch ${index + 1} ${checked ? "checked" : "unchecked"}`;
        expect(metrics.track.width, `${contextLabel}: track width`).toBe(32);
        expect(metrics.track.height, `${contextLabel}: track height`).toBeCloseTo(18.4, 1);
        expect(metrics.track.display, `${contextLabel}: track display`).not.toBe("none");
        expect(metrics.track.visibility, `${contextLabel}: track visibility`).toBe("visible");
        expect(metrics.track.opacity, `${contextLabel}: track opacity`).toBeGreaterThan(0);
        expect(metrics.track.background, `${contextLabel}: track paint`).not.toBe("rgba(0, 0, 0, 0)");
        expect(metrics.thumb.width, `${contextLabel}: thumb width`).toBe(16);
        expect(metrics.thumb.height, `${contextLabel}: thumb height`).toBe(16);
        expect(metrics.thumb.display, `${contextLabel}: thumb display`).not.toBe("none");
        expect(metrics.thumb.visibility, `${contextLabel}: thumb visibility`).toBe("visible");
        expect(metrics.thumb.opacity, `${contextLabel}: thumb opacity`).toBeGreaterThan(0);
        expect(metrics.thumb.centerDeltaY, `${contextLabel}: thumb vertical center`).toBeLessThanOrEqual(1);
        const anchoredInset = checked ? metrics.thumb.endInset : metrics.thumb.startInset;
        const oppositeInset = checked ? metrics.thumb.startInset : metrics.thumb.endInset;
        expect(anchoredInset, `${contextLabel}: thumb state endpoint inset`).toBeLessThanOrEqual(1.5);
        expect(oppositeInset, `${contextLabel}: thumb clears the opposite endpoint`).toBeGreaterThan(10);
        expect(metrics.trackSurfaceContrast, `${contextLabel}: track to surface contrast`).toBeGreaterThanOrEqual(4.5);
        expect(metrics.thumbTrackContrast, `${contextLabel}: thumb to track contrast`).toBeGreaterThanOrEqual(3);
        if (checked) checkedCenterX = (await thumb.boundingBox())!.x + metrics.thumb.width / 2;
        else uncheckedCenterX = (await thumb.boundingBox())!.x + metrics.thumb.width / 2;

        if (index === 0 && variant.locale === "en" && variant.theme === "Light") {
          await control.screenshot({ path: `test-results/switch-${checked ? "checked" : "unchecked"}-light-desktop.png` });
        }
        if (index === 0 && variant.locale === "vi" && variant.theme === "Dark" && variant.name === "desktop") {
          await control.screenshot({ path: `test-results/switch-${checked ? "checked" : "unchecked"}-dark-vietnamese.png` });
        }
      }

      expect(checkedCenterX - uncheckedCenterX, `${variant.locale}/${variant.theme} Switch ${index + 1} state travel`).toBeGreaterThan(10);
      if (index === 0) {
        await control.hover();
        await expect.poll(() => matchesBackgroundToken(control, "--primary")).toBe(true);
        await control.focus();
        await page.keyboard.press("Space");
        await expect(control).toHaveAttribute("aria-checked", "false");
        const focusShadow = await control.evaluate((element) => getComputedStyle(element).boxShadow);
        expect(focusShadow, `${variant.locale}/${variant.theme} Switch focus-visible ring`).not.toBe("none");
        await page.keyboard.press("Space");
        await expect(control).toHaveAttribute("aria-checked", "true");
      }
    }
    await context.close();
  }
});

test("Notification Switch values persist after save and reload", async ({ page }) => {
  await page.goto("settings/");
  await page.getByRole("tab", { name: "Notifications" }).click();
  const productNews = page.getByRole("switch").nth(2);
  await expect(productNews).toHaveAttribute("aria-checked", "false");
  await productNews.focus();
  await page.keyboard.press("Space");
  await expect(productNews).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Notifications" }).click();
  await expect(page.getByRole("switch").nth(2)).toHaveAttribute("aria-checked", "true");
});

test("The small disabled Switch remains visibly composed in the development showcase", async ({ page }) => {
  const firstResponse = await page.goto("dev/ui/");
  const showcase = page.locator('[aria-labelledby="avatar-variants-title"]');
  if (firstResponse?.status() === 404 || await showcase.count() === 0) {
    test.skip(true, "The UI showcase is intentionally absent from the static production export.");
  }
  for (const locale of ["en", "vi"] as const) {
    const copy = labels[locale];
    if (locale === "vi") await page.goto("vi/dev/ui/");
    for (const theme of ["Light", "Dark"] as const) {
      await page.setViewportSize(locale === "vi" ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
      await page.getByRole("button", { name: copy.themeButton }).click();
      await page.getByRole("menuitemradio", { name: theme === "Light" ? copy.light : copy.dark }).click();
      if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
      else await expect(page.locator("html")).not.toHaveClass(/dark/);

      const accessibleName = locale === "vi" ? "Công tắc bị vô hiệu hóa" : "Disabled switch";
      const control = page.getByRole("switch", { name: accessibleName });
      await expect(control).toBeDisabled();
      await expect(control).toHaveAttribute("data-disabled");
      await expect(control).toHaveAttribute("aria-checked", "false");
      await expect.poll(() => matchesBackgroundToken(control, "--control-track")).toBe(true);
      const metrics = await control.evaluate((element) => {
        const thumb = element.querySelector<HTMLElement>('[data-slot="switch-thumb"]')!;
        const trackRect = element.getBoundingClientRect();
        const thumbRect = thumb.getBoundingClientRect();
        const trackStyle = getComputedStyle(element);
        const thumbStyle = getComputedStyle(thumb);
        return {
          track: { width: trackRect.width, height: trackRect.height, background: trackStyle.backgroundColor, display: trackStyle.display, visibility: trackStyle.visibility, opacity: Number(trackStyle.opacity), cursor: trackStyle.cursor },
          thumb: { width: thumbRect.width, height: thumbRect.height, background: thumbStyle.backgroundColor, display: thumbStyle.display, visibility: thumbStyle.visibility, opacity: Number(thumbStyle.opacity), centerDeltaY: Math.abs(trackRect.y + trackRect.height / 2 - (thumbRect.y + thumbRect.height / 2)) },
        };
      });
      const contextLabel = `${locale}/${theme} small disabled Switch`;
      expect(metrics.track.width, `${contextLabel}: track width`).toBe(24);
      expect(metrics.track.height, `${contextLabel}: track height`).toBe(14);
      expect(metrics.track.background, `${contextLabel}: track paint`).not.toBe("rgba(0, 0, 0, 0)");
      expect(metrics.track.display, `${contextLabel}: track display`).not.toBe("none");
      expect(metrics.track.visibility, `${contextLabel}: track visibility`).toBe("visible");
      expect(metrics.track.opacity, `${contextLabel}: track opacity`).toBe(0.5);
      expect(metrics.track.cursor, `${contextLabel}: disabled cursor`).toBe("not-allowed");
      expect(metrics.thumb.width, `${contextLabel}: thumb width`).toBe(12);
      expect(metrics.thumb.height, `${contextLabel}: thumb height`).toBe(12);
      expect(metrics.thumb.background, `${contextLabel}: thumb paint`).not.toBe("rgba(0, 0, 0, 0)");
      expect(metrics.thumb.display, `${contextLabel}: thumb display`).not.toBe("none");
      expect(metrics.thumb.visibility, `${contextLabel}: thumb visibility`).toBe("visible");
      expect(metrics.thumb.opacity, `${contextLabel}: thumb opacity`).toBeGreaterThan(0);
      expect(metrics.thumb.centerDeltaY, `${contextLabel}: thumb centering`).toBeLessThanOrEqual(1);
      await control.screenshot({ path: `test-results/switch-disabled-small-${locale}-${theme.toLowerCase()}.png` });
    }
  }
});
