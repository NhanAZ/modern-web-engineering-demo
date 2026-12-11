import { expect, test } from "@playwright/test";

for (const [name, triggerLabel] of [
  ["command palette", "Search workspace"],
  ["task editor", "Create task"],
] as const) {
  test(`${name} keeps its close transition mounted`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto("en-gb/dashboard/");
    const trigger = page.getByRole("button", { name: triggerLabel, exact: true });
    const dialog = page.locator('[data-slot="dialog-content"]');
    await trigger.hover();
    await trigger.click();
    await expect(dialog).toHaveAttribute("data-state", "open");
    const overlay = page.locator('[data-slot="dialog-overlay"]');
    await expect(overlay).toBeVisible();
    const backdrop = await overlay.evaluate((element) => {
      const style = getComputedStyle(element);
      return { filter: style.backdropFilter, animation: style.animationName, running: element.getAnimations().filter((animation) => animation.playState === "running").length };
    });
    expect(backdrop).toEqual({ filter: "blur(2px)", animation: "none", running: 0 });
    await dialog.evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
    });

    await page.evaluate(() => {
      const content = document.querySelector('[data-slot="dialog-content"]');
      if (!content) throw new Error("Dialog content was not mounted before the close check.");
      (window as Window & { __dialogCloseTransition?: { state: string | null; animations: string[] } }).__dialogCloseTransition = undefined;
      new MutationObserver(() => {
        if (content.getAttribute("data-state") !== "closed") return;
        requestAnimationFrame(() => {
          (window as Window & { __dialogCloseTransition?: { state: string | null; animations: string[] } }).__dialogCloseTransition = {
            state: content.getAttribute("data-state"),
            animations: content.getAnimations().filter((animation) => animation.playState === "running").map((animation) => (animation as CSSAnimation).animationName),
          };
        });
      }).observe(content, { attributes: true, attributeFilter: ["data-state"] });
    });

    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => (window as Window & { __dialogCloseTransition?: { state: string | null; animations: string[] } }).__dialogCloseTransition ?? null)).toMatchObject({ state: "closed" });
    const closeTransition = await page.evaluate(() => (window as Window & { __dialogCloseTransition?: { state: string | null; animations: string[] } }).__dialogCloseTransition);
    expect(closeTransition?.animations.length, "the primitive must remain mounted while its exit animation is active").toBeGreaterThan(0);
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
}

test("keeps the mobile sheet backdrop blur static while preserving close behavior", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("en-gb/dashboard/");
  const trigger = page.getByRole("button", { name: "Open navigation", exact: true });
  await trigger.click();

  const overlay = page.locator('[data-slot="sheet-overlay"]');
  await expect(overlay).toBeVisible();
  const backdrop = await overlay.evaluate((element) => {
    const style = getComputedStyle(element);
    return { filter: style.backdropFilter, animation: style.animationName, running: element.getAnimations().filter((animation) => animation.playState === "running").length };
  });
  expect(backdrop.filter).toBe("blur(2px)");
  expect(backdrop.animation).toBe("none");
  expect(backdrop.running).toBe(0);

  await page.keyboard.press("Escape");
  await expect(overlay).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("keeps reduced-motion dialog transitions effectively immediate without removing backdrop depth", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("en-gb/dashboard/");
  const trigger = page.getByRole("button", { name: "Create task", exact: true });
  await trigger.click();

  const dialog = page.locator('[data-slot="dialog-content"]');
  await expect(dialog).toHaveAttribute("data-state", "open");
  const motion = await dialog.evaluate((element) => {
    const style = getComputedStyle(element);
    const toMilliseconds = (value: string) => value.trim().endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
    return { animationMs: toMilliseconds(style.animationDuration.split(",")[0]), transitionMs: toMilliseconds(style.transitionDuration.split(",")[0]) };
  });
  expect(motion.animationMs).toBeLessThanOrEqual(1);
  expect(motion.transitionMs).toBeLessThanOrEqual(1);
  await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCSS("backdrop-filter", "blur(2px)");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("keeps the AlertDialog backdrop blur static while preserving confirmation behavior", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("en-gb/projects/");
  await page.getByRole("checkbox", { name: "Select Customer research" }).check();
  const trigger = page.getByRole("button", { name: "Delete 1", exact: true });
  await trigger.click();

  const alertDialog = page.getByRole("alertdialog");
  await expect(alertDialog).toBeVisible();
  const overlay = page.locator('[data-slot="alert-dialog-overlay"]');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveCSS("backdrop-filter", "blur(2px)");
  await expect(overlay).toHaveCSS("animation-name", "none");

  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(alertDialog).toBeHidden();
});

test("resets Create Task form state when the persistently loaded dialog is reopened", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("en-gb/dashboard/");
  const trigger = page.getByRole("button", { name: "Create task", exact: true });
  await trigger.hover();
  await trigger.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.getByRole("textbox", { name: "Task name" }).fill("Temporary task title");
  await page.getByRole("textbox", { name: "Description" }).fill("Temporary description");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Task name" })).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue("");
});
