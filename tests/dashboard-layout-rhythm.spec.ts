import { expect, test, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const scenarios = [
  { locale: "en" as const, theme: "Light" as const, width: 1440 },
  { locale: "vi" as const, theme: "Dark" as const, width: 1121 },
  { locale: "vi" as const, theme: "Dark" as const, width: 390 },
];

async function openDashboard(page: Page, locale: Locale, theme: Theme, width: number) {
  await page.setViewportSize({ width, height: 960 });
  await page.goto(locale === "vi" ? "vi/dashboard/" : "dashboard/");
  const themeButton = page.getByRole("button", { name: locale === "vi" ? "Chọn giao diện màu" : "Choose color theme" });
  await themeButton.click();
  await page.getByRole("menuitemradio", { name: theme === "Dark" ? locale === "vi" ? "Tối" : "Dark" : locale === "vi" ? "Sáng" : "Light" }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

test("dashboard sections with the same grid row share a top alignment axis", async ({ page }) => {
  for (const scenario of scenarios) {
    await openDashboard(page, scenario.locale, scenario.theme, scenario.width);
    const positions = await page.evaluate(() => {
      const top = (id: string) => document.querySelector<HTMLElement>(`section[aria-labelledby="${id}"]`)!.getBoundingClientRect().top;
      return {
        projectProgress: top("project-progress-heading"),
        upcoming: top("upcoming-heading"),
        workByStatus: top("work-status-heading"),
        recentActivity: top("activity-heading"),
      };
    });

    if (scenario.width > 1120) {
      expect(Math.abs(positions.projectProgress - positions.upcoming), `${scenario.width}px first dashboard row`).toBeLessThanOrEqual(1);
      expect(Math.abs(positions.workByStatus - positions.recentActivity), `${scenario.locale}/${scenario.theme}/${scenario.width}px second dashboard row`).toBeLessThanOrEqual(1);
      await page.locator(".dashboard-grid").screenshot({ path: `test-results/dashboard-rhythm-${scenario.locale}-${scenario.width}.png` });
    } else {
      expect(positions.projectProgress).toBeLessThan(positions.workByStatus);
      expect(positions.workByStatus).toBeLessThan(positions.upcoming);
      expect(positions.upcoming).toBeLessThan(positions.recentActivity);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(scenario.width);
      await page.locator(".dashboard-grid").screenshot({ path: `test-results/dashboard-rhythm-${scenario.locale}-${scenario.width}.png` });
    }
  }
});

test("project progress tracks share a fixed comparison column", async ({ page }) => {
  for (const scenario of scenarios.filter((item) => item.width > 1120)) {
    await openDashboard(page, scenario.locale, scenario.theme, scenario.width);
    const tracks = page.locator('section[aria-labelledby="project-progress-heading"] .plain-list .list-row .progress-line');
    const bounds = await tracks.evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { x: rect.x, width: rect.width, display: getComputedStyle(node).display };
    }));
    expect(bounds.length, `${scenario.locale}/${scenario.theme}/${scenario.width}px should render project tracks`).toBeGreaterThan(1);
    const xValues = bounds.map((item) => item.x);
    const widths = bounds.map((item) => item.width);
    const xSpread = Math.max(...xValues) - Math.min(...xValues);
    const widthSpread = Math.max(...widths) - Math.min(...widths);
    console.log(`${scenario.locale}/${scenario.theme}/${scenario.width}px progress track x=${xValues.join(",")}; width=${widths.join(",")}`);
    expect(xSpread, `${scenario.locale}/${scenario.theme}/${scenario.width}px track column alignment`).toBeLessThanOrEqual(1);
    expect(widthSpread, `${scenario.locale}/${scenario.theme}/${scenario.width}px track width consistency`).toBeLessThanOrEqual(1);
    await tracks.first().screenshot({ path: `test-results/project-progress-track-${scenario.locale}-${scenario.width}.png` });
  }
});
