import { expect, test } from "@playwright/test";

const routeCases = [
  { route: "tasks/", widths: [390, 820, 821, 900, 921, 922, 939, 940, 1009, 1010, 1023, 1024, 1120, 1121, 1440] },
  { route: "dashboard/", widths: [821, 940, 1009, 1010, 1023, 1024] },
  { route: "projects/", widths: [821, 940, 1009, 1010, 1023, 1024] },
  { route: "settings/", widths: [821, 940, 1009, 1010, 1023, 1024] },
  { route: "vi/tasks/", widths: [821, 900, 939, 940, 1000, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1023, 1024] },
  { route: "vi/dashboard/", widths: [821, 940, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1023, 1024] },
  { route: "vi/projects/", widths: [821, 940, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1023, 1024] },
  { route: "vi/settings/", widths: [821, 940, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1023, 1024] },
];

for (const { route, widths } of routeCases) {
  for (const width of widths) {
    const themes = route === "tasks/" && width === 821 ? ["light", "dark"] : ["light"];
    for (const theme of themes) {
      test(`${route} workspace toolbar stays inside its content inset at ${width}px in ${theme} theme`, async ({ page }) => {
      if (theme === "dark") {
        await page.addInitScript(() => window.localStorage.setItem("daymark-theme", "dark"));
      }
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);

      const topbar = page.locator(".workspace-topbar");
      await expect(topbar).toBeVisible();

      const geometry = await topbar.evaluate((element) => {
        const topbarRect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const insetLeft = Number.parseFloat(style.paddingLeft);
        const insetRight = Number.parseFloat(style.paddingRight);
        const actions = element.querySelector(".topbar-actions");
        const visibleActions = [...(actions?.children ?? [])]
          .filter((child) => getComputedStyle(child).display !== "none")
          .map((child) => {
            const rect = child.getBoundingClientRect();
            return { left: rect.left, right: rect.right };
          });

        return {
          theme: document.documentElement.dataset.theme,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
          leftBoundary: topbarRect.left + insetLeft,
          rightBoundary: topbarRect.right - insetRight,
          visibleActions,
        };
      });

      expect(geometry.theme).toBe(theme);
      expect(geometry.documentWidth, "the page must not gain horizontal overflow").toBeLessThanOrEqual(
        geometry.viewportWidth + 1,
      );
      for (const [index, action] of geometry.visibleActions.entries()) {
        expect(action.left, `toolbar action ${index} must remain inside the left content inset`).toBeGreaterThanOrEqual(
          geometry.leftBoundary - 1,
        );
        expect(action.right, `toolbar action ${index} must preserve the right content inset`).toBeLessThanOrEqual(
          geometry.rightBoundary + 1,
        );
      }

      if (route === "tasks/" && width === 821 && theme === "light") {
        await page.screenshot({ path: "test-results/visual-review/tasks-821-full-after.png", fullPage: true });
        await page.screenshot({ path: "test-results/visual-review/tasks-821-viewport-after.png" });
        await topbar.screenshot({ path: "test-results/visual-review/tasks-821-topbar-after.png" });
      }
      if (route === "tasks/" && width === 821 && theme === "dark") {
        await page.screenshot({ path: "test-results/visual-review/tasks-821-dark-after.png", fullPage: true });
        await topbar.screenshot({ path: "test-results/visual-review/tasks-821-dark-topbar-after.png" });
      }
      if (route === "vi/tasks/" && width === 1000) {
        await page.screenshot({ path: "test-results/visual-review/tasks-vi-1000-full-after.png", fullPage: true });
        await topbar.screenshot({ path: "test-results/visual-review/tasks-vi-1000-topbar-after.png" });
      }
      });
    }
  }
}
