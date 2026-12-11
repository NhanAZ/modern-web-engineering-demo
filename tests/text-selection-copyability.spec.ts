import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

const formLabels = [
  { locale: "en-gb", openLabel: "Create task", labels: ["Task name", "Description", "Project", "Assignee", "Status", "Priority", "Due date"] },
  { locale: "vi", openLabel: "Tạo công việc", labels: ["Tên công việc", "Mô tả", "Dự án", "Người phụ trách", "Trạng thái", "Mức ưu tiên", "Hạn hoàn thành"] },
] as const;

async function dragSelectLabel(page: Page, label: Locator) {
  const rect = await label.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const bounds = range.getBoundingClientRect();
    return { left: bounds.left, right: bounds.right, top: bounds.top, height: bounds.height };
  });

  await page.mouse.move(rect.left + 1, rect.top + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.right - 1, rect.top + rect.height / 2, { steps: 8 });
  await page.mouse.up();
}

async function doubleClickLabelText(page: Page, label: Locator) {
  const point = await label.evaluate((element) => {
    const node = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode() as Text;
    const content = node.textContent ?? "";
    const start = content.search(/\S/);
    const end = content.slice(start).search(/\s/);
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end < 0 ? content.length : start + end);
    const bounds = range.getBoundingClientRect();
    return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
  });
  await page.mouse.dblclick(point.x, point.y);
}

async function openCreateTask(page: Page, locale: string, openLabel: string) {
  await page.goto(`${locale}/dashboard/`);
  await page.getByRole("button", { name: openLabel, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function openMobileContext(browser: Browser) {
  const baseURL = String(test.info().project.use.baseURL);
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  return { context, page };
}

for (const scenario of formLabels) {
  test(`task-editor field labels can be selected and copied in ${scenario.locale}`, async ({ page }) => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(`${scenario.locale}/dashboard/`);
    await page.getByRole("button", { name: scenario.openLabel, exact: true }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (const text of scenario.labels) {
      const label = dialog.locator('label[data-slot="label"]').filter({ hasText: text });
      await expect(label).toHaveCount(1);
      await expect(label).toHaveJSProperty("tagName", "LABEL");
      expect(await label.evaluate((element) => getComputedStyle(element).userSelect)).not.toBe("none");
      await label.scrollIntoViewIfNeeded();

      await page.evaluate(() => window.getSelection()?.removeAllRanges());
      await dragSelectLabel(page, label);
      await expect.poll(() => page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe(text);
      await page.keyboard.press("Control+c");
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);

      if (text === scenario.labels[3]) {
        await page.evaluate(() => window.getSelection()?.removeAllRanges());
        await doubleClickLabelText(page, label);
        const selectedWord = await page.evaluate(() => window.getSelection()?.toString() ?? "");
        expect(selectedWord.trim()).not.toBe("");
        expect(text).toContain(selectedWord.trim());
        await page.keyboard.press("Control+c");
        await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).trim()).toBe(selectedWord.trim());
      }
    }
  });

  test(`task-editor label remains tap-to-focus on a mobile viewport in ${scenario.locale}`, async ({ browser }) => {
    const { context, page } = await openMobileContext(browser);
    try {
      const dialog = await openCreateTask(page, scenario.locale, scenario.openLabel);
      const taskName = dialog.locator('label[data-slot="label"]').filter({ hasText: scenario.labels[0] });
      await taskName.tap();
      await expect(dialog.getByRole("textbox", { name: scenario.labels[0] })).toBeFocused();
    } finally {
      await context.close();
    }
  });
}
