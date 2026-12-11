import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

const copy = {
  en: {
    themeButton: "Choose color theme",
    light: "Light",
    dark: "Dark",
    account: "Account: Olivia Chen",
    menuSettings: "Settings",
    help: "Help center",
    signOut: "Sign out",
    mobileNavigation: "Open navigation",
  },
  vi: {
    themeButton: "Chọn giao diện màu",
    light: "Sáng",
    dark: "Tối",
    account: "Tài khoản: Olivia Chen",
    menuSettings: "Cài đặt",
    help: "Trung tâm trợ giúp",
    signOut: "Đăng xuất",
    mobileNavigation: "Mở điều hướng",
  },
} as const;

async function centerDelta(first: Locator, second: Locator, axis: "x" | "y") {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  expect(a, "first alignment box should be visible").not.toBeNull();
  expect(b, "second alignment box should be visible").not.toBeNull();
  const aCenter = axis === "x" ? a!.x + a!.width / 2 : a!.y + a!.height / 2;
  const bCenter = axis === "x" ? b!.x + b!.width / 2 : b!.y + b!.height / 2;
  return Math.abs(aCenter - bCenter);
}

async function expectCompactAvatarCentered(button: Locator, avatar: Locator, context: string) {
  expect(await centerDelta(button, avatar, "x"), `${context}: avatar center matches compact button`).toBeLessThanOrEqual(1);
  expect(await centerDelta(button, avatar, "y"), `${context}: avatar center matches compact button`).toBeLessThanOrEqual(1);
  await expect(button).toHaveCSS("justify-content", "center");
}

async function expectActiveAtPointerDown(page: Page, trigger: Locator, context: string) {
  await trigger.evaluate((element) => {
    Reflect.set(window, "__daymarkActiveAtPointerDown", null);
    element.addEventListener("pointerdown", () => {
      Reflect.set(window, "__daymarkActiveAtPointerDown", element.matches(":active"));
    }, { capture: true, once: true });
  });
  await trigger.hover();
  await page.mouse.down();
  expect(await page.evaluate(() => Reflect.get(window, "__daymarkActiveAtPointerDown")), context).toBe(true);
}

async function expectRailContentsAligned(button: Locator, avatar: Locator, identity: Locator, chevron: Locator, context: string) {
  const justifyContent = await button.evaluate((element) => getComputedStyle(element).justifyContent);
  expect(justifyContent, `${context}: rail alignment remains intentionally start-aligned`).toMatch(/start$/);
  expect(await centerDelta(avatar, identity, "y"), `${context}: identity aligns with avatar row`).toBeLessThanOrEqual(1);
  expect(await centerDelta(avatar, chevron, "y"), `${context}: chevron aligns with avatar row`).toBeLessThanOrEqual(1);
}

