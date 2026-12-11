import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

mkdirSync("screenshots", { recursive: true });
const canonicalMarkVersion = createHash("sha256")
  .update(readFileSync("public/mark.svg", "utf8").replace(/\r\n/g, "\n"))
  .digest("hex")
  .slice(0, 12);
const browserIssues = new WeakMap<object, string[]>();
const browserOrigin = process.env.PLAYWRIGHT_BASE_URL ? new URL(process.env.PLAYWRIGHT_BASE_URL).origin : "http://127.0.0.1:4173";

test.beforeEach(({ page }) => {
  const issues: string[] = [];
  browserIssues.set(page, issues);
  page.on("pageerror", (error) => issues.push(`page error: ${error.message}`));
  page.on("console", (message) => { if (message.type() === "error") issues.push(`console error: ${message.text()}`); });
  page.on("response", (response) => { if (new URL(response.url()).origin === browserOrigin && response.status() >= 400) issues.push(`HTTP ${response.status()}: ${response.url()}`); });
});

test.afterEach(({ page }) => {
  expect(browserIssues.get(page)).toEqual([]);
});

test("brand mark is canonical across the interface and nested-route favicon", async ({ page }) => {
  for (const route of ["projects/", "vi/projects/"]) {
    const locale = route.startsWith("vi/") ? "vi" : "en";
    for (const theme of ["light", "dark"] as const) {
      await page.goto(route);
      await page.evaluate((value) => localStorage.setItem("daymark-theme", value), theme);
      await page.reload();

      const mark = page.locator("img.brand-mark").first();
      await expect(mark).toBeVisible();
      await expect(page.locator('link[rel~="icon"]')).toHaveCount(1);

      const urls = await page.evaluate(() => ({
        favicon: (document.querySelector('link[rel~="icon"]') as HTMLLinkElement).href,
        brand: (document.querySelector("img.brand-mark") as HTMLImageElement).src,
        path: location.pathname,
        theme: document.documentElement.dataset.theme,
      }));
      const favicon = new URL(urls.favicon);
      const routeSegments = urls.path.split("/").filter(Boolean);
      const basePathSegment = routeSegments[0] === "vi" ? routeSegments[1] : routeSegments[0];
      expect(favicon.pathname).toBe(`/${basePathSegment}/mark.svg`);
      expect(favicon.searchParams.get("v")).toBe(canonicalMarkVersion);
      expect(urls.brand).toBe(urls.favicon);
      expect(urls.theme).toBe(theme);

      const iconResponse = await page.request.get(urls.favicon);
      expect(iconResponse.status()).toBe(200);
      expect(iconResponse.headers()["content-type"]).toContain("image/svg+xml");
      const svg = await iconResponse.text();
      expect(svg).toContain('viewBox="0 0 64 64"');
      expect(svg).toContain("rotate(-8 32 32)");

      const paint = await mark.evaluate((element) => {
        const image = element as HTMLImageElement;
        const style = getComputedStyle(image);
        return { loaded: image.complete && image.naturalWidth > 0, naturalWidth: image.naturalWidth, filter: style.filter };
      });
      expect(paint.loaded).toBe(true);
      expect(paint.filter).toBe(theme === "dark" ? "invert(1)" : "none");

      for (const size of [16, 32]) {
        await mark.evaluate((element, dimension) => {
          (element as HTMLImageElement).style.width = `${dimension}px`;
          (element as HTMLImageElement).style.height = `${dimension}px`;
          (element as HTMLImageElement).style.flexBasis = `${dimension}px`;
        }, size);
        const bounds = await mark.boundingBox();
        expect(bounds?.width).toBe(size);
        expect(bounds?.height).toBe(size);
        await mark.screenshot({ path: test.info().outputPath(`brand-${locale}-${theme}-${size}.png`) });
      }
      await mark.evaluate((element) => {
        (element as HTMLImageElement).style.removeProperty("width");
        (element as HTMLImageElement).style.removeProperty("height");
        (element as HTMLImageElement).style.removeProperty("flex-basis");
      });
    }
  }
});

