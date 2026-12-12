import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Browser, type Locator, type Page, type TestInfo } from "@playwright/test";

const configuredBaseUrl = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:4173${process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo"}/`;
const configuredBase = new URL(configuredBaseUrl);
const basePath = configuredBase.pathname.replace(/\/$/, "");
const landingUrl = new URL(`${basePath}/`, configuredBase.origin).toString();
const dashboardUrl = new URL(`${basePath}/dashboard/`, configuredBase.origin).toString();
const tasksUrl = new URL(`${basePath}/tasks/`, configuredBase.origin).toString();
const signInUrl = new URL(`${basePath}/sign-in/`, configuredBase.origin).toString();

type Theme = "Light" | "Dark";
type Interaction = "pointer" | "keyboard";
type SurfaceState = Awaited<ReturnType<typeof interactiveSurfaceState>>;

async function createFreshPage(browser: Browser, url: string, theme: Theme, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    colorScheme: theme === "Dark" ? "dark" : "light",
  });
  const page = await context.newPage();
  await page.addInitScript((preference) => {
    window.localStorage.setItem("daymark-theme", preference);
  }, theme.toLowerCase());
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme.toLowerCase());
  return { context, page };
}

async function openLanguageItem(page: Page, interaction: Interaction) {
  const trigger = page.getByRole("button", { name: "Language: English" });
  const item = page.getByRole("menuitemradio", { name: "English", exact: true });
  if (interaction === "pointer") {
    await trigger.click();
  } else {
    for (let index = 0; index < 40; index += 1) {
      if (await trigger.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(trigger, "keyboard traversal reaches the Language trigger").toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(item).toBeVisible();
  if (interaction === "pointer") {
    const rect = await item.boundingBox();
    expect(rect).not.toBeNull();
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await expect.poll(() => item.evaluate((element) => element.matches(":hover"))).toBe(true);
  } else {
    await expect.poll(() => item.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  }
  return item;
}

async function openStatusOption(page: Page, interaction: Interaction) {
  const trigger = page.getByRole("combobox", { name: "Filter tasks by status" });
  const option = page.getByRole("option", { name: "All statuses", exact: true });
  if (interaction === "pointer") {
    await trigger.click();
  } else {
    for (let index = 0; index < 40; index += 1) {
      if (await trigger.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(trigger, "keyboard traversal reaches the Status filter").toBeFocused();
    await page.keyboard.press("ArrowDown");
  }
  await expect(option).toBeVisible();
  if (interaction === "pointer") {
    const rect = await option.boundingBox();
    expect(rect).not.toBeNull();
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await expect.poll(() => option.evaluate((element) => element.matches(":hover"))).toBe(true);
  } else {
    await expect.poll(() => option.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  }
  return option;
}

async function interactiveSurfaceState(item: Locator) {
  return item.evaluate((element) => {
    const node = element as HTMLElement;
    const style = getComputedStyle(node);
    const popup = node.closest<HTMLElement>(
      '[data-slot="dropdown-menu-content"], [data-slot="select-content"], [role="menu"], [role="listbox"]'
    );
    if (!popup) throw new Error("The interactive item must be contained by its rendered popup surface.");
    const popupBackground = getComputedStyle(popup).backgroundColor;
    const colorProbe = document.createElement("canvas");
    colorProbe.width = 1;
    colorProbe.height = 1;
    const colorContext = colorProbe.getContext("2d", { willReadFrequently: true });
    if (!colorContext) throw new Error("Canvas color inspection is unavailable.");
    colorContext.clearRect(0, 0, 1, 1);
    colorContext.fillStyle = style.outlineColor;
    colorContext.fillRect(0, 0, 1, 1);
    const outlineAlpha = colorContext.getImageData(0, 0, 1, 1).data[3];
    const outlinePainted = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0 && outlineAlpha > 0;
    const backgroundHighlight = style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
      style.backgroundColor !== "transparent" && style.backgroundColor !== popupBackground;
    return {
      role: node.getAttribute("role"),
      tabIndex: node.getAttribute("tabindex"),
      text: node.textContent?.trim(),
      selected: node.getAttribute("aria-checked"),
      selectionState: node.getAttribute("aria-selected"),
      highlighted: node.hasAttribute("data-highlighted"),
      hovered: node.matches(":hover"),
      focused: node.matches(":focus"),
      focusVisible: node.matches(":focus-visible"),
      background: style.backgroundColor,
      popupBackground,
      backgroundHighlight,
      foreground: style.color,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
      textDecoration: style.textDecorationLine,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineOffset: style.outlineOffset,
      outlineColor: style.outlineColor,
      outlinePainted,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      radius: style.borderRadius,
      shadow: style.boxShadow,
    };
  });
}

function pointerSurfaceViolations(state: SurfaceState) {
  const violations: string[] = [];
  if (!state.hovered) violations.push("pointer did not hover the active item");
  if (!state.backgroundHighlight) violations.push("active item lacks its semantic highlight");
  if (state.outlinePainted) violations.push("unexpected outer outline on a pointer-highlighted primitive item");
  return violations;
}

function keyboardSurfaceViolations(state: SurfaceState) {
  const violations: string[] = [];
  if (!state.focusVisible) violations.push("keyboard modality is not exposed as focus-visible");
  if (!state.focused || !state.backgroundHighlight) violations.push("keyboard focus lacks a visible active-item highlight");
  if (state.outlinePainted) violations.push("primitive-owned focus styling is overridden by an outer outline");
  return violations;
}

function visualSignature(state: SurfaceState) {
  const outlineIsPainted = state.outlinePainted;
  return {
    background: state.background,
    popupBackground: state.popupBackground,
    foreground: state.foreground,
    fontSize: state.fontSize,
    fontWeight: state.fontWeight,
    lineHeight: state.lineHeight,
    letterSpacing: state.letterSpacing,
    textDecoration: state.textDecoration,
    // Ignore dormant outline dimensions when the primitive suppresses outline paint.
    // A focusable item can inherit a non-zero outline width without displaying an outline.
    outlineStyle: outlineIsPainted ? state.outlineStyle : "none",
    outlineWidth: outlineIsPainted ? state.outlineWidth : "0px",
    outlineColor: outlineIsPainted ? state.outlineColor : "transparent",
    outlineOffset: outlineIsPainted ? state.outlineOffset : "0px",
    border: state.border,
    radius: state.radius,
    shadow: state.shadow,
  };
}

async function attachPopupCapture(page: Page, testInfo: TestInfo, name: string, popup: Locator) {
  const imagePath = path.resolve(process.cwd(), "test-results/focused-qa/after", `${name}.png`);
  await mkdir(path.dirname(imagePath), { recursive: true });
  await popup.screenshot({ path: imagePath, animations: "disabled" });
  await testInfo.attach(name, {
    path: imagePath,
    contentType: "image/png",
  });
}

test("Radix menu and Select states follow their focus contract across routes and themes", async ({ browser }, testInfo) => {
  // This contract intentionally opens fresh contexts for each route, theme, and input modality.
  // Keep the complete state matrix intact when it runs alongside the full browser suite.
  test.setTimeout(90_000);
  const routes = [
    { name: "landing", url: landingUrl },
    { name: "dashboard", url: dashboardUrl },
    { name: "tasks", url: tasksUrl },
    { name: "sign-in", url: signInUrl },
  ] as const;
  const observed: Record<string, SurfaceState> = {};
  const mutations: Record<string, unknown> = {};
  let browserEnvironment: { userAgent: string; devicePixelRatio: number } | undefined;

  for (const theme of ["Light", "Dark"] as const) {
    for (const route of routes) {
      for (const interaction of ["pointer", "keyboard"] as const) {
        const { context, page } = await createFreshPage(browser, route.url, theme);
        try {
          browserEnvironment ??= await page.evaluate(() => ({ userAgent: navigator.userAgent, devicePixelRatio: window.devicePixelRatio }));
          const item = await openLanguageItem(page, interaction);
          const state = await interactiveSurfaceState(item);
          const stateKey = `${route.name}/${theme}/${interaction}`;
          observed[stateKey] = state;
          expect(state.selected, `${stateKey} keeps English selected`).toBe("true");
          expect(
            interaction === "pointer" ? pointerSurfaceViolations(state) : keyboardSurfaceViolations(state),
            `${stateKey} satisfies the intended interaction state, not only route parity`
          ).toEqual([]);

          if (route.name === "landing" || route.name === "dashboard" || (route.name === "tasks" && theme === "Light")) {
            await attachPopupCapture(page, testInfo, `language-${route.name}-${theme.toLowerCase()}-${interaction}`, page.getByRole("menu"));
          }

          if (route.name === "landing" && theme === "Light" && interaction === "pointer") {
            await page.addStyleTag({
              content: '[tabindex="0"]:focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }',
            });
            const outlineMutation = await interactiveSurfaceState(item);
            expect(pointerSurfaceViolations(outlineMutation)).toContain(
              "unexpected outer outline on a pointer-highlighted primitive item"
            );
            mutations.pointerOutline = { detected: true, state: outlineMutation };
          }

          if (route.name === "landing" && theme === "Light" && interaction === "keyboard") {
            await page.addStyleTag({
              content: '[role^="menuitem"]:focus { background-color: transparent !important; }',
            });
            const missingHighlight = await interactiveSurfaceState(item);
            expect(keyboardSurfaceViolations(missingHighlight)).toContain(
              "keyboard focus lacks a visible active-item highlight"
            );
            mutations.missingKeyboardHighlight = { detected: true, state: missingHighlight };
          }
        } finally {
          await context.close();
        }
      }
    }

    for (const interaction of ["pointer", "keyboard"] as const) {
      const left = visualSignature(observed[`landing/${theme}/${interaction}`]);
      for (const routeName of ["dashboard", "tasks", "sign-in"] as const) {
        expect(
          visualSignature(observed[`${routeName}/${theme}/${interaction}`]),
          `${routeName} ${theme} ${interaction} visual state matches the same Radix Nova composition on the landing route`
        ).toEqual(left);
      }
    }
  }

  for (const theme of ["Light", "Dark"] as const) {
    for (const interaction of ["pointer", "keyboard"] as const) {
      const { context, page } = await createFreshPage(browser, tasksUrl, theme);
      try {
        const option = await openStatusOption(page, interaction);
        const state = await interactiveSurfaceState(option);
        const stateKey = `tasks-status/${theme}/${interaction}`;
        observed[stateKey] = state;
        expect(state.selectionState, `${stateKey} keeps All statuses selected`).toBe("true");
        expect(
          interaction === "pointer" ? pointerSurfaceViolations(state) : keyboardSurfaceViolations(state),
          `${stateKey} follows the same normative state contract as menu items`
        ).toEqual([]);
        if (theme === "Light" || interaction === "keyboard") {
          await attachPopupCapture(page, testInfo, `tasks-status-${theme.toLowerCase()}-${interaction}`, page.getByRole("listbox"));
        }

        if (theme === "Light" && interaction === "pointer") {
          await page.addStyleTag({
            content: '[role="option"]:focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }',
          });
          const outlineMutation = await interactiveSurfaceState(option);
          expect(pointerSurfaceViolations(outlineMutation)).toContain(
            "unexpected outer outline on a pointer-highlighted primitive item"
          );
          mutations.selectPointerOutline = { detected: true, state: outlineMutation };
        }
      } finally {
        await context.close();
      }
    }
  }

  const navigationContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  try {
    const page = await navigationContext.newPage();
    await page.addInitScript(() => window.localStorage.setItem("daymark-theme", "light"));
    await page.goto(landingUrl, { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("link", { name: "Open workspace", exact: true }).click();
    await expect(page).toHaveURL(dashboardUrl);
    const item = await openLanguageItem(page, "pointer");
    const clientNavigationState = await interactiveSurfaceState(item);
    expect(pointerSurfaceViolations(clientNavigationState)).toEqual([]);
    expect(visualSignature(clientNavigationState)).toEqual(visualSignature(observed["dashboard/Light/pointer"]));
    mutations.clientNavigationMatched = true;
  } finally {
    await navigationContext.close();
  }

  const zoomEquivalent: Record<string, SurfaceState> = {};
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1152, height: 720 }, { width: 1024, height: 768 }]) {
    const { context, page } = await createFreshPage(browser, tasksUrl, "Light", viewport);
    try {
      const item = await openLanguageItem(page, "pointer");
      const state = await interactiveSurfaceState(item);
      expect(pointerSurfaceViolations(state)).toEqual([]);
      zoomEquivalent[`${viewport.width}x${viewport.height}`] = state;
    } finally {
      await context.close();
    }
  }

  const routeMutationContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  try {
    const page = await routeMutationContext.newPage();
    await page.addInitScript(() => window.localStorage.setItem("daymark-theme", "light"));
    await page.goto(landingUrl, { waitUntil: "domcontentloaded" });
    const item = await openLanguageItem(page, "pointer");
    await page.evaluate(() => { document.documentElement.dataset.routeParityMutation = "true"; });
    await page.addStyleTag({
      content: 'html[data-route-parity-mutation="true"] [role="menuitemradio"]:focus { background-color: rgb(220 20 60) !important; }',
    });
    const mutated = await interactiveSurfaceState(item);
    expect(visualSignature(mutated)).not.toEqual(visualSignature(observed["dashboard/Light/pointer"]));
    mutations.inconsistentRouteHighlight = { detected: true, state: mutated };
  } finally {
    await routeMutationContext.close();
  }

  const matrixPath = path.resolve(process.cwd(), "test-results/focused-qa/after/interaction-state-contract-matrix.json");
  await mkdir(path.dirname(matrixPath), { recursive: true });
  await writeFile(matrixPath, JSON.stringify({
    routes: { landing: landingUrl, dashboard: dashboardUrl, tasks: tasksUrl, signIn: signInUrl },
    viewport: { default: { width: 1440, height: 900 }, zoomEquivalentWidths: [1440, 1152, 1024] },
    themes: ["Light", "Dark"],
    capturedAt: new Date().toISOString(),
    revision: process.env.GITHUB_SHA ?? "local-uncommitted",
    browser: { name: "Playwright Chromium", version: browser.version(), ...browserEnvironment },
    interactionSequences: {
      pointer: "Fresh context → mouse click Language/Status trigger → move pointer over active selected row.",
      keyboard: "Fresh context → Tab through focus order → Enter to open Language or ArrowDown to open Status → inspect the keyboard-highlighted row.",
      modalityTransition: "Open with keyboard; move pointer away without losing keyboard focus; dismiss and reopen with keyboard, then verify the focus treatment again.",
    },
    states: observed,
    zoomEquivalent,
    mutations,
  }, null, 2));
  await testInfo.attach("interaction-state-contract-matrix", { path: matrixPath, contentType: "application/json" });
});

test("keyboard focus stays visible through pointer transitions without a primitive outline leak", async ({ browser }) => {
  const { context, page } = await createFreshPage(browser, landingUrl, "Light");
  try {
    const trigger = page.getByRole("button", { name: "Language: English" });
    const english = await openLanguageItem(page, "keyboard");
    const keyboardState = await interactiveSurfaceState(english);
    expect(keyboardSurfaceViolations(keyboardState)).toEqual([]);

    await page.mouse.move(0, 0);
    const afterPointerLeaves = await interactiveSurfaceState(english);
    expect(afterPointerLeaves.focusVisible, "keyboard focus remains represented after pointer movement").toBe(true);
    expect(afterPointerLeaves.backgroundHighlight, "the focused row keeps its semantic focus treatment").toBe(true);
    expect(afterPointerLeaves.outlinePainted, "the global link ring does not leak into the menu item").toBe(false);

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    const reopenedEnglish = await openLanguageItem(page, "keyboard");
    await expect(reopenedEnglish).toBeFocused();
    const transitionedState = await interactiveSurfaceState(reopenedEnglish);
    expect(keyboardSurfaceViolations(transitionedState)).toEqual([]);
  } finally {
    await context.close();
  }
});

test("ordinary navigation links retain an explicit keyboard focus indicator", async ({ browser }) => {
  const { context, page } = await createFreshPage(browser, landingUrl, "Light");
  try {
    const link = page.getByRole("link", { name: "Open workspace", exact: true });
    for (let index = 0; index < 40; index += 1) {
      if (await link.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(link).toBeFocused();
    const focus = await link.evaluate((element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      return {
        focusVisible: node.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        outlineColor: style.outlineColor,
      };
    });
    expect(focus.focusVisible).toBe(true);
    expect(focus.outlineStyle).toBe("solid");
    expect(focus.outlineWidth).toBe(2);
    expect(focus.outlineColor).not.toMatch(/rgba?\([^)]*[,/]\s*0(?:\s*\)|\s*\/)\s*\)$/);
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
    expect(Math.abs(ink.deltaY), `K glyph ink center delta is ${ink.deltaY}px`).toBeLessThanOrEqual(0.25);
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
    await page.addStyleTag({ content: '[data-shortcut-glyph] { top: 0.5px !important; }' });
    const restored = await measureLetterInk(page);
    expect(Math.abs(restored.deltaY)).toBeLessThanOrEqual(0.25);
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
