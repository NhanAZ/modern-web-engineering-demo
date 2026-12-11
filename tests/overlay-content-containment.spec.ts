import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const copy = {
  en: {
    themeButton: "Choose color theme",
    themes: { Light: "Light", Dark: "Dark" },
    overviewHeading: "Overview",
    openTask: "Update component usage notes",
  },
  vi: {
    themeButton: "Chọn giao diện màu",
    themes: { Light: "Sáng", Dark: "Tối" },
    overviewHeading: "Tổng quan",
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

const mobileSidebarCases = [
  { width: 390, height: 844, id: "mobile", expectBodyScroll: false },
  { width: 320, height: 560, id: "narrow", expectBodyScroll: false },
  { width: 768, height: 700, id: "tablet", expectBodyScroll: false },
  { width: 320, height: 420, id: "short-narrow", expectBodyScroll: true },
] as const;

type SidebarRect = { left: number; right: number; top: number; bottom: number };
type MobileSidebarGeometry = {
  pathname: string;
  links: { href: string | null; current: string | null; className: string }[];
  parts: { header: boolean; body: boolean; footer: boolean; active: boolean; preferences: boolean; account: boolean };
  rects: {
    sheet: SidebarRect;
    header: SidebarRect | null;
    body: SidebarRect | null;
    footer: SidebarRect | null;
    brand: SidebarRect | null;
    nav: SidebarRect | null;
    active: SidebarRect | null;
    preferences: SidebarRect | null;
    labels: SidebarRect[];
    controls: SidebarRect[];
    account: SidebarRect | null;
  };
  insets: { headerStart: number; headerEnd: number; bodyStart: number; bodyEnd: number; footerStart: number; footerEnd: number; bodyTop: number };
  overflow: { rootY: string; bodyY: string | null; ownerCount: number; bodyScrollWidth: number | null; bodyClientWidth: number | null; bodyScrollHeight: number | null; bodyClientHeight: number | null };
  rhythm: { headerToNavigation: number; navigationSectionGap: number; navigationSectionToken: number; footerGroupGap: number; footerGapToken: number };
};

function mobileSidebarInsetViolations(geometry: MobileSidebarGeometry) {
  const violations: string[] = [];
  const { sheet, header, body, footer, brand, nav, active, preferences, labels, controls, account } = geometry.rects;
  const expectedStart = geometry.insets.headerStart;
  const expectedEnd = geometry.insets.headerEnd;
  const within = (actual: number, expected: number) => Number.isFinite(actual) && Math.abs(actual - expected) <= 1;
  const enough = (actual: number, expected: number) => Number.isFinite(actual) && actual >= expected - 1;

  if (!geometry.parts.header) violations.push("missing SidebarHeader");
  if (!geometry.parts.body) violations.push("missing scrollable SidebarContent");
  if (!geometry.parts.footer) violations.push("missing SidebarFooter");
  if (!geometry.parts.active) violations.push("missing active navigation item");
  if (!geometry.parts.preferences) violations.push("missing preference group");
  if (!geometry.parts.account) violations.push("missing account trigger");
  if (geometry.overflow.rootY !== "hidden") violations.push("Sidebar root owns vertical scrolling");
  if (geometry.overflow.bodyY !== "auto") violations.push("SidebarContent does not own vertical scrolling");
  if (geometry.overflow.ownerCount !== 1) violations.push("Sidebar has multiple or missing vertical scroll owners");
  if (body && geometry.overflow.bodyScrollWidth! > geometry.overflow.bodyClientWidth!) violations.push("SidebarContent overflows horizontally");

  if (header && brand && !within(brand.left, header.left + expectedStart)) violations.push("brand does not align to the header content inset");
  if (body && nav && !within(nav.left, body.left + geometry.insets.bodyStart)) violations.push("navigation does not align to the SidebarContent inset");
  if (footer && preferences && !within(preferences.left, footer.left + geometry.insets.footerStart)) violations.push("preferences do not align to the footer content inset");
  if (footer && account && !within(account.left, footer.left + geometry.insets.footerStart)) violations.push("account trigger does not align to the footer content inset");
  if (header && body && !within(header.left + expectedStart, body.left + geometry.insets.bodyStart)) violations.push("header and body leading content axes differ");
  if (header && body && !within(header.right - expectedEnd, body.right - geometry.insets.bodyEnd)) violations.push("header and body trailing content axes differ");
  if (footer && body && !within(footer.left + geometry.insets.footerStart, body.left + geometry.insets.bodyStart)) violations.push("body and footer leading content axes differ");
  if (footer && body && !within(footer.right - geometry.insets.footerEnd, body.right - geometry.insets.bodyEnd)) violations.push("body and footer trailing content axes differ");

  if (active && (!enough(active.left - sheet.left, expectedStart) || !enough(sheet.right - active.right, expectedEnd))) violations.push("active navigation surface touches or crowds the Sidebar boundary");
  if (preferences && labels.some((label) => !enough(label.left - sheet.left, expectedStart))) violations.push("preference label touches or crowds the Sidebar boundary");
  if (preferences && controls.some((control) => !enough(sheet.right - control.right, expectedEnd))) violations.push("preference control touches or crowds the Sidebar boundary");
  if (footer && account && (!enough(account.left - sheet.left, expectedStart) || !enough(sheet.right - account.right, expectedEnd))) violations.push("account surface touches or crowds the Sidebar boundary");
  if (labels.some((label, index) => controls[index] && label.right > controls[index].left + 1)) violations.push("preference label overlaps its control");

  if (header && body && !within(geometry.rhythm.headerToNavigation, geometry.insets.bodyTop)) violations.push("header-to-navigation gap differs from the body spacing token");
  if (nav && !within(geometry.rhythm.navigationSectionGap, geometry.rhythm.navigationSectionToken)) violations.push("navigation sections do not use their declared spacing");
  if (footer && preferences && account && !within(geometry.rhythm.footerGroupGap, geometry.rhythm.footerGapToken)) violations.push("preferences and account do not follow the footer group spacing");
  return violations;
}

async function openMobileSidebar(page: Page, locale: Locale, theme: Theme, width: number, height: number) {
  const labels = copy[locale];
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: theme.toLowerCase() as "light" | "dark" });
  await page.goto(locale === "en" ? "dashboard/" : "vi/dashboard/");
  await page.getByRole("button", { name: labels.themeButton }).click();
  await page.getByRole("menuitemradio", { name: labels.themes[theme] }).click();
  await page.locator('[data-slot="sidebar-trigger"]').click();
  const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"][data-side="left"]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-state", "open");
  await sheet.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
  return sheet;
}