test("landing page introduces Daymark and adapts to a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /projects, tasks, and what's next/i })).toBeVisible();
  await expect(page.getByText("Illustrative demo pricing. No payment is processed.", { exact: true })).toBeVisible();
  await expect(page.getByText("No payment details are required to try the demo.", { exact: true })).toBeVisible();
  const ctaColors = await page.locator("#product .hero-actions a[data-slot=button]").first().evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--primary-foreground)";
    document.body.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    return { actual: getComputedStyle(element).color, expected };
  });
  expect(ctaColors.actual).toBe(ctaColors.expected);
  await expect(page.locator("#product").getByRole("link", { name: /explore the workspace/i })).toBeVisible();
  await page.screenshot({ path: "screenshots/landing-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: /projects, tasks, and what's next/i })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "screenshots/landing-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto("vi/");
  await expect(page.getByRole("heading", { name: /Dự án, công việc, và bước tiếp theo\./ })).toBeVisible();
  await expect(page.getByText("Dữ liệu mẫu được lưu trong trình duyệt này.")).toBeVisible();
  await expect(page.getByText("Không cần cung cấp thông tin thanh toán để dùng thử bản demo.", { exact: true })).toBeVisible();
  await page.screenshot({ path: "screenshots/landing-vietnamese-desktop.png", fullPage: true });
});

test("workspace routes load directly and survive refresh", async ({ page }) => {
  for (const route of ["dashboard/", "projects/", "tasks/", "settings/", "sign-in/", "sign-up/", "forgot-password/"]) {
    await page.goto(route);
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await page.reload();
    await expect(page.locator("h1, h2").first()).toBeVisible();
  }
  await page.goto("dashboard/");
  await page.screenshot({ path: "screenshots/dashboard-light.png", fullPage: true });
  await page.goto("dev/ui/");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});

