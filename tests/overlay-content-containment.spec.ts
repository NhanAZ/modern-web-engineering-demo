import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const copy = {
  en: {
    themeButton: "Choose color theme",
    themes: { Light: "Light", Dark: "Dark" },
    openTask: "Update component usage notes",
  },
  vi: {
    themeButton: "Chọn giao diện màu",
    themes: { Light: "Sáng", Dark: "Tối" },
    openTask: "Prepare launch checklist",
  },
} as const;

const cases = [
  ...(["en", "vi"] as const).flatMap((locale) =>
    (["Light", "Dark"] as const).flatMap((theme) =>
      [390, 768, 1440].map((width) => ({
        locale,
        theme,
        width,
        height: width === 390 ? 520 : width === 768 ? 560 : 900,
      })),
    ),
  ),
];

async function openTaskSheet(page: Page, locale: Locale, theme: Theme) {
  const labels = copy[locale];
  const route = locale === "en" ? "tasks/" : "vi/tasks/";
  await page.goto(route);
  await page.getByRole("button", { name: labels.themeButton }).click();
  await page.getByRole("menuitemradio", { name: labels.themes[theme] }).click();
  await page
    .getByRole("row")
    .filter({ hasText: labels.openTask })
    .getByText(labels.openTask, { exact: true })
    .click();
  const sheet = page.locator('[data-slot="sheet-content"][data-side="right"]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-state", "open");
  await page.waitForTimeout(240);
  return sheet;
}

async function sheetGeometry(sheet: Locator) {
  return sheet.evaluate((element) => {
    const box = (node: Element | null) => {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const root = element as HTMLElement;
    const header = root.querySelector<HTMLElement>('[data-slot="sheet-header"]')!;
    const body = root.querySelector<HTMLElement>('[data-slot="sheet-body"]')!;
    const footer = root.querySelector<HTMLElement>('[data-slot="sheet-footer"]')!;
    const bodyContent = body.firstElementChild as HTMLElement;
    const title = header.querySelector('[data-slot="sheet-title"]');
    const footerActions = [...footer.querySelectorAll("button")];
    const headerStyle = getComputedStyle(header);
    const bodyStyle = getComputedStyle(body);
    const footerStyle = getComputedStyle(footer);
    const overflowOwners = [root, ...root.querySelectorAll<HTMLElement>("*")].filter((node) => {
      const overflow = getComputedStyle(node).overflowY;
      return overflow === "auto" || overflow === "scroll";
    });
    return {
      viewport: { width: innerWidth, height: innerHeight },
      sheet: box(root),
      header: box(header),
      body: box(body),
      footer: box(footer),
      title: box(title),
      bodyContent: box(bodyContent),
      contentSections: [...bodyContent.children].map(box),
      footerActions: footerActions.map(box),
      insets: {
        headerStart: Number.parseFloat(headerStyle.paddingInlineStart),
        headerEnd: Number.parseFloat(headerStyle.paddingInlineEnd),
        bodyStart: Number.parseFloat(bodyStyle.paddingInlineStart),
        bodyEnd: Number.parseFloat(bodyStyle.paddingInlineEnd),
        footerStart: Number.parseFloat(footerStyle.paddingInlineStart),
        footerEnd: Number.parseFloat(footerStyle.paddingInlineEnd),
      },
      overflow: {
        sheetY: getComputedStyle(root).overflowY,
        bodyY: bodyStyle.overflowY,
        bodyScrollHeight: body.scrollHeight,
        bodyClientHeight: body.clientHeight,
        bodyScrollWidth: body.scrollWidth,
        bodyClientWidth: body.clientWidth,
        contentScrollWidth: bodyContent.scrollWidth,
        contentClientWidth: bodyContent.clientWidth,
        ownerCount: overflowOwners.length,
      },
    };
  });
}

for (const scenario of cases) {
  test(`task detail Sheet content stays inset and actions reachable: ${scenario.locale}-${scenario.theme}-${scenario.width}`, async ({ page }, testInfo: TestInfo) => {
    await page.setViewportSize({ width: scenario.width, height: scenario.height });
    await page.emulateMedia({ colorScheme: scenario.theme.toLowerCase() as "light" | "dark" });
    const sheet = await openTaskSheet(page, scenario.locale, scenario.theme);
    const geometry = await sheetGeometry(sheet);
    const { sheet: surface, header, body, footer, title, bodyContent, footerActions, insets, overflow, viewport } = geometry;

    expect(insets.bodyStart).toBeGreaterThanOrEqual(16);
    expect(insets.bodyEnd).toBeGreaterThanOrEqual(16);
    expect(insets.bodyStart).toBe(insets.headerStart);
    expect(insets.bodyStart).toBe(insets.footerStart);
    expect(insets.bodyEnd).toBe(insets.headerEnd);
    expect(insets.bodyEnd).toBe(insets.footerEnd);
    expect(bodyContent!.left - surface!.left).toBeGreaterThanOrEqual(16);
    expect(surface!.right - bodyContent!.right).toBeGreaterThanOrEqual(16);
    expect(Math.abs(bodyContent!.left - title!.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(bodyContent!.left - footerActions[0]!.left)).toBeLessThanOrEqual(1);
    expect(bodyContent!.right).toBeLessThanOrEqual(body!.right - insets.bodyEnd + 1);
    expect(geometry.contentSections).toHaveLength(3);
    for (const section of geometry.contentSections) {
      expect(section!.left).toBeGreaterThanOrEqual(bodyContent!.left);
      expect(section!.right).toBeLessThanOrEqual(bodyContent!.right);
    }
    expect(overflow.sheetY).toBe("hidden");
    expect(overflow.bodyY).toBe("auto");
    expect(overflow.ownerCount).toBe(1);
    expect(overflow.bodyScrollWidth).toBeLessThanOrEqual(overflow.bodyClientWidth);
    expect(overflow.contentScrollWidth).toBeLessThanOrEqual(overflow.contentClientWidth);
    expect(header!.top).toBeGreaterThanOrEqual(surface!.top);
    expect(footer!.bottom).toBeLessThanOrEqual(viewport.height);
    expect(footerActions).toHaveLength(3);

    let statusHasKeyboardFocus = false;
    for (let index = 0; index < 20; index += 1) {
      statusHasKeyboardFocus = await page.evaluate(() => {
        const active = document.activeElement;
        return active?.getAttribute("role") === "combobox" && active.matches(":focus-visible");
      });
      if (statusHasKeyboardFocus) break;
      await page.keyboard.press("Tab");
    }
    expect(statusHasKeyboardFocus).toBe(true);
    const focusedStatus = await sheet.getByRole("combobox").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, ring: getComputedStyle(element).boxShadow };
    });
    expect(focusedStatus.ring).not.toBe("none");
    expect(focusedStatus.left - surface!.left).toBeGreaterThanOrEqual(16);
    expect(surface!.right - focusedStatus.right).toBeGreaterThanOrEqual(16);

    await page.screenshot({ path: testInfo.outputPath(`task-sheet-${scenario.locale}-${scenario.theme}-${scenario.width}-top.png`) });
    if (scenario.height < 600) {
      expect(overflow.bodyScrollHeight).toBeGreaterThan(overflow.bodyClientHeight);
      const footerTop = footer!.top;
      await sheet.locator('[data-slot="sheet-body"]').evaluate((element) => {
        element.scrollTo({ top: element.scrollHeight, behavior: "instant" });
      });
      await expect.poll(async () => (await sheetGeometry(sheet)).footer!.top).toBeCloseTo(footerTop, 0);
      const scrolled = await sheetGeometry(sheet);
      expect(scrolled.contentSections.at(-1)!.bottom).toBeLessThanOrEqual(scrolled.body!.bottom + 1);
      expect(scrolled.footer!.bottom).toBeLessThanOrEqual(scrolled.viewport.height);
      await page.screenshot({ path: testInfo.outputPath(`task-sheet-${scenario.locale}-${scenario.theme}-${scenario.width}-scrolled.png`) });
    }
  });
}

