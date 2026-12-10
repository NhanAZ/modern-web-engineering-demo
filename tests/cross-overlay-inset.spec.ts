import { expect, test, type Locator } from "@playwright/test";

type SurfaceGeometry = {
  top: number;
  right: number;
  bottom: number;
  left: number;
  height: number;
  radius: string;
  background: string;
  itemPadding: string;
  popupPadding: string;
  popupRadius: string;
  scrollbarGutter: string;
};

type VisualContext = {
  name: string;
  prefix: string;
    languageName: string;
  colorScheme: "light" | "dark";
};

const contexts: VisualContext[] = [
  { name: "en-light-desktop", prefix: "", languageName: "English", colorScheme: "light" },
  { name: "en-dark-desktop", prefix: "", languageName: "English", colorScheme: "dark" },
  { name: "vi-light-desktop", prefix: "vi/", languageName: "Tiếng Việt", colorScheme: "light" },
  { name: "vi-dark-desktop", prefix: "vi/", languageName: "Tiếng Việt", colorScheme: "dark" },
];

const surfaceSnapshotStylePath = "tests/overlay-surface-snapshot.css";

async function measureSurfaceInset(popup: Locator, item: Locator): Promise<SurfaceGeometry> {
  const popupHandle = await popup.elementHandle();
  expect(popupHandle, "popup must have a rendered DOM boundary").not.toBeNull();
  return item.evaluate((node, popupNode) => {
    const surface = node.getBoundingClientRect();
    const boundary = popupNode.getBoundingClientRect();
    const itemStyle = getComputedStyle(node);
    const popupStyle = getComputedStyle(popupNode);
    return {
      top: surface.top - boundary.top,
      right: boundary.right - surface.right,
      bottom: boundary.bottom - surface.bottom,
      left: surface.left - boundary.left,
      height: surface.height,
      radius: itemStyle.borderTopLeftRadius,
      background: itemStyle.backgroundColor,
      itemPadding: itemStyle.padding,
      popupPadding: popupStyle.padding,
      popupRadius: popupStyle.borderTopLeftRadius,
      scrollbarGutter: popupStyle.scrollbarGutter,
    };
  }, popupHandle!);
}

async function settlePopupGeometry(popup: Locator) {
  await popup.evaluate(async (node) => {
    await Promise.all(node.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
}

for (const context of contexts) {
  test(`${context.name}: Select and Language menu share overlay inset and row geometry`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: context.colorScheme });
    await page.goto(`${context.prefix}tasks/`);
    if (context.colorScheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);

    const languageTrigger = page.locator(".locale-menu-trigger");
    await expect(languageTrigger).toBeVisible();
    await languageTrigger.click();
    const languagePopup = page.getByRole("menu").last();
    await expect(languagePopup).toBeVisible();
    const selectedLanguage = languagePopup.locator('[role="menuitemradio"][aria-checked="true"]');
    await expect(selectedLanguage).toBeVisible();
    await expect(selectedLanguage).toContainText(context.languageName);
    await selectedLanguage.hover();
    await settlePopupGeometry(languagePopup);
    await page.addStyleTag({ path: surfaceSnapshotStylePath });
    const languageSurface = await measureSurfaceInset(languagePopup, selectedLanguage);
    await expect(languagePopup).toHaveScreenshot(`${context.name}-language.png`, {
      animations: "disabled",
      maxDiffPixelRatio: 0.02,
    });
    await page.keyboard.press("Escape");

    const statusTrigger = page.locator('[data-slot="select-trigger"]').first();
    await statusTrigger.click();
    const statusPopup = page.getByRole("listbox");
    await expect(statusPopup).toBeVisible();
    const selectedStatus = statusPopup.locator('[data-slot="select-item"][data-state="checked"]');
    await expect(selectedStatus).toHaveCount(1);
    await settlePopupGeometry(statusPopup);
    const statusSurface = await measureSurfaceInset(statusPopup, selectedStatus);
    await expect(statusPopup).toHaveScreenshot(`${context.name}-all-statuses.png`, {
      animations: "disabled",
      maxDiffPixelRatio: 0.02,
    });

    for (const [component, surface] of [["Language menu", languageSurface], ["All statuses Select", statusSurface]] as const) {
      expect(surface.left, `${component}: painted row must clear the popup's left boundary`).toBeGreaterThanOrEqual(3.5);
      expect(surface.right, `${component}: painted row must clear the popup's right boundary`).toBeGreaterThanOrEqual(3.5);
      expect(surface.top, `${component}: painted row must clear the popup's top boundary`).toBeGreaterThanOrEqual(3.5);
      expect(surface.bottom, `${component}: painted row must clear the popup's bottom boundary`).toBeGreaterThanOrEqual(3.5);
      expect(surface.popupPadding, `${component}: popup uses the shared 4px content inset`).toBe("4px");
      expect(surface.scrollbarGutter, `${component}: popup preserves its stable native scrollbar gutter`).toBe("stable");
    }

    expect(statusSurface.left).toBeCloseTo(languageSurface.left, 0);
    expect(statusSurface.right).toBeCloseTo(languageSurface.right, 0);
    expect(statusSurface.height).toBeCloseTo(languageSurface.height, 0);
    expect(statusSurface.radius).toBe(languageSurface.radius);
    expect(statusSurface.itemPadding).toBe(languageSurface.itemPadding);
    expect(statusSurface.popupRadius).toBe(languageSurface.popupRadius);
    expect(statusSurface.background).toBe(languageSurface.background);
    expect(statusSurface.height).toBeCloseTo(28, 0);
    expect(statusSurface.itemPadding).toBe("4px 32px 4px 6px");
    expect(statusSurface.radius).toBe("8px");
    expect(statusSurface.popupRadius).toBe("10px");
    expect(statusSurface.popupPadding).toBe("4px");
  });
}