test("localized static routes preserve English and Vietnamese across navigation and refresh", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("vi/dashboard/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi-VN");
  await expect(page.getByRole("heading", { name: "Tổng quan", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Ngôn ngữ: Tiếng Việt" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(2);
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/modern-web-engineering-demo/dashboard/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  await page.goto("en-gb/dashboard/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await expect(page.getByRole("button", { name: "Language: English" })).toBeVisible();
  await page.getByRole("button", { name: "Language: English" }).click();
  await page.getByRole("menuitemradio", { name: "Tiếng Việt" }).click();
  await expect(page).toHaveURL(/\/vi\/dashboard\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "vi-VN");
  await page.getByRole("button", { name: "Chọn giao diện màu" }).click();
  await page.getByRole("menuitemradio", { name: "Tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Chọn giao diện màu" }).click();
  const openMenu = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
  await expect(openMenu).toBeVisible();
  const menuColors = await openMenu.evaluate((element) => ({ background: getComputedStyle(element).backgroundColor, token: getComputedStyle(document.documentElement).getPropertyValue("--popover").trim() }));
  expect(menuColors.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(menuColors.token).not.toBe("");
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "screenshots/dashboard-vietnamese-dark.png", fullPage: true });
});
test("theme menu persists dark appearance and the command palette navigates", async ({ page }) => {
  await page.goto("dashboard/");
  await page.getByRole("button", { name: "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByText("Updates from your workspace")).toBeVisible();
  await page.screenshot({ path: "screenshots/components/notifications-menu-dark-1440.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByText("Updates from your workspace")).toBeHidden();
  await page.mouse.move(500, 120);
  await expect(page.getByText("Appearance")).toBeHidden();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: "screenshots/dashboard-dark.png", fullPage: true });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Search Daymark" })).toBeVisible();
  await page.screenshot({ path: "screenshots/components/command-palette-dark-1440.png" });
  await page.getByPlaceholder("Type a page or action…").fill("projects");
  await page.getByRole("option", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
});

test("projects support search, filtering, creation, selection, and deletion", async ({ page }) => {
  await page.goto("projects/");
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
  await page.getByRole("textbox", { name: "Search projects" }).fill("Atlas");
  await expect(page.getByRole("link", { name: "Atlas redesign" })).toBeVisible();
  await expect(page.getByText("Billing foundation")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search projects" }).clear();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Previous page" }).click();
  await page.getByRole("combobox", { name: "Filter by status" }).click();
  await page.getByRole("option", { name: "At risk" }).click();
  await expect(page.getByRole("link", { name: "Mobile onboarding" })).toBeVisible();
  await expect(page.getByText("Atlas redesign")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Filter by status" }).click();
  await page.getByRole("option", { name: "All statuses" }).click();
  await page.getByRole("combobox", { name: "Sort projects" }).click();
  await page.getByRole("option", { name: "Name" }).click();
  await page.getByRole("button", { name: "Actions for Atlas redesign" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.screenshot({ path: "screenshots/components/project-row-actions-light-1440.png" });
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "screenshots/projects.png", fullPage: true });
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Demo launch plan");
  await page.getByLabel("Description").fill("Coordinate the public demo release.");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("textbox", { name: "Search projects" }).fill("Demo launch plan");
  await expect(page.getByRole("link", { name: "Demo launch plan" })).toBeVisible();
  await page.getByRole("textbox", { name: "Search projects" }).clear();
  await page.getByRole("checkbox", { name: "Select Demo launch plan" }).check();
  await page.getByRole("button", { name: "Delete 1" }).click();
  await page.getByRole("button", { name: "Delete projects" }).click();
  await expect(page.getByRole("link", { name: "Demo launch plan" })).toHaveCount(0);
});

test("tasks support create, details, edit, filters, and board movement", async ({ page }) => {
  await page.goto("tasks/");
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Task name").fill("Check responsive handoff");
  await page.getByLabel("Description").fill("Review the tablet and mobile layouts.");
  await page.getByRole("combobox").filter({ hasText: "Olivia Chen" }).click();
  await page.getByRole("option", { name: "Jordan Miles" }).click();
  await page.getByRole("button", { name: /Dec 18, 2026/ }).click();
  await expect(page.locator('[data-day="12/22/2026"]')).toBeVisible();
  await page.locator('[data-day="12/22/2026"]').click();
  await expect(page.getByRole("button", { name: /Dec 22, 2026/ })).toBeVisible();
  await page.getByRole("button", { name: "Create task" }).click();
  await page.getByRole("textbox", { name: "Search tasks" }).fill("Check responsive handoff");
  await expect(page.getByRole("button", { name: /open task Check responsive handoff/i })).toBeVisible();
  await page.getByRole("textbox", { name: "Search tasks" }).clear();
  await page.getByRole("tab", { name: "Board" }).click();
  await expect(page.getByText("Task created")).toBeHidden({ timeout: 6000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: "screenshots/tasks-board.png", fullPage: true });
  const card = page.getByRole("button", { name: /open task Map the account setup flow/i });
  const reviewColumn = page.getByRole("region", { name: "In review tasks" });
  const cardArticle = page.locator(".kanban-card").filter({ has: card });
  await cardArticle.dragTo(reviewColumn, { sourcePosition: { x: 60, y: 20 }, targetPosition: { x: 130, y: 220 }, steps: 12 });
  await expect(reviewColumn.getByText("Map the account setup flow")).toBeVisible();
  await page.getByRole("button", { name: /open task Check responsive handoff/i }).click();
  await expect(page.getByRole("heading", { name: "Check responsive handoff" })).toBeVisible();
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByLabel("Task name").fill("Review responsive handoff");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: /open task Review responsive handoff/i })).toBeVisible();
  await page.getByRole("button", { name: /open task Review responsive handoff/i }).click();
  await page.getByRole("button", { name: "Task actions" }).click();
  await page.getByRole("menuitem", { name: "Delete task" }).click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(page.getByRole("button", { name: /open task Review responsive handoff/i })).toHaveCount(0);
});

test("mobile task actions have accessible names and task tabs control real panels", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("dashboard/");

  const createTask = page.getByRole("button", { name: "Create task", exact: true });
  await expect(createTask).toBeVisible();
  await createTask.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("tasks/");
  for (const value of ["list", "board"] as const) {
    const tab = page.getByRole("tab", { name: value === "list" ? "List" : "Board" });
    await tab.click();
    const panelId = await tab.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const panel = page.locator(`#${panelId}`);
    await expect(panel).toHaveAttribute("role", "tabpanel");
    await expect(panel).toBeVisible();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }
});

test("settings save themes and reset preferences", async ({ page }) => {
  await page.goto("settings/");
  await expect(page.getByRole("tab", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Notifications" })).toBeVisible();
  await page.getByRole("tab", { name: "Profile" }).click();
  await page.getByLabel("Full name").fill("O");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter at least 2 characters.")).toBeVisible();
  await page.getByLabel("Full name").fill("Olivia Chen");
  await page.getByRole("tab", { name: "Notifications" }).click();
  await page.getByRole("switch", { name: "Task updates" }).uncheck();
  await page.getByRole("tab", { name: "Preferences" }).click();
  await page.getByRole("radio", { name: /Light/ }).check();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("radio", { name: /Dark/ }).check();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.locator('[data-slot="slider-thumb"]').focus();
  await page.keyboard.press("End");
  await expect(page.getByText("Check the highlighted fields")).toBeHidden({ timeout: 6000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: "screenshots/settings-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Reset settings" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByRole("radio", { name: /System/ })).toBeChecked();
});

test("authentication preview validates without storing or submitting credentials", async ({ page }) => {
  const externalRequests: string[] = [];
  await page.goto("sign-in/");
  const sameOrigin = new URL(page.url()).origin;
  page.on("request", (request) => { if (new URL(request.url()).origin !== sameOrigin) externalRequests.push(request.url()); });
  await page.screenshot({ path: "screenshots/sign-in.png", fullPage: true });
  await page.getByRole("button", { name: "Open demo workspace" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await page.getByLabel("Email address").fill("olivia@example.test");
  await page.locator("#auth-password").fill("daymark-demo-password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#auth-password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Open demo workspace" }).click();
  await expect(page).toHaveURL(/\/dashboard\/$/);
  expect(externalRequests).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("daymark-demo-password");
  await page.goto("forgot-password/");
  await page.getByLabel("Email address").fill("olivia@example.test");
  await page.getByRole("button", { name: "Preview password reset" }).click();
  await expect(page.getByText("No email has been sent in this demo.", { exact: true })).toBeVisible();
  await page.screenshot({ path: "screenshots/forgot-password.png", fullPage: true });
});

test("mobile workspace navigation stays within the viewport", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("tasks/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("tasks/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Workspace navigation" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("mobile-navigation-sidebar-390.png"), animations: "disabled" });
  await page.getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
});

test("mobile workspace shell does not shift when its responsive Sidebar hydrates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const shiftScores: number[] = [];
    Object.assign(window, { __layoutShiftScores: shiftScores });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput?: boolean; value?: number })[]) {
        if (!entry.hadRecentInput && typeof entry.value === "number") shiftScores.push(entry.value);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("projects/");
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
  await page.waitForTimeout(100);

  const state = await page.evaluate(() => {
    const inset = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]');
    return {
      left: inset?.getBoundingClientRect().left ?? Number.NaN,
      layoutShiftScore: (window as typeof window & { __layoutShiftScores: number[] }).__layoutShiftScores.reduce((sum, score) => sum + score, 0),
      desktopRailVisible: Boolean(document.querySelector<HTMLElement>('.desktop-rail:not([data-mobile="true"])')?.getClientRects().length),
    };
  });

  expect(state.left).toBeCloseTo(0, 1);
  expect(state.desktopRailVisible).toBe(false);
  expect(state.layoutShiftScore).toBeLessThanOrEqual(0.1);
});
