import { expect, test, type Locator, type Page } from "@playwright/test";
import { auditProjectFoundation, evaluateFoundationContract } from "../scripts/component-foundation-contract.mjs";

type LabVariant = {
  name: string;
  path: string;
  locale: "en" | "vi";
  theme: "light" | "dark";
  themeLabel: string;
  width: number;
  height: number;
};

const labVariants: LabVariant[] = [
  {
    name: "English light desktop",
    path: "dev/ui/",
    locale: "en",
    theme: "light",
    themeLabel: "Light",
    width: 1440,
    height: 1000,
  },
  {
    name: "Vietnamese dark mobile",
    path: "vi/dev/ui/",
    locale: "vi",
    theme: "dark",
    themeLabel: "Tối",
    width: 390,
    height: 844,
  },
];

test("source foundation and token ownership reject drift before browser rendering", () => {
  const audit = auditProjectFoundation();
  expect(audit.errors, `foundation issues: ${audit.errors.join("; ")}`).toEqual([]);
  expect(audit.summary.semanticTokensChecked).toBeGreaterThan(0);
  expect(audit.summary.directPrimitiveImports).toBe(0);
  expect(audit.summary.primitivePackage).toBe("radix-ui");

  const foundation = {
    components: { style: "radix-nova", tailwind: { css: "src/app/globals.css" } },
    dependencies: { "radix-ui": "^1.0.0" },
    globalCss: '@import "tailwindcss";\n@import "shadcn/tailwind.css";\n@theme inline { --color-background: var(--background); --color-foreground: var(--foreground); --color-card: var(--card); --color-popover: var(--popover); --color-primary: var(--primary); --color-secondary: var(--secondary); --color-muted: var(--muted); --color-accent: var(--accent); --color-destructive: var(--destructive); --color-border: var(--border); --color-input: var(--input); --color-ring: var(--ring); }\n@layer base { * { @apply border-border outline-ring/50; } }\n:root { --background: white; --foreground: black; --card: white; --popover: white; --primary: black; --secondary: white; --muted: white; --accent: white; --destructive: red; --border: gray; --input: gray; --ring: gray; }\n.dark { --background: black; --foreground: white; --card: black; --popover: black; --primary: white; --secondary: black; --muted: black; --accent: black; --destructive: red; --border: gray; --input: gray; --ring: gray; }',
    design: "# Design\n\n## Decision ownership\nUse semantic colors.",
  };
  expect(evaluateFoundationContract(foundation).errors).toEqual([]);
  expect(evaluateFoundationContract({ ...foundation, globalCss: foundation.globalCss.replace('@import "shadcn/tailwind.css";', "") }).errors).toContain('The global foundation is missing @import "shadcn/tailwind.css";');
  expect(evaluateFoundationContract({ ...foundation, design: `${foundation.design}\nUse oklch(0.2 0 0).` }).errors).toContain("DESIGN.md duplicates literal color values; keep runtime values in the global semantic token source.");
  expect(evaluateFoundationContract({ ...foundation, directPrimitiveImports: [{ module: "radix-ui", file: "src/components/screens/home.tsx", line: 12 }] }).errors[0]).toContain("bypasses src/components/ui");
});

async function dimensions(locator: Locator) {
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      display: style.display,
      flexDirection: style.flexDirection,
      backgroundColor: style.backgroundColor,
      color: style.color,
      borderColor: style.borderColor,
      padding: style.padding,
    };
  });
}

