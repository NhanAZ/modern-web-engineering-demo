import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const baseUrl = "https://nhanaz.github.io/modern-web-engineering-demo";
const outputDirectory = dirname(fileURLToPath(import.meta.url));
await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
const findings = { baseUrl, checkedAt: new Date().toISOString(), routes: [], screenshots: [], consoleErrors: [], pageErrors: [] };
const waitForMotionToSettle = async (locator) => locator.evaluate(async (element) => {
  await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
});
const recordScreenshot = (path) => findings.screenshots.push(path.split(/[\\/]/).at(-1));

try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, colorScheme: "light" });
  const desktopPage = await desktop.newPage();
  desktopPage.on("console", (message) => { if (message.type() === "error") findings.consoleErrors.push(message.text()); });
  desktopPage.on("pageerror", (error) => findings.pageErrors.push(error.message));
  await desktopPage.goto(`${baseUrl}/en-gb/dashboard/`, { waitUntil: "networkidle" });
  await desktopPage.getByRole("heading", { name: "Overview", level: 1 }).waitFor();
  findings.routes.push({ path: "/en-gb/dashboard/", viewport: "1440x960", theme: "light", locale: "en-GB", status: "rendered" });
  const desktopDashboard = join(outputDirectory, "production-dashboard-en-gb-light-1440.png");
  await desktopPage.screenshot({ path: desktopDashboard, fullPage: true });
  recordScreenshot(desktopDashboard);

  await desktopPage.getByRole("button", { name: "Search workspace", exact: true }).click();
  const commandDialog = desktopPage.getByRole("dialog", { name: "Search Daymark" });
  await commandDialog.waitFor();
  await waitForMotionToSettle(commandDialog);
  const overlayStyle = await desktopPage.locator('[data-slot="dialog-overlay"]').evaluate((element) => {
    const style = getComputedStyle(element);
    return { backdropFilter: style.backdropFilter, backgroundColor: style.backgroundColor, animationName: style.animationName };
  });
  findings.commandPalette = overlayStyle;
  const commandScreenshot = join(outputDirectory, "production-command-palette-en-gb-light-1440.png");
  await desktopPage.screenshot({ path: commandScreenshot });
  recordScreenshot(commandScreenshot);
  await desktopPage.keyboard.press("Escape");
  await commandDialog.waitFor({ state: "hidden" });

  await desktopPage.getByRole("button", { name: "Create task", exact: true }).click();
  const createTaskDialog = desktopPage.getByRole("dialog");
  await createTaskDialog.waitFor();
  await waitForMotionToSettle(createTaskDialog);
  const createTaskScreenshot = join(outputDirectory, "production-create-task-en-gb-light-1440.png");
  await desktopPage.screenshot({ path: createTaskScreenshot });
  recordScreenshot(createTaskScreenshot);
  await desktopPage.keyboard.press("Escape");
  await desktopPage.getByRole("dialog").waitFor({ state: "hidden" });
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
  await mobile.addInitScript(() => localStorage.setItem("daymark-theme", "dark"));
  const mobilePage = await mobile.newPage();
  mobilePage.on("console", (message) => { if (message.type() === "error") findings.consoleErrors.push(message.text()); });
  mobilePage.on("pageerror", (error) => findings.pageErrors.push(error.message));
  await mobilePage.goto(`${baseUrl}/vi/dashboard/`, { waitUntil: "networkidle" });
  await mobilePage.getByRole("heading", { name: "Tổng quan", level: 1 }).waitFor();
  const resolvedTheme = await mobilePage.locator("html").evaluate((element) => ({ theme: element.getAttribute("data-theme"), className: element.className }));
  findings.routes.push({ path: "/vi/dashboard/", viewport: "390x844@2x", theme: "dark", locale: "vi-VN", resolvedTheme, status: "rendered" });
  const mobileDashboard = join(outputDirectory, "production-dashboard-vi-dark-390.png");
  await mobilePage.screenshot({ path: mobileDashboard, fullPage: true });
  recordScreenshot(mobileDashboard);

  await mobilePage.getByRole("button", { name: "Mở điều hướng", exact: true }).click();
  const navigationSheet = mobilePage.getByRole("dialog");
  await navigationSheet.waitFor();
  await waitForMotionToSettle(navigationSheet);
  const sheetScreenshot = join(outputDirectory, "production-navigation-sheet-vi-dark-390.png");
  await mobilePage.screenshot({ path: sheetScreenshot });
  recordScreenshot(sheetScreenshot);
  await mobilePage.keyboard.press("Escape");
  await mobilePage.getByRole("dialog").waitFor({ state: "hidden" });

  await mobilePage.goto(`${baseUrl}/vi/projects/`, { waitUntil: "networkidle" });
  await mobilePage.getByRole("heading", { name: "Dự án", level: 1 }).waitFor();
  findings.routes.push({ path: "/vi/projects/", viewport: "390x844@2x", theme: "dark", locale: "vi-VN", status: "rendered" });
  const mobileProjects = join(outputDirectory, "production-projects-vi-dark-390.png");
  await mobilePage.screenshot({ path: mobileProjects, fullPage: true });
  recordScreenshot(mobileProjects);
  await mobile.close();

  if (findings.consoleErrors.length || findings.pageErrors.length) {
    throw new Error(`Production browser errors: ${JSON.stringify({ consoleErrors: findings.consoleErrors, pageErrors: findings.pageErrors })}`);
  }
  await writeFile(join(outputDirectory, "production-browser-evidence.json"), `${JSON.stringify(findings, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`);
} finally {
  await browser.close();
}