async function measureMobileSidebar(sheet: Locator): Promise<MobileSidebarGeometry> {
  return sheet.evaluate((element) => {
    const rect = (node: Element | null): SidebarRect | null => {
      if (!node) return null;
      const { left, right, top, bottom } = node.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const padding = (node: HTMLElement | null, property: "paddingInlineStart" | "paddingInlineEnd" | "paddingTop") =>
      node ? Number.parseFloat(getComputedStyle(node)[property]) : Number.NaN;
    const root = element as HTMLElement;
    const header = root.querySelector<HTMLElement>('[data-slot="sidebar-header"]');
    const body = root.querySelector<HTMLElement>('[data-slot="sidebar-content"]');
    const footer = root.querySelector<HTMLElement>('[data-slot="sidebar-footer"]');
    const nav = root.querySelector<HTMLElement>("nav");
    const active = nav?.querySelector<HTMLElement>('a[aria-current="page"]') ?? null;
    const preferences = root.querySelector<HTMLElement>(".mobile-preferences");
    const labels = preferences ? [...preferences.querySelectorAll<HTMLElement>(":scope > span")] : [];
    const controls = preferences ? [...preferences.querySelectorAll<HTMLElement>('[data-slot="dropdown-menu-trigger"]')] : [];
    const account = root.querySelector<HTMLElement>(".account-trigger-rail");
    const groups = nav ? [...nav.children] as HTMLElement[] : [];
    const scrollOwners = [root, ...root.querySelectorAll<HTMLElement>("*")].filter((node) => {
      const overflow = getComputedStyle(node).overflowY;
      return overflow === "auto" || overflow === "scroll";
    });
    const groupGap = groups.length > 1 && groups[0] && groups[1]
      ? groups[1].getBoundingClientRect().top - groups[0].getBoundingClientRect().bottom
      : Number.NaN;
    const footerGap = preferences && account
      ? account.getBoundingClientRect().top - preferences.getBoundingClientRect().bottom
      : Number.NaN;
    const headerBox = rect(header);
    const navBox = rect(nav);
    return {
      pathname: location.pathname,
      links: nav ? [...nav.querySelectorAll<HTMLAnchorElement>("a")].map((link) => ({ href: link.getAttribute("href"), current: link.getAttribute("aria-current"), className: link.className })) : [],
      parts: { header: !!header, body: !!body, footer: !!footer, active: !!active, preferences: !!preferences, account: !!account },
      rects: {
        sheet: rect(root)!, header: headerBox, body: rect(body), footer: rect(footer),
        brand: rect(header?.querySelector(".brand-lockup") ?? null), nav: navBox, active: rect(active),
        preferences: rect(preferences), labels: labels.map(rect).filter((value): value is SidebarRect => !!value),
        controls: controls.map(rect).filter((value): value is SidebarRect => !!value), account: rect(account),
      },
      insets: {
        headerStart: padding(header, "paddingInlineStart"), headerEnd: padding(header, "paddingInlineEnd"),
        bodyStart: padding(body, "paddingInlineStart"), bodyEnd: padding(body, "paddingInlineEnd"),
        footerStart: padding(footer, "paddingInlineStart"), footerEnd: padding(footer, "paddingInlineEnd"),
        bodyTop: padding(body, "paddingTop"),
      },
      overflow: {
        rootY: getComputedStyle(root).overflowY, bodyY: body ? getComputedStyle(body).overflowY : null,
        ownerCount: scrollOwners.length, bodyScrollWidth: body?.scrollWidth ?? null, bodyClientWidth: body?.clientWidth ?? null,
        bodyScrollHeight: body?.scrollHeight ?? null, bodyClientHeight: body?.clientHeight ?? null,
      },
      rhythm: {
        headerToNavigation: headerBox && navBox ? navBox.top - headerBox.bottom : Number.NaN,
        navigationSectionGap: groupGap,
        navigationSectionToken: groups.length > 1 && groups[0] && groups[1]
          ? Number.parseFloat(getComputedStyle(groups[0]).marginBlockEnd) + Number.parseFloat(getComputedStyle(groups[1]).marginBlockStart)
          : Number.NaN,
        footerGroupGap: footerGap,
        footerGapToken: footer ? Number.parseFloat(getComputedStyle(footer).rowGap) : Number.NaN,
      },
    };
  });
}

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

for (const locale of ["en", "vi"] as const) {
  for (const theme of ["Light", "Dark"] as const) {
    for (const viewport of mobileSidebarCases) {
      test(`mobile navigation Sheet keeps its child content inset and grouped: ${locale}-${theme}-${viewport.id}`, async ({ page }, testInfo: TestInfo) => {
        const sheet = await openMobileSidebar(page, locale, theme, viewport.width, viewport.height);
        const geometry = await measureMobileSidebar(sheet);
        const violations = mobileSidebarInsetViolations(geometry);

        expect(violations, JSON.stringify(geometry, null, 2)).toEqual([]);
        expect(geometry.rects.sheet.left).toBe(0);
        expect(geometry.rects.sheet.right).toBeLessThanOrEqual(viewport.width);
        expect(geometry.rects.footer!.bottom).toBeLessThanOrEqual(geometry.rects.sheet.bottom + 1);
        expect(geometry.rects.active!.left - geometry.rects.sheet.left).toBeGreaterThanOrEqual(geometry.insets.headerStart - 1);
        expect(geometry.rects.sheet.right - geometry.rects.active!.right).toBeGreaterThanOrEqual(geometry.insets.headerEnd - 1);
        expect(geometry.rects.labels).toHaveLength(2);
        expect(geometry.rects.controls).toHaveLength(2);
        expect(geometry.rects.body!.right - geometry.rects.body!.left).toBeLessThanOrEqual(viewport.width);
        await page.screenshot({ path: testInfo.outputPath(`mobile-sidebar-${locale}-${theme.toLowerCase()}-${viewport.id}-top.png`) });
        if (viewport.expectBodyScroll) {
          expect(geometry.overflow.bodyScrollHeight).toBeGreaterThan(geometry.overflow.bodyClientHeight!);
          const body = sheet.locator('[data-slot="sidebar-content"]');
          const footerTop = geometry.rects.footer!.top;
          await page.mouse.move((geometry.rects.body!.left + geometry.rects.body!.right) / 2, (geometry.rects.body!.top + geometry.rects.body!.bottom) / 2);
          await page.mouse.wheel(0, 300);
          await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
          await expect.poll(() => sheet.locator('[data-slot="sidebar-footer"]').evaluate((element) => element.getBoundingClientRect().top)).toBeCloseTo(footerTop, 0);
          await page.screenshot({ path: testInfo.outputPath(`mobile-sidebar-${locale}-${theme.toLowerCase()}-${viewport.id}-scrolled.png`) });
        }
      });
    }
  }
}

test("mobile sidebar inset regression assertions detect the former edge-to-edge composition", async ({ page }) => {
  const sheet = await openMobileSidebar(page, "en", "Light", 390, 844);
  const baseline = await measureMobileSidebar(sheet);
  expect(mobileSidebarInsetViolations(baseline)).toEqual([]);

  await page.addStyleTag({ content: `
    [data-slot="sidebar"][data-mobile="true"] [data-slot="sidebar-content"] { padding-inline: 0 !important; }
    [data-slot="sidebar"][data-mobile="true"] [data-slot="sidebar-footer"] { padding-inline: 0 !important; }
  ` });
  const mutated = await measureMobileSidebar(sheet);
  const failures = mobileSidebarInsetViolations(mutated);
  expect(failures).toEqual(expect.arrayContaining([
    "header and body leading content axes differ",
    "active navigation surface touches or crowds the Sidebar boundary",
    "preference label touches or crowds the Sidebar boundary",
    "preference control touches or crowds the Sidebar boundary",
    "account surface touches or crowds the Sidebar boundary",
  ]));
});

for (const locale of ["en", "vi"] as const) {
  test(`mobile sidebar utility menus remain operable and dismiss cleanly: ${locale}`, async ({ page }) => {
    const destinationLocale = locale === "en" ? "vi" : "en";
    const destinationLabels = copy[destinationLocale];
    const sheet = await openMobileSidebar(page, locale, "Light", 390, 844);
    const preferences = sheet.locator(".mobile-preferences");
    const menuTriggers = preferences.locator('[data-slot="dropdown-menu-trigger"]');
    const languageTrigger = menuTriggers.nth(0);

    await expect(languageTrigger).toBeVisible();
    await languageTrigger.click();
    const languageOptions = page.getByRole("menuitemradio");
    await expect(languageOptions).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(languageOptions.first()).toBeHidden();
    await expect(sheet).toBeVisible();
    await languageTrigger.click();
    const destinationLocaleOption = languageOptions.nth(locale === "en" ? 1 : 0);
    const destinationLanguage = (await destinationLocaleOption.textContent())?.trim();
    await destinationLocaleOption.click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("lang", locale === "en" ? "vi-VN" : "en-US");
    expect(destinationLanguage).toBeTruthy();
    const destinationPath = locale === "en"
      ? "/modern-web-engineering-demo/vi/dashboard/"
      : "/modern-web-engineering-demo/dashboard/";
    await page.waitForURL((url) => url.pathname === destinationPath);
    await expect(page.getByRole("heading", { name: destinationLabels.overviewHeading })).toBeVisible();

    await page.locator('[data-slot="sidebar-trigger"]').click();
    const reopened = page.locator('[data-slot="sidebar"][data-mobile="true"][data-side="left"]');
    await expect(reopened).toBeVisible();
    await expect(reopened).toHaveAttribute("data-state", "open");
    await reopened.evaluate(async (element) => {
      await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
    });
    const reopenedPreferences = reopened.locator(".mobile-preferences");
    const reopenedThemeTrigger = reopenedPreferences.locator('[data-slot="dropdown-menu-trigger"]').nth(1);
    await reopenedThemeTrigger.click();
    await expect(reopenedThemeTrigger).toHaveAttribute("aria-expanded", "true");
    const themeMenu = page.getByRole("menu");
    await expect(themeMenu).toBeVisible();
    await themeMenu.getByRole("menuitemradio", { name: destinationLabels.themes.Dark }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await reopened.locator(".sidebar-close-trigger").click();
    await expect(reopened).toBeHidden();
    await expect(page.locator('[data-slot="sidebar-trigger"]')).toBeFocused();
  });
}

for (const theme of ["Light", "Dark"] as const) {
  test(`desktop sidebar navigation and account stay inside the rail inset: ${theme}`, async ({ page }, testInfo: TestInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: theme.toLowerCase() as "light" | "dark" });
    await page.goto("dashboard/");
    await page.getByRole("button", { name: copy.en.themeButton }).click();
    await page.getByRole("menuitemradio", { name: copy.en.themes[theme] }).click();
    await expect(page.getByRole("menu")).toBeHidden();
    if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);
    const rail = page.locator(".desktop-rail");
    const geometry = await rail.evaluate((element) => {
      const rect = (node: Element) => {
        const bounds = node.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right };
      };
      const root = element as HTMLElement;
      const active = root.querySelector<HTMLElement>('a[aria-current="page"]')!;
      const account = root.querySelector<HTMLElement>(".account-trigger-rail")!;
      const rootRect = rect(root);
      return {
        rail: rootRect,
        insetStart: Number.parseFloat(getComputedStyle(root).paddingInlineStart),
        insetEnd: Number.parseFloat(getComputedStyle(root).paddingInlineEnd),
        active: rect(active),
        account: rect(account),
      };
    });
    expect(geometry.active.left - geometry.rail.left).toBeGreaterThanOrEqual(geometry.insetStart - 1);
    expect(geometry.rail.right - geometry.active.right).toBeGreaterThanOrEqual(geometry.insetEnd - 1);
    expect(Math.abs(geometry.active.left - geometry.account.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(geometry.active.right - geometry.account.right)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`desktop-sidebar-${theme.toLowerCase()}.png`) });
  });
}