async function selectTheme(page: Page, locale: "en" | "vi", theme: "light" | "dark") {
  await page.getByRole("button", { name: copy[locale].themeButton }).click();
  await page.getByRole("menuitemradio", { name: theme === "light" ? copy[locale].light : copy[locale].dark }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function inspectDesktopFooter(page: Page, testInfo: TestInfo, locale: "en" | "vi", theme: "light" | "dark") {
  const compactAccount = page.locator(".workspace-topbar .account-trigger");
  const compactAvatar = compactAccount.locator('[data-slot="avatar"]');
  const footer = page.locator('.desktop-rail [data-slot="sidebar-footer"].rail-bottom');
  const note = footer.locator('[role="note"]');
  const iconFrame = note.locator(".rail-tip-mark");
  const infoIcon = iconFrame.locator("svg");
  const copyBlock = note.locator(".rail-tip-copy");
  const account = footer.getByRole("button", { name: copy[locale].account });
  const avatar = account.locator('[data-slot="avatar"]');
  const identity = account.locator(".account-trigger-copy");
  const chevron = account.locator(":scope > svg");

  await expect(footer).toBeVisible();
  await expect(compactAccount).toBeVisible();
  await expectCompactAvatarCentered(compactAccount, compactAvatar, `${locale}/${theme} compact default`);
  await compactAccount.screenshot({ path: testInfo.outputPath(`compact-account-${locale}-${theme}.png`) });
  await compactAccount.hover();
  await expectCompactAvatarCentered(compactAccount, compactAvatar, `${locale}/${theme} compact hover`);

  // Tab from the final preceding toolbar control so the browser applies keyboard focus-visible styling.
  await page.getByRole("button", { name: copy[locale].themeButton }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(compactAccount).toBeFocused();
  expect(await compactAccount.evaluate((element) => element.matches(":focus-visible")), `${locale}/${theme} compact trigger receives keyboard focus-visible`).toBe(true);
  await expectCompactAvatarCentered(compactAccount, compactAvatar, `${locale}/${theme} compact focus-visible`);
  await compactAccount.screenshot({ path: testInfo.outputPath(`compact-account-focus-${locale}-${theme}.png`) });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: copy[locale].menuSettings })).toBeVisible();
  await expectCompactAvatarCentered(compactAccount, compactAvatar, `${locale}/${theme} compact open`);
  await compactAccount.screenshot({ path: testInfo.outputPath(`compact-account-open-${locale}-${theme}.png`) });
  await page.keyboard.press("Escape");
  await expect(compactAccount).toHaveAttribute("aria-expanded", "false");
  await expectActiveAtPointerDown(page, compactAccount, `${locale}/${theme} compact trigger is active at pointerdown`);
  await expectCompactAvatarCentered(compactAccount, compactAvatar, `${locale}/${theme} compact pressed/open`);
  await page.mouse.up();
  if (await compactAccount.getAttribute("aria-expanded") === "true") {
    await page.keyboard.press("Escape");
    await expect(compactAccount).toHaveAttribute("aria-expanded", "false");
  }
  await expect(note).toContainText(locale === "en" ? "Demo only" : "Bản demo");
  await expect(infoIcon).toHaveAttribute("aria-hidden", "true");
  await expect(iconFrame).toHaveCSS("width", "32px");
  await expect(iconFrame).toHaveCSS("height", "32px");
  await expect(account).toHaveCSS("min-height", "48px");
  await expect(avatar).toHaveAttribute("data-size", "default");
  await expect(identity.locator(".account-trigger-name")).toHaveText("Olivia Chen");
  await expect(identity.locator(".account-trigger-email")).toHaveText("olivia@daymark.studio");
  await expect(chevron).toBeVisible();
  await expectRailContentsAligned(account, avatar, identity, chevron, `${locale}/${theme} rail default`);

  expect(await centerDelta(iconFrame, infoIcon, "x"), "informational icon centers in its frame horizontally").toBeLessThanOrEqual(1);
  expect(await centerDelta(iconFrame, infoIcon, "y"), "informational icon centers in its frame vertically").toBeLessThanOrEqual(1);
  expect(await centerDelta(iconFrame, copyBlock, "y"), "notice copy aligns with its icon row").toBeLessThanOrEqual(1);
  expect(await centerDelta(iconFrame, avatar, "x"), "notice icon and account avatar share a horizontal center").toBeLessThanOrEqual(1);
  expect(await centerDelta(avatar, identity, "y"), "account identity aligns with the avatar row").toBeLessThanOrEqual(1);
  expect(await centerDelta(avatar, chevron, "y"), "account chevron aligns with the avatar row").toBeLessThanOrEqual(1);

  const insets = await page.evaluate(() => {
    const footer = document.querySelector('.desktop-rail [data-slot="sidebar-footer"].rail-bottom')!;
    const icon = footer.querySelector(".rail-tip-mark")!.getBoundingClientRect();
    const note = footer.querySelector('[role="note"]')!.getBoundingClientRect();
    const account = footer.querySelector(".account-trigger-rail")!;
    const accountRect = account.getBoundingClientRect();
    const avatarRect = account.querySelector('[data-slot="avatar"]')!.getBoundingClientRect();
    const email = account.querySelector(".account-trigger-email")!;
    return {
      noteStart: icon.left - note.left,
      accountStart: avatarRect.left - accountRect.left,
      notePadding: getComputedStyle(footer.querySelector('[role="note"]')!).paddingInlineStart,
      accountPadding: getComputedStyle(account).paddingInlineStart,
      emailOverflows: email.scrollWidth > email.clientWidth,
    };
  });
  expect(insets.noteStart).toBe(8);
  expect(insets.accountStart).toBe(8);
  expect(insets.notePadding).toBe("8px");
  expect(insets.accountPadding).toBe("7px");
  expect(insets.emailOverflows).toBe(false);
  await footer.screenshot({ path: testInfo.outputPath(`sidebar-footer-${locale}-${theme}.png`) });

  const mutedSurface = await page.evaluate((resolvedTheme) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = resolvedTheme === "dark" ? "color-mix(in oklab, var(--muted) 50%, transparent)" : "var(--muted)";
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, theme);
  await account.hover();
  await expectRailContentsAligned(account, avatar, identity, chevron, `${locale}/${theme} rail hover`);
  await expect(account).toHaveCSS("background-color", mutedSurface);
  await page.keyboard.press("Escape");

  await account.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(account).toBeFocused();
  expect(await account.evaluate((element) => element.matches(":focus-visible")), `${locale}/${theme} rail trigger receives keyboard focus-visible`).toBe(true);
  await expectRailContentsAligned(account, avatar, identity, chevron, `${locale}/${theme} rail focus-visible`);
  await account.screenshot({ path: testInfo.outputPath(`rail-account-focus-${locale}-${theme}.png`) });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: copy[locale].menuSettings })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: copy[locale].help })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: copy[locale].signOut })).toBeVisible();
  await expectRailContentsAligned(account, avatar, identity, chevron, `${locale}/${theme} rail open`);
  await page.keyboard.press("Escape");
  await expect(account).toHaveAttribute("aria-expanded", "false");
  await expectActiveAtPointerDown(page, account, `${locale}/${theme} rail trigger is active at pointerdown`);
  await expectRailContentsAligned(account, avatar, identity, chevron, `${locale}/${theme} rail pressed/open`);
  await page.mouse.up();
  if (await account.getAttribute("aria-expanded") === "true") {
    await page.keyboard.press("Escape");
    await expect(account).toHaveAttribute("aria-expanded", "false");
  }
}

