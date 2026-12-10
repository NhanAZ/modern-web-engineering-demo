import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "System" | "Light" | "Dark";
type ToastType = "success" | "info" | "warning" | "error" | "loading";

const messages = {
  en: {
    themeButton: "Choose color theme",
    theme: { System: "System", Light: "Light", Dark: "Dark" },
    saveChanges: "Save changes",
  },
  vi: {
    themeButton: "Chọn giao diện màu",
    theme: { System: "Hệ thống", Light: "Sáng", Dark: "Tối" },
    saveChanges: "Lưu thay đổi",
  },
} as const;

const statusTokens: Partial<Record<ToastType, string>> = {
  success: "--success",
  info: "--info",
  warning: "--warning",
  error: "--danger",
};

async function selectTheme(page: Page, locale: Locale, theme: Theme) {
  const copy = messages[locale];
  await page.getByRole("button", { name: copy.themeButton }).click();
  await page.getByRole("menuitemradio", { name: copy.theme[theme] }).click();
  const expectedTheme = theme === "System"
    ? await page.evaluate(() => window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : theme.toLowerCase();
  await expect(page.locator("html")).toHaveAttribute("data-theme", expectedTheme);
}

async function tokenColor(page: Page, token: string, property = "color") {
  return page.evaluate(({ tokenName, cssProperty }) => {
    const probe = document.createElement("span");
    probe.style.setProperty(cssProperty, `var(${tokenName})`);
    document.body.append(probe);
    const result = getComputedStyle(probe).getPropertyValue(cssProperty);
    probe.remove();
    return result;
  }, { tokenName: token, cssProperty: property });
}

async function toastMetrics(toast: Locator) {
  return toast.evaluate((element) => {
    const root = element as HTMLElement;
    const toaster = root.closest<HTMLElement>("[data-sonner-toaster]")!;
    const close = root.querySelector<HTMLElement>("[data-close-button]");
    const icon = root.querySelector<HTMLElement>("[data-icon]");
    const closeIcon = close?.querySelector<SVGElement>("svg");
    const title = root.querySelector<HTMLElement>("[data-title]");
    const description = root.querySelector<HTMLElement>("[data-description]");
    const bounds = (node: Element | null) => {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const closeRect = close?.getBoundingClientRect();
    const view = { width: innerWidth, height: innerHeight };
    const style = getComputedStyle(root);
    const iconStyle = icon ? getComputedStyle(icon) : null;
    const closeStyle = close ? getComputedStyle(close) : null;
    const toastContents = root.querySelector<HTMLElement>("[data-content]");
    return {
      type: root.getAttribute("data-type"),
      rootTheme: document.documentElement.dataset.theme,
      toasterTheme: toaster.getAttribute("data-sonner-theme"),
      richColors: root.getAttribute("data-rich-colors"),
      toast: bounds(root),
      close: bounds(close),
      closeIcon: bounds(closeIcon ?? null),
      icon: bounds(icon),
      title: bounds(title),
      description: bounds(description),
      viewport: view,
      background: style.backgroundColor,
      color: style.color,
      border: style.borderColor,
      descriptionColor: description ? getComputedStyle(description).color : null,
      iconColor: iconStyle?.color ?? null,
      closeWidth: closeRect?.width ?? 0,
      closeHeight: closeRect?.height ?? 0,
      closeShadow: closeStyle?.boxShadow ?? null,
      closeContentWidth: close?.scrollWidth ?? 0,
      closeContentHeight: close?.scrollHeight ?? 0,
      titleScrollWidth: title?.scrollWidth ?? 0,
      titleClientWidth: title?.clientWidth ?? 0,
      contentScrollWidth: toastContents?.scrollWidth ?? 0,
      contentClientWidth: toastContents?.clientWidth ?? 0,
    };
  });
}

async function captureToast(page: Page, toast: Locator, path: string) {
  const metrics = await toastMetrics(toast);
  const toastRect = metrics.toast!;
  const closeRect = metrics.close ?? toastRect;
  const gutter = 8;
  const left = Math.max(0, Math.floor(Math.min(toastRect.left, closeRect.left) - gutter));
  const top = Math.max(0, Math.floor(Math.min(toastRect.top, closeRect.top) - gutter));
  const right = Math.min(metrics.viewport.width, Math.ceil(Math.max(toastRect.right, closeRect.right) + gutter));
  const bottom = Math.min(metrics.viewport.height, Math.ceil(Math.max(toastRect.bottom, closeRect.bottom) + gutter));
  await page.screenshot({ path, clip: { x: left, y: top, width: right - left, height: bottom - top }, animations: "disabled" });
}

async function captureToastGroup(page: Page, toasts: Locator, path: string) {
  const boxes = await toasts.evaluateAll((elements) => elements.flatMap((element) => {
    const nodes = [element, element.querySelector("[data-close-button]")].filter((node): node is Element => node !== null);
    return nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    });
  }));
  const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const gutter = 8;
  const left = Math.max(0, Math.floor(Math.min(...boxes.map((box) => box.left)) - gutter));
  const top = Math.max(0, Math.floor(Math.min(...boxes.map((box) => box.top)) - gutter));
  const right = Math.min(view.width, Math.ceil(Math.max(...boxes.map((box) => box.right)) + gutter));
  const bottom = Math.min(view.height, Math.ceil(Math.max(...boxes.map((box) => box.bottom)) + gutter));
  await page.screenshot({ path, clip: { x: left, y: top, width: right - left, height: bottom - top }, animations: "disabled" });
}