async function setTheme(page: Page, variant: LabVariant) {
  const themeButtonName = variant.locale === "vi" ? "Chọn giao diện màu" : "Choose color theme";
  await page.getByRole("button", { name: themeButtonName }).click();
  await page.getByRole("menuitemradio", { name: variant.themeLabel, exact: true }).click();
  if (variant.theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.evaluate(() => document.fonts.ready);
}

for (const variant of labVariants) {
  test(`shared component foundation has complete anatomy in ${variant.name}`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.setViewportSize({ width: variant.width, height: variant.height });
    await page.goto(variant.path);
    await expect(page.getByTestId("foundation-variants")).toBeVisible();
    await setTheme(page, variant);

    const horizontalSeparator = page.getByTestId("horizontal-separator-fixture").locator('[data-slot="separator"]');
    const verticalSeparator = page.getByTestId("vertical-separator-fixture").locator('[data-slot="separator"]');
    await expect(horizontalSeparator).toHaveAttribute("data-orientation", "horizontal");
    await expect(verticalSeparator).toHaveAttribute("data-orientation", "vertical");
    expect((await dimensions(horizontalSeparator)).height, "horizontal Separator must render its rule").toBe(1);
    expect((await dimensions(verticalSeparator)).width, "vertical Separator must render its rule").toBe(1);
    expect((await dimensions(verticalSeparator)).height, "vertical Separator must retain its intended extent").toBeGreaterThan(0);

    const horizontalTabs = page.getByTestId("horizontal-tabs-fixture").locator('[data-slot="tabs"]');
    const verticalTabs = page.getByTestId("vertical-tabs-fixture").locator('[data-slot="tabs"]');
    await expect(horizontalTabs).toHaveAttribute("data-orientation", "horizontal");
    await expect(verticalTabs).toHaveAttribute("data-orientation", "vertical");
    expect((await dimensions(horizontalTabs)).flexDirection, "horizontal Tabs composition must stack panels below the list").toBe("column");
    expect((await dimensions(verticalTabs)).flexDirection, "vertical Tabs composition must place panels beside the list").toBe("row");
    expect((await dimensions(page.getByTestId("vertical-tabs-fixture").locator('[data-slot="tabs-list"]'))).flexDirection).toBe("column");

    const scrollArea = page.getByTestId("scroll-area-fixture");
    await scrollArea.hover();
    const verticalScrollbar = scrollArea.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
    await expect(verticalScrollbar).toBeVisible();
    const scrollbarBounds = await dimensions(verticalScrollbar);
    expect(scrollbarBounds.height, "ScrollArea scrollbar must span its viewport").toBeGreaterThan(100);
    expect(scrollbarBounds.width, "ScrollArea scrollbar must use the shared 2.5 spacing size").toBe(10);
    await expect(scrollArea.locator('[data-slot="scroll-area-thumb"]')).toBeAttached();

    const slider = page.locator('[data-slot="slider"]').first();
    const track = slider.locator('[data-slot="slider-track"]');
    const range = slider.locator('[data-slot="slider-range"]');
    const thumb = slider.locator('[data-slot="slider-thumb"]');
    await expect(slider).toHaveAttribute("data-orientation", "horizontal");
    expect((await dimensions(track)).height, "Slider track must be visible at its design height").toBe(6);
    expect((await dimensions(range)).height, "Slider range must align with the track").toBe(6);
    expect((await dimensions(thumb)).width, "Slider thumb must retain non-zero geometry").toBeGreaterThan(0);
    const beforeSliderValue = await thumb.getAttribute("aria-valuenow");
    await thumb.focus();
    await page.keyboard.press("End");
    await expect(thumb).toHaveAttribute("aria-valuenow", "100");
    expect(beforeSliderValue).not.toBe("100");
    await page.keyboard.press("Home");
    await expect(thumb).toHaveAttribute("aria-valuenow", "0");

    const switchControl = page.locator("#showcase-switch");
    const checkedSwitchColor = await switchControl.evaluate((element) => getComputedStyle(element).backgroundColor);
    await expect(switchControl).toHaveAttribute("data-state", "checked");
    await switchControl.click();
    await expect(switchControl).toHaveAttribute("data-state", "unchecked");
    await expect.poll(() => switchControl.evaluate((element) => getComputedStyle(element).backgroundColor))
      .not.toBe(checkedSwitchColor);
    const uncheckedSwitchColor = await switchControl.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(checkedSwitchColor, "checked Switch must paint a track").not.toBe("rgba(0, 0, 0, 0)");
    expect(uncheckedSwitchColor, "unchecked Switch must paint a track").not.toBe("rgba(0, 0, 0, 0)");
    expect(checkedSwitchColor, "Switch states must have distinguishable track colors").not.toBe(uncheckedSwitchColor);

    const checkbox = page.locator("#showcase-check");
    await expect(checkbox).toHaveAttribute("data-state", "checked");
    expect((await dimensions(checkbox)).backgroundColor, "checked Checkbox must resolve its primary surface").not.toBe("rgba(0, 0, 0, 0)");
    await checkbox.click();
    await expect(checkbox).toHaveAttribute("data-state", "unchecked");
    await expect(checkbox.locator('[data-slot="checkbox-indicator"]')).toHaveCount(0);

    const selectedRadio = page.locator("#scope-team");
    const unselectedRadio = page.locator("#scope-private");
    await expect(selectedRadio).toHaveAttribute("data-state", "checked");
    await expect(selectedRadio.locator('[data-slot="radio-group-indicator"]')).toBeVisible();
    await expect(unselectedRadio).toHaveAttribute("data-state", "unchecked");
    await expect(unselectedRadio.locator('[data-slot="radio-group-indicator"]')).toBeHidden();
    await unselectedRadio.click();
    await expect(unselectedRadio).toHaveAttribute("data-state", "checked");
    await expect(unselectedRadio.locator('[data-slot="radio-group-indicator"]')).toBeVisible();

    if (variant.width < 640) {
      const overflow = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(overflow.content, `${variant.name} component lab must not overflow horizontally`).toBeLessThanOrEqual(overflow.viewport);
    }

    await scrollArea.hover();
    await expect(verticalScrollbar).toBeVisible();
    const foundationSection = page.getByTestId("foundation-variants");
    await foundationSection.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await foundationSection.screenshot({ path: `test-results/foundation/${variant.locale}-${variant.theme}-foundation.png`, animations: "disabled" });
    await page.getByTestId("selection-fixtures").screenshot({ path: `test-results/foundation/${variant.locale}-${variant.theme}-selection.png`, animations: "disabled" });
    expect(pageErrors, `${variant.name} runtime errors`).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`mobile Sidebar resolves its semantic theme tokens in ${theme} theme`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("dashboard/");
    await page.getByRole("button", { name: "Choose color theme" }).click();
    await page.getByRole("menuitemradio", { name: theme === "dark" ? "Dark" : "Light", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);

    await page.locator(".mobile-nav-trigger").click();
    const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"][data-side="left"]');
    await expect(sheet).toBeVisible();

    const styles = await sheet.evaluate((element) => {
      const footer = element.querySelector<HTMLElement>(".mobile-nav-footer");
      const expectedProbe = document.createElement("div");
      expectedProbe.style.borderTop = "1px solid var(--sidebar-border)";
      document.body.append(expectedProbe);
      const expectedSidebarBorder = getComputedStyle(expectedProbe).borderTopColor;

      const borderUtilityProbe = document.createElement("div");
      borderUtilityProbe.className = "border-t border-sidebar-border";
      document.body.append(borderUtilityProbe);
      const sidebarBorderUtility = getComputedStyle(borderUtilityProbe).borderTopColor;

      const outlineProbe = document.createElement("div");
      outlineProbe.className = "outline-2 outline-ring/50";
      document.body.append(outlineProbe);
      const expectedOutline = getComputedStyle(outlineProbe).outlineColor;

      const result = {
        sidebarBorderUtility,
        expectedSidebarBorder,
        footerBorderColor: footer ? getComputedStyle(footer).borderTopColor : "missing",
        outlineColor: getComputedStyle(element).outlineColor,
        expectedOutline,
      };
      expectedProbe.remove();
      borderUtilityProbe.remove();
      outlineProbe.remove();
      return result;
    });

    await page.screenshot({
      path: `test-results/foundation/mobile-sidebar-border-${theme}.png`,
      animations: "disabled",
    });
    expect.soft(styles.sidebarBorderUtility, "border-sidebar-border must resolve to the Sidebar token").toBe(styles.expectedSidebarBorder);
    expect.soft(styles.footerBorderColor, "the Sidebar footer divider must use the semantic sidebar border token").toBe(styles.expectedSidebarBorder);
    expect.soft(styles.outlineColor, "the global outline default must use the semantic ring token at 50% opacity").toBe(styles.expectedOutline);
  });
}

test("component lab exercises real shared compositions and keyboard/pointer states", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("dev/ui/");

  const menuTrigger = page.getByRole("button", { name: "Workspace navigation" });
  await menuTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Task board" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Task board" })).toBeHidden();

  await page.getByRole("link", { name: "Page 2" }).click();
  await expect(page.getByTestId("pagination-state")).toHaveText("Page 2");
  await expect(page.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");

  const commandInput = page.getByPlaceholder("Search workspace actions...");
  await commandInput.fill("no-matching-action");
  await expect(page.getByText("No matching actions.")).toBeVisible();
  await commandInput.fill("");
  await commandInput.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-slot="command-item"][data-selected="true"]')).toHaveCount(1);
  await page.getByRole("option", { name: "Create task" }).click();
  await expect(page.locator('[data-sonner-toast][data-type="success"]').filter({ hasText: "Create task" })).toBeVisible();

  const tooltipTrigger = page.getByRole("button", { name: "Show help" });
  await tooltipTrigger.hover();
  await expect(page.getByRole("tooltip")).toHaveText("This control has contextual help.");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Open sheet" }).click();
  const sheet = page.getByRole("dialog", { name: "Sheet preview" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("This body scrolls independently when its content grows.")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Close sheet" })).toBeVisible();
  const sheetBorderColors = await sheet.evaluate((element) => {
    const probe = document.createElement("div");
    probe.className = "border-l border-border";
    document.body.append(probe);
    const expected = getComputedStyle(probe).borderLeftColor;
    const actual = getComputedStyle(element).borderLeftColor;
    probe.remove();
    return { actual, expected };
  });
  expect(sheetBorderColors.actual, "the right-side Sheet must also use the semantic border token").toBe(sheetBorderColors.expected);
  await sheet.screenshot({ path: "test-results/foundation/sheet-right-light.png", animations: "disabled" });
  await sheet.getByRole("button", { name: "Close sheet" }).click();
  await expect(sheet).toBeHidden();
  expect(pageErrors, "composition runtime errors").toEqual([]);
});
