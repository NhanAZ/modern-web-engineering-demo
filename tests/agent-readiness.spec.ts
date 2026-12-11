import { expect, test } from "@playwright/test";

test("workspace routes expose one primary main landmark", async ({ page }) => {
  for (const route of ["dashboard/", "projects/", "tasks/", "settings/", "vi/dashboard/", "vi/projects/", "en-gb/tasks/"]) {
    await page.goto(route);

    const main = page.getByRole("main");
    await expect(main, `${route} should expose one main landmark`).toHaveCount(1);
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("an accessible browser journey finds a project task and reads its details", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open workspace", exact: true }).click();

  await page.getByRole("link", { name: "Projects", exact: true }).click();
  const projectRow = page.getByRole("row").filter({ hasText: "Customer research" });
  await expect(projectRow.getByRole("cell", { name: "Complete", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("textbox", { name: "Search tasks" }).fill("Share interview synthesis");
  const taskRow = page.getByRole("row").filter({ hasText: "Share interview synthesis" });
  await expect(taskRow.getByRole("cell", { name: "Customer research", exact: true })).toBeVisible();
  await expect(taskRow.getByRole("button", { name: "Change status for Share interview synthesis" })).toContainText("Done");

  await taskRow.getByRole("button", { name: "Open task Share interview synthesis" }).click();
  const details = page.getByRole("dialog", { name: "Share interview synthesis" });
  await expect(details).toBeVisible();
  await expect(details.getByText("DAY-268 · Customer research")).toBeVisible();
  await expect(details.getByRole("combobox", { name: "Status" })).toContainText("Done");
});

test("static route HTML declares its document language before hydration", async ({ request }) => {
  const routes = [
    { path: "", language: "en-US" },
    { path: "vi/", language: "vi-VN" },
    { path: "en-gb/", language: "en-GB" },
  ];

  for (const route of routes) {
    const response = await request.get(route.path);
    expect(response.status(), `${route.path || "/"} should be a static HTML route`).toBe(200);
    const html = await response.text();
    const language = html.match(/<html lang="([^"]+)"/)?.[1] ?? null;
    expect(language, `${route.path || "/"} should expose its language without JavaScript`).toBe(route.language);
  }
});

test("landing routes publish matching canonical and Open Graph URLs", async ({ request }) => {
  const routes = [
    { path: "", canonical: "https://nhanaz.github.io/modern-web-engineering-demo/" },
    { path: "vi/", canonical: "https://nhanaz.github.io/modern-web-engineering-demo/vi/" },
    { path: "en-gb/", canonical: "https://nhanaz.github.io/modern-web-engineering-demo/en-gb/" },
  ];

  for (const route of routes) {
    const response = await request.get(route.path);
    expect(response.status(), `${route.path || "/"} should be reachable directly`).toBe(200);
    const html = await response.text();
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? null;
    const openGraphUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1] ?? null;
    const siteType = html.match(/<meta name="is-agentic-site-type" content="([^"]+)"/)?.[1] ?? null;
    expect(canonical, `${route.path || "/"} canonical URL`).toBe(route.canonical);
    expect(openGraphUrl, `${route.path || "/"} Open Graph URL`).toBe(route.canonical);
    expect(siteType, `${route.path || "/"} should identify its app site type`).toBe("app");
    expect(html, `${route.path || "/"} should include server-rendered page content`).toMatch(/<h1(?:\s|>)/);
  }
});