async function expectToastSurface(page: Page, toast: Locator, type: ToastType) {
  await expect(toast).toBeVisible();
  await expect.poll(async () => (await toastMetrics(toast)).toasterTheme).toBe(await page.locator("html").getAttribute("data-theme"));
  const metrics = await toastMetrics(toast);
  expect(metrics.type).toBe(type);
  expect(metrics.richColors).not.toBe("true");
  expect(metrics.background).toBe(await tokenColor(page, "--popover", "background-color"));
  expect(metrics.color).toBe(await tokenColor(page, "--popover-foreground"));
  expect(metrics.border).toBe(await tokenColor(page, "--border", "border-color"));
  expect(metrics.descriptionColor).toBe(await tokenColor(page, "--muted-foreground"));
  if (statusTokens[type]) expect(metrics.iconColor).toBe(await tokenColor(page, statusTokens[type]!));

  expect(metrics.toast!.left).toBeGreaterThanOrEqual(8);
  expect(metrics.toast!.top).toBeGreaterThanOrEqual(8);
  expect(metrics.toast!.right).toBeLessThanOrEqual(metrics.viewport.width - 8);
  expect(metrics.toast!.bottom).toBeLessThanOrEqual(metrics.viewport.height - 8);
  if (type === "loading") {
    expect(metrics.close).toBeNull();
  } else {
    expect(metrics.closeWidth).toBeCloseTo(24, 2);
    expect(metrics.closeHeight).toBeCloseTo(24, 2);
    expect(metrics.closeContentWidth).toBeLessThanOrEqual(metrics.closeWidth);
    expect(metrics.closeContentHeight).toBeLessThanOrEqual(metrics.closeHeight);
    expect(metrics.close!.left).toBeGreaterThanOrEqual(8);
    expect(metrics.close!.top).toBeGreaterThanOrEqual(8);
    expect(metrics.close!.right).toBeLessThanOrEqual(metrics.viewport.width - 8);
    expect(metrics.close!.bottom).toBeLessThanOrEqual(metrics.viewport.height - 8);
    expect(metrics.close!.left - metrics.toast!.left).toBeGreaterThanOrEqual(-10);
    expect(metrics.close!.top - metrics.toast!.top).toBeGreaterThanOrEqual(-10);
    expect(metrics.closeIcon).not.toBeNull();
    expect(Math.abs((metrics.close!.left + metrics.close!.width / 2) - (metrics.closeIcon!.left + metrics.closeIcon!.width / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs((metrics.close!.top + metrics.close!.height / 2) - (metrics.closeIcon!.top + metrics.closeIcon!.height / 2))).toBeLessThanOrEqual(1);
  }
  if (type !== "loading") expect(metrics.icon!.width).toBeGreaterThan(0);
  return metrics;
}

async function dismissByKeyboard(page: Page, toast: Locator) {
  const close = toast.locator("[data-close-button]");
  await page.keyboard.press("Tab");
  await close.focus();
  await expect.poll(() => close.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  const focusRing = await close.evaluate((element) => getComputedStyle(element).boxShadow);
  expect(focusRing).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(toast).toHaveCount(0);
}

test("live Sonner notifications follow System and manual theme changes while visible", async ({ page }, testInfo: TestInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("settings/");
  await selectTheme(page, "en", "System");
  await page.getByRole("button", { name: messages.en.saveChanges }).click();
  const toast = page.locator('[data-sonner-toast][data-type="success"]').first();
  await expect(toast).toBeVisible();
  await page.waitForTimeout(450);

  let metrics = await expectToastSurface(page, toast, "success");
  await captureToast(page, toast, testInfo.outputPath("system-dark-toast.png"));
  expect(metrics.rootTheme).toBe("dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  metrics = await expectToastSurface(page, toast, "success");
  await captureToast(page, toast, testInfo.outputPath("system-light-toast.png"));
  expect(metrics.rootTheme).toBe("light");

  await selectTheme(page, "en", "Dark");
  metrics = await expectToastSurface(page, toast, "success");
  expect(metrics.rootTheme).toBe("dark");
});

test("Sonner state icons and neutral surfaces stay complete in both themes", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const response = await page.goto("dev/ui/");
  if (response?.status() === 404 || await page.getByTestId("toast-showcase-controls").count() === 0) {
    test.skip(true, "The UI showcase is development-only and is absent from the static export.");
  }
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

  const cases: Array<{ theme: "Light" | "Dark"; type: ToastType; screenshot?: string }> = [
    { theme: "Light", type: "success", screenshot: "en-light-success.png" },
    { theme: "Light", type: "info" },
    { theme: "Light", type: "warning" },
    { theme: "Light", type: "error" },
    { theme: "Light", type: "loading" },
    { theme: "Dark", type: "success", screenshot: "en-dark-success.png" },
    { theme: "Dark", type: "info" },
    { theme: "Dark", type: "warning" },
    { theme: "Dark", type: "error" },
    { theme: "Dark", type: "loading" },
  ];

  for (const scenario of cases) {
    await selectTheme(page, "en", scenario.theme);
    await page.getByTestId(`toast-${scenario.type}`).click();
    const toast = page.locator(`[data-sonner-toast][data-type="${scenario.type}"]`).first();
    await expect(toast).toBeVisible();
    await page.waitForTimeout(450);
    await expectToastSurface(page, toast, scenario.type);
    if (scenario.screenshot) await captureToast(page, toast, testInfo.outputPath(scenario.screenshot));
    if (scenario.type === "loading") {
      const loader = toast.locator(".sonner-loader, .sonner-spinner").first();
      await expect(loader).toBeVisible();
      expect((await loader.boundingBox())?.width).toBeGreaterThan(0);
      await page.getByTestId("toast-dismiss-loading").click();
      await expect(toast).toHaveCount(0);
      continue;
    }
    await dismissByKeyboard(page, toast);
  }
});

test("Vietnamese long toasts and duplicate stacks remain contained on mobile", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("vi/dev/ui/");
  if (response?.status() === 404 || await page.getByTestId("toast-showcase-controls").count() === 0) {
    test.skip(true, "The UI showcase is development-only and is absent from the static export.");
  }
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

  await selectTheme(page, "vi", "Dark");
  await page.getByTestId("toast-long").click();
  const toast = page.locator('[data-sonner-toast][data-type="info"]').first();
  await page.waitForTimeout(450);
  await expectToastSurface(page, toast, "info");
  const longMetrics = await toastMetrics(toast);
  expect(longMetrics.contentScrollWidth).toBeLessThanOrEqual(longMetrics.contentClientWidth);
  expect(longMetrics.titleScrollWidth).toBeLessThanOrEqual(longMetrics.titleClientWidth);
  await captureToast(page, toast, testInfo.outputPath("vi-dark-mobile-long-toast.png"));
  await dismissByKeyboard(page, toast);

  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByTestId("toast-long").click();
  await page.waitForTimeout(450);
  await expectToastSurface(page, toast, "info");
  const narrowMetrics = await toastMetrics(toast);
  expect(narrowMetrics.contentScrollWidth).toBeLessThanOrEqual(narrowMetrics.contentClientWidth);
  await captureToast(page, toast, testInfo.outputPath("vi-dark-narrow-long-toast.png"));
  await dismissByKeyboard(page, toast);

  await page.getByTestId("toast-duplicates").click();
  const duplicates = page.locator('[data-sonner-toast][data-type="success"]');
  await expect(duplicates).toHaveCount(2);
  await page.waitForTimeout(450);
  const indexes = await duplicates.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-index")));
  expect(new Set(indexes).size).toBe(2);
  const first = duplicates.first();
  await expectToastSurface(page, first, "success");
  await first.hover();
  await expect.poll(async () => (await first.getAttribute("data-expanded")) === "true").toBe(true);
  await page.waitForTimeout(450);
  const expanded = await duplicates.evaluateAll((elements) => elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom };
  }));
  const upper = expanded[0].top < expanded[1].top ? expanded[0] : expanded[1];
  const lower = expanded[0].top < expanded[1].top ? expanded[1] : expanded[0];
  expect(lower.top - upper.bottom).toBeGreaterThanOrEqual(0);
  await captureToastGroup(page, duplicates, testInfo.outputPath("vi-dark-mobile-duplicate-stack.png"));
});
