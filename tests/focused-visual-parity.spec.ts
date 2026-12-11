import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

const configuredBaseUrl = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:4173${process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo"}/`;
const configuredBase = new URL(configuredBaseUrl);
const basePath = configuredBase.pathname.replace(/\/$/, "");
const landingUrl = new URL(`${basePath}/`, configuredBase.origin).toString();
const dashboardUrl = new URL(`${basePath}/dashboard/`, configuredBase.origin).toString();

type Theme = "Light" | "Dark";
type Interaction = "pointer" | "keyboard";

async function setTheme(page: Page, theme: Theme) {
  await page.getByRole("button", { name: "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: theme, exact: true }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

async function openLanguageItem(page: Page, interaction: Interaction) {
  const trigger = page.getByRole("button", { name: "Language: English" });
  const item = page.getByRole("menuitemradio", { name: "English", exact: true });
  if (interaction === "pointer") {
    await trigger.click();
    const rect = await item.boundingBox();
    expect(rect).not.toBeNull();
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
  } else {
    // Establish real keyboard modality before the programmatic focus helper.
    await page.keyboard.press("Tab");
    await trigger.focus();
    await trigger.press("Enter");
  }
  await expect(item).toBeVisible();
  return item;
}

async function languageStyle(item: Locator) {
  return item.evaluate((element) => {
    const node = element as HTMLElement;
    const style = getComputedStyle(node);
    return {
      selected: node.getAttribute("aria-checked"),
      highlighted: node.hasAttribute("data-highlighted"),
      hovered: node.matches(":hover"),
      focused: node.matches(":focus"),
      focusVisible: node.matches(":focus-visible"),
      background: style.backgroundColor,
      foreground: style.color,
      outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} / ${style.outlineOffset}`,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      radius: style.borderRadius,
      shadow: style.boxShadow,
    };
  });
}

async function attachLanguageCapture(page: Page, testInfo: TestInfo, name: string, item: Locator) {
  const rect = await item.boundingBox();
  expect(rect).not.toBeNull();
  const x = Math.max(0, rect!.x - 8);
  const y = Math.max(0, rect!.y - 50);
  const imagePath = path.resolve(process.cwd(), "test-results/focused-qa/after", `${name}.png`);
  await mkdir(path.dirname(imagePath), { recursive: true });
  await page.screenshot({ path: imagePath, clip: { x, y, width: rect!.width + 16, height: rect!.height * 3 + 58 }, scale: "device" });
  await testInfo.attach(name, {
    path: imagePath,
    contentType: "image/png",
  });
}

function expectLanguageParity(left: Awaited<ReturnType<typeof languageStyle>>, right: Awaited<ReturnType<typeof languageStyle>>, label: string) {
  expect(left, `${label} interaction and computed styles`).toEqual(right);
}

test("Language selected-row states stay consistent across public and workspace routes", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ viewport: { width: 1536, height: 900 }, deviceScaleFactor: 3 });
  const observed: Record<string, Awaited<ReturnType<typeof languageStyle>>> = {};
  try {
    for (const theme of ["Light", "Dark"] as const) {
      for (const [routeName, url] of [["landing", landingUrl], ["dashboard", dashboardUrl]] as const) {
        const pointerPage = await context.newPage();
        await pointerPage.goto(url, { waitUntil: "domcontentloaded" });
        await setTheme(pointerPage, theme);
        const pointerItem = await openLanguageItem(pointerPage, "pointer");
        const pointer = await languageStyle(pointerItem);
        expect(pointer.selected, `${routeName}/${theme}/pointer retains the selected locale`).toBe("true");
        expect(pointer.hovered, `${routeName}/${theme}/pointer sequence reaches hover`).toBe(true);
        observed[`${routeName}/${theme}/pointer`] = pointer;
        await attachLanguageCapture(pointerPage, testInfo, `language-${routeName}-${theme.toLowerCase()}-pointer`, pointerItem);
        await pointerPage.keyboard.press("Escape");
        await pointerPage.close();

        // Use a clean page so a preceding mouse sequence cannot affect :focus-visible modality.
        const keyboardPage = await context.newPage();
        await keyboardPage.goto(url, { waitUntil: "domcontentloaded" });
        await setTheme(keyboardPage, theme);
        const keyboardItem = await openLanguageItem(keyboardPage, "keyboard");
        const keyboard = await languageStyle(keyboardItem);
        expect(keyboard.focusVisible, `${routeName}/${theme}/keyboard shows visible focus`).toBe(true);
        expect(keyboard.outline).not.toMatch(/^none 0px/);
        observed[`${routeName}/${theme}/keyboard`] = keyboard;
        await attachLanguageCapture(keyboardPage, testInfo, `language-${routeName}-${theme.toLowerCase()}-keyboard`, keyboardItem);
        await keyboardPage.keyboard.press("Escape");
        await keyboardPage.close();
      }
      expectLanguageParity(observed[`landing/${theme}/pointer`], observed[`dashboard/${theme}/pointer`], `${theme} pointer`);
      expectLanguageParity(observed[`landing/${theme}/keyboard`], observed[`dashboard/${theme}/keyboard`], `${theme} keyboard`);
    }

    const mutationPage = await context.newPage();
    await mutationPage.goto(landingUrl, { waitUntil: "domcontentloaded" });
    await setTheme(mutationPage, "Light");
    const selected = await openLanguageItem(mutationPage, "keyboard");
    const beforeMutation = await languageStyle(selected);
    await mutationPage.addStyleTag({ content: '[role="menuitemradio"][aria-checked="true"]:focus-visible { outline: none !important; }' });
    const mutated = await languageStyle(selected);
    expect(mutated.outline).not.toEqual(beforeMutation.outline);
    expect(JSON.stringify(mutated)).not.toEqual(JSON.stringify(observed["dashboard/Light/keyboard"]));
    const matrixPath = path.resolve(process.cwd(), "test-results/focused-qa/after/language-cross-route-style-matrix.json");
    await mkdir(path.dirname(matrixPath), { recursive: true });
    await writeFile(matrixPath, JSON.stringify({ routes: { landing: landingUrl, dashboard: dashboardUrl }, viewport: { width: 1536, height: 900, deviceScaleFactor: 3 }, states: observed, mutation: { focusOutlineRemoved: true, changedSignature: JSON.stringify(mutated) !== JSON.stringify(beforeMutation) } }, null, 2));
    await testInfo.attach("language-cross-route-style-matrix", {
      path: matrixPath,
      contentType: "application/json",
    });
    await mutationPage.close();
  } finally {
    await context.close();
  }
});

async function measureLetterInk(page: Page) {
  return page.locator('[data-shortcut-key="letter"]').evaluate((element) => {
    const key = element as HTMLElement;
    const glyph = key.querySelector<HTMLElement>("[data-shortcut-glyph]");
    if (!glyph) throw new Error("The letter K needs a measurable text glyph.");
    const style = getComputedStyle(glyph);
    const keyRect = key.getBoundingClientRect();
    const glyphRect = glyph.getBoundingClientRect();
    const context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("Canvas text metrics are unavailable.");
    context.font = `${style.fontStyle} ${style.fontVariant} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const metrics = context.measureText(glyph.textContent ?? "");
    const lineHeight = Number.parseFloat(style.lineHeight);
    const fontHeight = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
    const baseline = glyphRect.top + (lineHeight - fontHeight) / 2 + metrics.fontBoundingBoxAscent;
    const inkCenterY = baseline + (metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent) / 2;
    return {
      deltaY: Math.round((inkCenterY - (keyRect.top + keyRect.height / 2)) * 100) / 100,
      inkTopClearance: Math.round((baseline - metrics.actualBoundingBoxAscent - keyRect.top) * 100) / 100,
      inkBottomClearance: Math.round((keyRect.bottom - baseline - metrics.actualBoundingBoxDescent) * 100) / 100,
      actualBoundingBoxAscent: metrics.actualBoundingBoxAscent,
      actualBoundingBoxDescent: metrics.actualBoundingBoxDescent,
      fontBoundingBoxAscent: metrics.fontBoundingBoxAscent,
      fontBoundingBoxDescent: metrics.fontBoundingBoxDescent,
      keyRect: { x: keyRect.x, y: keyRect.y, width: keyRect.width, height: keyRect.height },
      glyphRect: { x: glyphRect.x, y: glyphRect.y, width: glyphRect.width, height: glyphRect.height },
      font: context.font,
    };
  });
}

async function measureCommandInk(page: Page) {
  return page.locator('[data-shortcut-key="command"] svg').evaluate(async (element) => {
    const svg = element as SVGSVGElement;
    const key = svg.closest<HTMLElement>("[data-slot=\"kbd\"]");
    if (!key) throw new Error("The Command symbol must remain inside its Kbd surface.");
    const viewBox = svg.viewBox.baseVal;
    const scale = 16;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewBox.width * scale);
    canvas.height = Math.ceil(viewBox.height * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas image sampling is unavailable.");
    const color = getComputedStyle(svg).color;
    const markup = new XMLSerializer().serializeToString(svg).replaceAll("currentColor", color);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    await image.decode();
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let top = canvas.height;
    let bottom = -1;
    let left = canvas.width;
    let right = -1;
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        if (pixels[(y * canvas.width + x) * 4 + 3] < 24) continue;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    if (bottom < top || right < left) throw new Error("The Command symbol has no painted vector pixels.");
    const svgRect = svg.getBoundingClientRect();
    const keyRect = key.getBoundingClientRect();
    const inkCenterY = svgRect.top + svgRect.height * ((top + bottom + 1) / 2 / canvas.height);
    return {
      deltaY: Math.round((inkCenterY - (keyRect.top + keyRect.height / 2)) * 100) / 100,
      topClearance: Math.round((inkCenterY - (bottom - top + 1) / 2 / canvas.height * svgRect.height - keyRect.top) * 100) / 100,
      bottomClearance: Math.round((keyRect.bottom - (inkCenterY + (bottom - top + 1) / 2 / canvas.height * svgRect.height)) * 100) / 100,
      pixelBounds: { top, bottom, left, right, width: canvas.width, height: canvas.height },
      keyRect: { x: keyRect.x, y: keyRect.y, width: keyRect.width, height: keyRect.height },
      svgRect: { x: svgRect.x, y: svgRect.y, width: svgRect.width, height: svgRect.height },
      color,
    };
  });
}

test("Search shortcut uses upstream Kbd anatomy and centers visible ink", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ viewport: { width: 1536, height: 900 }, deviceScaleFactor: 3 });
  const page = await context.newPage();
  try {
    await page.goto(dashboardUrl, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Search workspace" })).toBeVisible();
    const button = page.getByRole("button", { name: "Search workspace" });
    const group = button.locator('[data-slot="kbd-group"]');
    const keys = group.locator('[data-slot="kbd"]');
    await expect(group).toBeVisible();
    await expect(keys).toHaveCount(2);
    await expect(keys.nth(0).locator("svg")).toBeVisible();
    await expect(keys.nth(1).locator("[data-shortcut-glyph]")).toHaveText("K");

    const iconCenter = await keys.nth(0).locator("svg").evaluate((svg) => {
      const icon = svg.getBoundingClientRect();
      const key = svg.closest("kbd")!.getBoundingClientRect();
      return {
        width: icon.width,
        height: icon.height,
        x: icon.left + icon.width / 2 - (key.left + key.width / 2),
        y: icon.top + icon.height / 2 - (key.top + key.height / 2),
      };
    });
    expect(iconCenter.width, "Kbd uses the upstream size-3 Lucide icon scale").toBe(12);
    expect(iconCenter.height, "Kbd uses the upstream size-3 Lucide icon scale").toBe(12);
    expect(Math.abs(iconCenter.x), "Command icon is centered in its upstream Kbd surface").toBeLessThanOrEqual(1);
    expect(Math.abs(iconCenter.y), "Command icon is centered in its upstream Kbd surface").toBeLessThanOrEqual(1);

    const commandInk = await measureCommandInk(page);
    expect(Math.abs(commandInk.deltaY), `Command path ink center delta is ${commandInk.deltaY}px`).toBeLessThanOrEqual(1);

    const ink = await measureLetterInk(page);
    expect(Math.abs(ink.deltaY), `K glyph ink center delta is ${ink.deltaY}px`).toBeLessThanOrEqual(1);
    const screenshotPath = path.resolve(process.cwd(), "test-results/focused-qa/after/search-shortcut.png");
    await mkdir(path.dirname(screenshotPath), { recursive: true });
    await button.screenshot({ path: screenshotPath, scale: "device" });
    await testInfo.attach("search-shortcut-after-device-scale-3", {
      path: screenshotPath,
      contentType: "image/png",
    });

    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(group, "the shortcut stays hidden at the compact toolbar breakpoint").toBeHidden();
    await page.setViewportSize({ width: 1536, height: 900 });
    await expect(group).toBeVisible();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await page.addStyleTag({ content: '[data-shortcut-key="command"] svg { transform: translateY(-2px) !important; }' });
    const shiftedCommandInk = await measureCommandInk(page);
    expect(Math.abs(shiftedCommandInk.deltaY), "the painted-vector alignment assertion detects a shifted Command icon").toBeGreaterThan(1);
    await page.addStyleTag({ content: '[data-shortcut-key="command"] svg { transform: none !important; }' });

    await page.addStyleTag({ content: '[data-shortcut-glyph] { position: relative !important; top: -2px !important; }' });
    const mutated = await measureLetterInk(page);
    expect(Math.abs(mutated.deltaY), "the optical-alignment assertion must detect a deliberately shifted glyph").toBeGreaterThan(1);
    await page.addStyleTag({ content: '[data-shortcut-glyph] { top: 0 !important; }' });
    const restored = await measureLetterInk(page);
    expect(Math.abs(restored.deltaY)).toBeLessThanOrEqual(1);
    const metricsPath = path.resolve(process.cwd(), "test-results/focused-qa/after/shortcut-optical-alignment-metrics.json");
    await writeFile(metricsPath, JSON.stringify({ route: dashboardUrl, viewport: { width: 1536, height: 900, deviceScaleFactor: 3 }, userAgent: await page.evaluate(() => navigator.userAgent), upstream: "shadcn/radix-nova Kbd + KbdGroup; Lucide Command icon", commandInk, letterInk: ink, mutations: { commandTranslatedMinus2Px: shiftedCommandInk.deltaY, letterTranslatedMinus2Px: mutated.deltaY }, restoredLetterInk: restored.deltaY }, null, 2));
    await testInfo.attach("shortcut-optical-alignment-metrics", {
      path: metricsPath,
      contentType: "application/json",
    });
  } finally {
    await context.close();
  }
});
