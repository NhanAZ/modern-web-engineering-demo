import { expect, test, type Locator } from "@playwright/test";

const themeCopy = {
  en: { trigger: "Choose color theme", light: "Light", dark: "Dark" },
  vi: { trigger: "Chọn giao diện màu", light: "Sáng", dark: "Tối" },
} as const;

async function expectCentered(container: Locator, label: string) {
  const metrics = await container.evaluate((outer) => {
    const element = outer.querySelector<HTMLElement>("[data-slot='avatar-fallback']");
    if (!element) return null;
    const outerRect = outer.getBoundingClientRect();
    const innerRect = element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    const textBox = range.getBoundingClientRect();
    return {
      outer: { x: outerRect.x, y: outerRect.y, width: outerRect.width, height: outerRect.height },
      inner: { x: innerRect.x, y: innerRect.y, width: innerRect.width, height: innerRect.height },
      deltaX: Math.abs(innerRect.left + innerRect.width / 2 - (textBox.left + textBox.width / 2)),
      deltaY: Math.abs(innerRect.top + innerRect.height / 2 - (textBox.top + textBox.height / 2)),
      fontSize: getComputedStyle(element).fontSize,
      lineHeight: getComputedStyle(element).lineHeight,
    };
  });
  expect(metrics, `${label} avatar and fallback should be rendered`).not.toBeNull();
  if (!metrics) return;
  expect(Math.abs(metrics.outer.x + metrics.outer.width / 2 - (metrics.inner.x + metrics.inner.width / 2)), `${label} fallback horizontal center`).toBeLessThanOrEqual(1);
  expect(Math.abs(metrics.outer.y + metrics.outer.height / 2 - (metrics.inner.y + metrics.inner.height / 2)), `${label} fallback vertical center`).toBeLessThanOrEqual(1);
  expect(metrics.deltaX, `${label} initials horizontal center`).toBeLessThanOrEqual(1);
  expect(metrics.deltaY, `${label} initials vertical center`).toBeLessThanOrEqual(1);
  expect(metrics.lineHeight, `${label} fallback uses a stable single-line box`).toBe(metrics.fontSize);
}

async function chooseTheme(page: import("@playwright/test").Page, locale: "en" | "vi", theme: "light" | "dark") {
  const copy = themeCopy[locale];
  await expect(page.locator("html")).toHaveAttribute("data-theme", /^(light|dark)$/);
  await page.getByRole("button", { name: copy.trigger }).click();
  await page.getByRole("menuitemradio", { name: theme === "light" ? copy.light : copy.dark }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

test("production Avatars keep size tokens and initials centered across locale and theme", async ({ page }) => {
  for (const locale of ["en", "vi"] as const) {
    for (const theme of ["light", "dark"] as const) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(locale === "vi" ? "vi/settings/" : "settings/");
      await chooseTheme(page, locale, theme);

      const profileAvatar = page.locator(".profile-summary [data-slot='avatar']");
      const profileFallback = profileAvatar.locator("[data-slot='avatar-fallback']");
      await expect(profileAvatar).toHaveAttribute("data-size", "xl");
      await expect(profileAvatar).toHaveCSS("width", "48px");
      await expect(profileAvatar).toHaveCSS("height", "48px");

      const accountAvatar = page.locator(".topbar-actions .account-trigger [data-slot='avatar']");
      const accountFallback = accountAvatar.locator("[data-slot='avatar-fallback']");
      await expect(accountAvatar).toHaveAttribute("data-size", "default");
      await expect(accountAvatar).toHaveCSS("width", "32px");
      await expect(accountAvatar).toHaveCSS("height", "32px");
      await expect(accountFallback).toHaveText("OC");
      await expectCentered(accountAvatar, `${locale}/${theme} header account avatar`);

      const profileName = page.getByLabel(locale === "en" ? "Full name" : "Họ và tên");
      for (const sample of [
        { name: "A", initials: "A" },
        { name: "Olivia Chen", initials: "OC" },
      ]) {
        await profileName.fill(sample.name);
        await expect(profileFallback).toHaveText(sample.initials);
        await expectCentered(profileAvatar, `${locale}/${theme} ${sample.initials} profile avatar`);
      }

      if (locale === "en") {
        await profileAvatar.screenshot({ path: `screenshots/components/profile-avatar-xl-${theme}.png` });
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("settings/");
  await chooseTheme(page, "en", "dark");
  const mobileAvatar = page.locator(".profile-summary [data-slot='avatar']");
  await expect(mobileAvatar).toHaveAttribute("data-size", "xl");
  await expectCentered(mobileAvatar, "dark/mobile profile avatar");
});

test("Avatar variants and image fallback states remain centered in the dev component showcase", async ({ page }) => {
  await page.route("**/avatar-fixture-missing.svg", (route) => route.fulfill({ status: 404, body: "missing", contentType: "image/svg+xml" }));
  const response = await page.goto("dev/ui/");
  const showcase = page.locator('[aria-labelledby="avatar-variants-title"]');
  if (response?.status() === 404 || await showcase.count() === 0) {
    test.skip(true, "The component showcase is development-only and is not exported for production.");
  }

  const variants = [
    { testId: "avatar-size-sm", size: "sm", pixels: 24 },
    { testId: "avatar-size-default", size: "default", pixels: 32 },
    { testId: "avatar-size-lg", size: "lg", pixels: 40 },
    { testId: "avatar-size-xl", size: "xl", pixels: 48 },
  ] as const;

  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, "en", theme);
    for (const variant of variants) {
      const root = page.getByTestId(variant.testId).locator('[data-slot="avatar"]');
      const fallback = root.locator('[data-slot="avatar-fallback"]');
      await expect(root).toHaveAttribute("data-size", variant.size);
      await expect(root).toHaveCSS("width", `${variant.pixels}px`);
      await expect(root).toHaveCSS("height", `${variant.pixels}px`);
      await expect(fallback).toBeVisible();
      await expectCentered(root, `${theme}/${variant.size}`);
    }

    const loaded = page.getByTestId("avatar-image-loaded").locator('[data-slot="avatar"]');
    await expect(loaded.locator('[data-slot="avatar-image"]')).toBeVisible();
    await expect(loaded.locator('[data-slot="avatar-fallback"]')).toBeHidden();

    const failed = page.getByTestId("avatar-image-failed").locator('[data-slot="avatar"]');
    await expect(failed.locator('[data-slot="avatar-image"]')).toBeHidden();
    const failedFallback = failed.locator('[data-slot="avatar-fallback"]');
    await expect(failedFallback).toBeVisible();
    await expect(failedFallback).toHaveText("OC");
    await expectCentered(failed, `${theme}/failed image fallback`);

    await showcase.screenshot({ path: `screenshots/components/avatar-showcase-${theme}.png` });
  }
});