test("task editor Dialog keeps its body scroll inside the shared surface inset", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 390, height: 520 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("tasks/");
  await page.getByRole("button", { name: "New task" }).click();
  const dialog = page.locator('[data-slot="dialog-content"].task-editor-dialog');
  await expect(dialog).toBeVisible();
  await dialog.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
  const beforeScroll = await dialog.evaluate((element) => {
    const rect = (node: Element) => {
      const box = node.getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
    };
    const root = element as HTMLElement;
    const header = root.querySelector<HTMLElement>('[data-slot="dialog-header"]')!;
    const body = root.querySelector<HTMLElement>('[data-slot="dialog-body"]')!;
    const footer = root.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const formContent = body.firstElementChild as HTMLElement;
    return {
      viewport: { width: innerWidth, height: innerHeight },
      dialog: rect(root),
      title: rect(header.querySelector('[data-slot="dialog-title"]')!),
      body: rect(body),
      bodyContent: rect(formContent),
      footer: rect(footer),
      actions: [...footer.querySelectorAll("button")].map(rect),
      overflowY: getComputedStyle(body).overflowY,
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      scrollWidth: body.scrollWidth,
      clientWidth: body.clientWidth,
    };
  });
  expect(beforeScroll.bodyContent.left - beforeScroll.dialog.left).toBeGreaterThanOrEqual(16);
  expect(Math.abs(beforeScroll.title.left - beforeScroll.bodyContent.left)).toBeLessThanOrEqual(1);
  expect(beforeScroll.bodyContent.right).toBeLessThanOrEqual(beforeScroll.dialog.right - 16);
  expect(beforeScroll.footer.left).toBeGreaterThanOrEqual(beforeScroll.dialog.left);
  expect(beforeScroll.footer.right).toBeLessThanOrEqual(beforeScroll.dialog.right);
  expect(beforeScroll.overflowY).toBe("auto");
  expect(beforeScroll.scrollHeight).toBeGreaterThan(beforeScroll.clientHeight);
  expect(beforeScroll.scrollWidth).toBeLessThanOrEqual(beforeScroll.clientWidth);
  expect(beforeScroll.footer.bottom).toBeLessThanOrEqual(beforeScroll.viewport.height);
  expect(beforeScroll.actions).toHaveLength(2);
  await page.screenshot({ path: testInfo.outputPath("task-editor-dialog-top.png") });

  const footerTop = beforeScroll.footer.top;
  await dialog.locator('[data-slot="dialog-body"]').evaluate((element) => {
    element.scrollTo({ top: element.scrollHeight, behavior: "instant" });
  });
  await expect.poll(async () => dialog.locator('[data-slot="dialog-footer"]').evaluate((element) => element.getBoundingClientRect().top)).toBeCloseTo(footerTop, 0);
  await expect(dialog.getByRole("button", { name: "Create task" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("task-editor-dialog-scrolled.png") });
});

