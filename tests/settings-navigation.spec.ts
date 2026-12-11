import { expect, test, type TestInfo } from "@playwright/test";

const localeCopy = {
  en: {
    themeButton: "Choose color theme",
    light: "Light",
    dark: "Dark",
    profile: "Profile",
    preferences: "Preferences",
    notifications: "Notifications",
  },
  vi: {
    themeButton: "Chọn giao diện màu",
    light: "Sáng",
    dark: "Tối",
    profile: "Hồ sơ",
    preferences: "Tùy chọn",
    notifications: "Thông báo",
  },
} as const;

test("Settings tabs retain navigation state, spacing, and keyboard behavior in both themes and locales", async ({ page }, testInfo: TestInfo) => {
  for (const locale of ["en", "vi"] as const) {
    for (const theme of ["light", "dark"] as const) {
      for (const viewport of [
        { name: "desktop", width: 1440, height: 1000 },
        { name: "mobile", width: 390, height: 844 },
      ]) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(locale === "vi" ? "vi/settings/" : "settings/");

        const copy = localeCopy[locale];
        await page.getByRole("button", { name: copy.themeButton }).click();
        await page.getByRole("menuitemradio", { name: theme === "light" ? copy.light : copy.dark }).click();
        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
        else await expect(page.locator("html")).not.toHaveClass(/dark/);

        const list = page.locator(".settings-tabs");
        const tabs = list.getByRole("tab");
        await expect(tabs).toHaveCount(3);
        await expect(list).toHaveAttribute("aria-orientation", "vertical");
        const profile = tabs.nth(0);
        const preferences = tabs.nth(1);
        const notifications = tabs.nth(2);
        await expect(profile).toHaveAccessibleName(copy.profile);
        await expect(preferences).toHaveAccessibleName(copy.preferences);
        await expect(notifications).toHaveAccessibleName(copy.notifications);
        await expect(profile).toHaveAttribute("data-state", "active");
        const expectedAccent = await page.locator("html").evaluate(() => {
          const probe = document.createElement("span");
          probe.style.backgroundColor = "var(--accent)";
          document.body.append(probe);
          const value = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return value;
        });
        await expect.poll(() => profile.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(expectedAccent);

        const activeStyle = await profile.evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            background: style.backgroundColor,
            color: style.color,
            expectedColor: (() => {
              const probe = document.createElement("span");
              probe.style.color = "var(--foreground)";
              document.body.append(probe);
              const value = getComputedStyle(probe).color;
              probe.remove();
              return value;
            })(),
            height: rect.height,
            paddingInlineStart: style.paddingInlineStart,
            gap: style.columnGap,
          };
        });
        expect(activeStyle.background).not.toBe("rgba(0, 0, 0, 0)");
        expect(activeStyle.background).toBe(expectedAccent);
        expect(activeStyle.color).toBe(activeStyle.expectedColor);
        expect(activeStyle.height).toBe(38);
        expect(activeStyle.paddingInlineStart).toBe("10px");
        expect(activeStyle.gap).toBe("10px");

        const boxes = await tabs.evaluateAll((elements) => elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return { y: rect.y, height: rect.height };
        }));
        expect(boxes.every((box) => box.height === 38)).toBe(true);
        expect(boxes[1].y - boxes[0].y - boxes[0].height).toBe(4);
        expect(boxes[2].y - boxes[1].y - boxes[1].height).toBe(4);
        await list.screenshot({
          path: testInfo.outputPath(`settings-navigation-${locale}-${theme}-${viewport.name}.png`),
        });

        await preferences.hover();
        const mutedSurface = await page.locator("html").evaluate(() => {
          const probe = document.createElement("span");
          probe.style.backgroundColor = "var(--muted)";
          document.body.append(probe);
          const value = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return value;
        });
        await expect(preferences).toHaveCSS("background-color", mutedSurface);
        await notifications.click();
        await expect(notifications).toHaveAttribute("data-state", "active");
        await expect(page.getByRole("heading", { name: locale === "en" ? "Email notifications" : "Thông báo qua email" })).toBeVisible();

        await profile.click();
        await profile.press("ArrowDown");
        await expect(preferences).toHaveAttribute("data-state", "active");
        await expect(preferences).toBeFocused();
        const focusRing = await preferences.evaluate((element) => getComputedStyle(element).boxShadow);
        expect(focusRing).not.toBe("none");
        if (locale === "en" && theme === "dark" && viewport.name === "desktop") {
          await preferences.screenshot({ path: testInfo.outputPath("settings-navigation-keyboard-focus-dark.png") });
        }

        if (viewport.name === "desktop") {
          const sidebarActive = page.locator('.desktop-rail .nav-link[data-active="true"]');
          const navigationBackground = await sidebarActive.evaluate((element) => getComputedStyle(element).backgroundColor);
          expect(activeStyle.background).toBe(navigationBackground);
        } else {
          const listBounds = await list.boundingBox();
          expect(listBounds?.width).toBeLessThanOrEqual(viewport.width - 40);
          await expect(list).not.toHaveCSS("overflow-x", "auto");
        }

        if (locale === "vi" && theme === "light" && viewport.name === "mobile") {
          await page.screenshot({ path: testInfo.outputPath("settings-page-vietnamese-mobile.png"), fullPage: true });
        }
      }
    }
  }
});

test("horizontal task-view Tabs still expose their Radix active state", async ({ page }, testInfo: TestInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("tasks/");

  const list = page.locator(".task-view-tabs [role='tablist']");
  const listTab = list.getByRole("tab", { name: "List" });
  const boardTab = list.getByRole("tab", { name: "Board" });
  await expect(list).toHaveAttribute("aria-orientation", "horizontal");
  await expect(listTab).toHaveAttribute("data-state", "active");
  await expect(listTab).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(boardTab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  await listTab.click();
  await listTab.press("ArrowRight");
  await expect(boardTab).toHaveAttribute("data-state", "active");
  await expect(boardTab).toBeFocused();
  await expect(boardTab).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(listTab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.screenshot({ path: testInfo.outputPath("task-view-tabs-keyboard-active.png") });
});