test("desktop sidebar footer and compact account trigger keep their alignment contracts", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const locale of ["en", "vi"] as const) {
    for (const theme of ["light", "dark"] as const) {
      await page.goto(locale === "vi" ? "vi/settings/" : "settings/");
      await selectTheme(page, locale, theme);
      await inspectDesktopFooter(page, testInfo, locale, theme);
    }
  }
});

test("mobile navigation keeps a full-width account footer and functional account menu", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("settings/");
  await page.getByRole("button", { name: copy.en.mobileNavigation }).click();

  const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
  const account = sheet.getByRole("button", { name: copy.en.account });
  await expect(account).toBeVisible();
  await sheet.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
  const [sheetBox, accountBox] = await Promise.all([sheet.boundingBox(), account.boundingBox()]);
  expect(sheetBox).not.toBeNull();
  expect(accountBox).not.toBeNull();
  expect(accountBox!.width).toBeGreaterThan(200);
  expect(accountBox!.x).toBeGreaterThanOrEqual(sheetBox!.x - 1);
  expect(accountBox!.x + accountBox!.width).toBeLessThanOrEqual(sheetBox!.x + sheetBox!.width + 1);
  await expect(account.locator('[data-slot="avatar"]')).toHaveCSS("width", "32px");
  await account.click();
  await expect(page.getByRole("menuitem", { name: copy.en.help })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("sidebar-account-mobile.png") });
});