test("mobile navigation Sheet preserves its intentional full-bleed scroll surface", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 390, height: 520 });
  await page.goto("tasks/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const sheet = page.locator('[data-slot="sheet-content"][data-side="left"]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-state", "open");
  await page.waitForTimeout(240);

  const initial = await sheet.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      padding: getComputedStyle(element).padding,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      viewport: innerWidth,
    };
  });
  expect(initial.left).toBe(0);
  expect(initial.right).toBeLessThanOrEqual(initial.viewport);
  expect(initial.padding).toBe("0px");
  expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);
  for (const item of ["Overview", "Projects", "Tasks", "Settings"]) {
    const link = sheet.getByRole("link", { name: item });
    await expect(link).toBeVisible();
    const rect = await link.boundingBox();
    expect(rect).not.toBeNull();
    expect(rect!.x).toBeGreaterThanOrEqual(initial.left);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(initial.right);
  }

  await sheet.evaluate((element) => element.scrollTo({ top: element.scrollHeight, behavior: "instant" }));
  const account = sheet.getByRole("button", { name: "Account: Olivia Chen" });
  await expect(account).toBeVisible();
  const accountBounds = await account.boundingBox();
  const sheetBounds = await sheet.boundingBox();
  expect(accountBounds!.y + accountBounds!.height).toBeLessThanOrEqual(sheetBounds!.y + sheetBounds!.height + 1);
  await page.screenshot({ path: testInfo.outputPath("mobile-sidebar-sheet-bottom.png") });
});
