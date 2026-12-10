import { expect, test, type Locator, type Page } from "@playwright/test";

async function centerDelta(container: Locator, child: Locator) {
  const [outer, inner] = await Promise.all([container.boundingBox(), child.boundingBox()]);
  expect(outer, "the component frame must be visible").not.toBeNull();
  expect(inner, "the rendered interior must be visible").not.toBeNull();
  return {
    x: Math.abs(outer!.x + outer!.width / 2 - (inner!.x + inner!.width / 2)),
    y: Math.abs(outer!.y + outer!.height / 2 - (inner!.y + inner!.height / 2)),
  };
}

async function waitForColorTokens(locator: Locator, backgroundToken: string, foregroundToken: string) {
  await expect.poll(() => locator.evaluate((element, tokens) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${tokens.background})`;
    probe.style.color = `var(${tokens.foreground})`;
    document.body.append(probe);
    const expectedBackground = getComputedStyle(probe).backgroundColor;
    const expectedForeground = getComputedStyle(probe).color;
    probe.remove();
    const actual = getComputedStyle(element);
    return actual.backgroundColor === expectedBackground && actual.color === expectedForeground;
  }, { background: backgroundToken, foreground: foregroundToken })).toBe(true);
}

async function waitForBackgroundToken(locator: Locator, token: string) {
  await expect.poll(() => locator.evaluate((element, backgroundToken) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${backgroundToken})`;
    document.body.append(probe);
    const expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return getComputedStyle(element).backgroundColor === expected;
  }, token)).toBe(true);
}

async function contrastRatio(background: Locator, foreground: Locator, foregroundProperty: "backgroundColor" | "color" = "backgroundColor") {
  const foregroundColor = await foreground.evaluate((element, property) => getComputedStyle(element)[property], foregroundProperty);
  return background.evaluate((element, foregroundColor) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const color = (value: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data);
    };
    const blend = (top: number[], bottom: number[]) => {
      const alpha = top[3] / 255;
      const bottomAlpha = bottom[3] / 255;
      const outputAlpha = alpha + bottomAlpha * (1 - alpha);
      return [0, 1, 2].map((index) => (top[index] * alpha + bottom[index] * bottomAlpha * (1 - alpha)) / outputAlpha).concat(outputAlpha * 255);
    };
    const layers: Element[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) layers.unshift(node);
    let background = [255, 255, 255, 255];
    for (const node of layers) background = blend(color(getComputedStyle(node).backgroundColor), background);
    const foreground = blend(color(foregroundColor), background);
    const luminance = (rgba: number[]) => {
      const channel = (value: number) => {
        const srgb = value / 255;
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(rgba[0]) + 0.7152 * channel(rgba[1]) + 0.0722 * channel(rgba[2]);
    };
    const backgroundLuminance = luminance(background);
    const foregroundLuminance = luminance(foreground);
    return {
      ratio: (Math.max(backgroundLuminance, foregroundLuminance) + 0.05)
        / (Math.min(backgroundLuminance, foregroundLuminance) + 0.05),
      backgroundColor: getComputedStyle(element).backgroundColor,
      foregroundColor,
      effectiveBackground: background.slice(0, 3),
    };
  }, foregroundColor);
}

async function setTheme(page: Page, theme: "Light" | "Dark") {
  await page.getByRole("button", { name: "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
}

test("RadioGroup indicators stay centered and contrasted in Settings and default task view", async ({ browser }) => {
  const baseUrl = String(test.info().project.use.baseURL);
  let radioOptionsMeasured = 0;
  let selectedInteriorChecks = 0;
  const contexts = [
    { theme: "Light", scheme: "light" as const, viewport: { width: 1440, height: 1050 }, dpr: 1 },
    { theme: "Dark", scheme: "dark" as const, viewport: { width: 390, height: 844 }, dpr: 2 },
  ];

  for (const item of contexts) {
    const context = await browser.newContext({ viewport: item.viewport, deviceScaleFactor: item.dpr, colorScheme: item.scheme });
    const page = await context.newPage();
    await page.goto(new URL("settings/", baseUrl).toString());
    if (item.theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByRole("tab", { name: "Preferences" }).click();

    const themeOptions = page.locator('[data-slot="radio-group"].appearance-options [data-slot="radio-group-item"]');
    const taskViewOptions = page.locator('[data-slot="radio-group"] #view-list, [data-slot="radio-group"] #view-board');
    await expect(themeOptions).toHaveCount(3);
    await expect(taskViewOptions).toHaveCount(2);
    radioOptionsMeasured += await themeOptions.count() + await taskViewOptions.count();

    for (const id of ["theme-light", "theme-dark", "theme-system"]) {
      const choice = page.locator(`#${id}`);
      await choice.click();
      await expect(choice).toHaveAttribute("data-state", "checked");
      const indicator = choice.locator('[data-slot="radio-group-indicator"]');
      const dot = indicator.locator("span");
      const indicatorDelta = await centerDelta(choice, indicator);
      const dotDelta = await centerDelta(choice, dot);
      expect(indicatorDelta.x, `${item.theme} ${id} indicator horizontal center delta`).toBeLessThanOrEqual(1);
      expect(indicatorDelta.y, `${item.theme} ${id} indicator vertical center delta`).toBeLessThanOrEqual(1);
      expect(dotDelta.x, `${item.theme} ${id} dot horizontal center delta`).toBeLessThanOrEqual(1);
      expect(dotDelta.y, `${item.theme} ${id} dot vertical center delta`).toBeLessThanOrEqual(1);
      const radioContrast = await contrastRatio(choice, dot);
      expect(radioContrast.backgroundColor, `${id} checked radio surface must use the selected token`).not.toBe("rgba(0, 0, 0, 0)");
      expect(radioContrast.ratio, `${item.theme} ${id} radio dot contrast`).toBeGreaterThanOrEqual(3);
      selectedInteriorChecks++;
      if (id === "theme-system") await page.locator(".appearance-option").filter({ has: choice }).screenshot({
        path: `screenshots/components/radio-system-${item.theme.toLowerCase()}-${item.viewport.width}-dpr-${item.dpr}.png`,
      });
    }
    const system = page.locator("#theme-system");
    const indicator = system.locator('[data-slot="radio-group-indicator"]');
    const dot = indicator.locator("span");

    const internalStyles = await system.evaluate((root) => {
      const indicator = root.querySelector('[data-slot="radio-group-indicator"]')!;
      const dot = indicator.querySelector("span")!;
      return {
        rootAttributes: Array.from(root.attributes).map(({ name, value }) => [name, value]),
        indicatorMargin: getComputedStyle(indicator).marginTop,
        indicatorDisplay: getComputedStyle(indicator).display,
        dotMargin: getComputedStyle(dot).marginTop,
        dotPosition: getComputedStyle(dot).position,
        dotTransform: getComputedStyle(dot).translate,
        zoom: getComputedStyle(document.documentElement).zoom,
        dpr: window.devicePixelRatio,
      };
    });
    expect(internalStyles.indicatorMargin, "the RadioGroup Indicator must not inherit card-copy spacing").toBe("0px");
    expect(internalStyles.dotMargin, "the radio dot must not inherit card-copy spacing").toBe("0px");
    const list = page.locator("#view-list");
    await list.click();
    const listIndicatorDelta = await centerDelta(list, list.locator('[data-slot="radio-group-indicator"]'));
    expect(listIndicatorDelta.y, `${item.theme} default task view indicator vertical center delta`).toBeLessThanOrEqual(1);
    await list.focus();
    const board = page.locator("#view-board");
    await page.keyboard.down("ArrowRight");
    await expect(board).toBeFocused();
    await page.keyboard.up("ArrowRight");
    await expect(board).toHaveAttribute("aria-checked", "true");
    const boardDotDelta = await centerDelta(board, board.locator('[data-slot="radio-group-indicator"] span'));
    expect(boardDotDelta.y, `${item.theme} selected Board indicator vertical center delta`).toBeLessThanOrEqual(1);
    selectedInteriorChecks++;
    await page.keyboard.down("ArrowLeft");
    await expect(list).toBeFocused();
    await page.keyboard.up("ArrowLeft");
    await expect(list).toHaveAttribute("aria-checked", "true");
    selectedInteriorChecks++;

    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.25 });
    await expect.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(1.25, 2);
    const zoomDelta = await centerDelta(system, dot);
    expect(zoomDelta.y, `${item.theme} System dot at 125% page scale`).toBeLessThanOrEqual(1);
    await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
    await context.close();
  }
  console.log(`RadioGroup geometry inventory: ${radioOptionsMeasured} option instances enumerated; ${selectedInteriorChecks} selected interior states measured in Light/Dark and DPR 1/2 contexts.`);
});

test("Checkbox, Switch, and Slider internals meet state and centering contracts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  let checkboxInstances = 0;
  let switchStateInstances = 0;
  let sliderInstances = 0;

  for (const theme of ["Light", "Dark"] as const) {
    await page.goto("projects/");
    await setTheme(page, theme);
    const checkboxes = page.locator('[data-slot="checkbox"]:visible');
    await expect(checkboxes).not.toHaveCount(0);
    checkboxInstances += await checkboxes.count();
    for (let index = 0; index < await checkboxes.count(); index++) {
      const checkbox = checkboxes.nth(index);
      if (await checkbox.getAttribute("data-state") !== "checked") await checkbox.click();
      await expect(checkbox).toHaveAttribute("data-state", "checked");
      await waitForColorTokens(checkbox, "--primary", "--primary-foreground");
      const checkIcon = checkbox.locator("svg");
      const checkboxDelta = await centerDelta(checkbox, checkIcon);
      expect(checkboxDelta.x, `${theme} Checkbox ${index} glyph horizontal center delta`).toBeLessThanOrEqual(1);
      expect(checkboxDelta.y, `${theme} Checkbox ${index} glyph vertical center delta`).toBeLessThanOrEqual(1);
      const checkboxContrast = await contrastRatio(checkbox, checkIcon, "color");
      expect(checkboxContrast.backgroundColor, "checked Checkbox must use its selected surface token").not.toBe("rgba(0, 0, 0, 0)");
      expect(checkboxContrast.ratio, `${theme} Checkbox ${index} check icon contrast`).toBeGreaterThanOrEqual(3);
      if (index === 0) await checkbox.screenshot({ path: `screenshots/components/checkbox-checked-${theme.toLowerCase()}-1440.png` });
      await checkbox.click();
      await expect(checkbox).toHaveAttribute("data-state", "unchecked");
    }

    await page.goto("settings/");
    await setTheme(page, theme);
    await page.getByRole("tab", { name: "Notifications" }).click();
    const switches = page.getByRole("switch");
    await expect(switches).toHaveCount(3);
    for (let index = 0; index < await switches.count(); index++) {
      const control = switches.nth(index);
      const thumb = control.locator('[data-slot="switch-thumb"]');
      let checkedPosition: number | undefined;
      let uncheckedPosition: number | undefined;
      for (const checked of [false, true]) {
        switchStateInstances++;
        const currentlyChecked = await control.getAttribute("aria-checked") === "true";
        if (currentlyChecked !== checked) await control.click();
        await expect(control).toHaveAttribute("data-state", checked ? "checked" : "unchecked");
        await expect.poll(() => control.evaluate((root, isChecked) => {
          const thumb = root.querySelector('[data-slot="switch-thumb"]')!.getBoundingClientRect();
          const track = root.getBoundingClientRect();
          return isChecked ? track.right - thumb.right : thumb.left - track.left;
        }, checked)).toBeLessThanOrEqual(1.5);
        const placement = await control.evaluate((root, checked) => {
          const thumb = root.querySelector('[data-slot="switch-thumb"]')!;
          const track = root.getBoundingClientRect();
          const knob = thumb.getBoundingClientRect();
          const style = getComputedStyle(root);
          return {
            topDelta: Math.abs(track.top + track.height / 2 - (knob.top + knob.height / 2)),
            endInset: checked ? track.right - knob.right : knob.left - track.left,
            thumbCenterX: knob.left + knob.width / 2,
            trackWidth: track.width,
            trackHeight: track.height,
            thumbWidth: knob.width,
            thumbHeight: knob.height,
            trackColor: style.backgroundColor,
            trackDisplay: style.display,
            trackVisibility: style.visibility,
            trackOpacity: Number(style.opacity),
            transform: getComputedStyle(thumb).transform,
            thumbMarginTop: getComputedStyle(thumb).marginTop,
            track: { x: track.x, y: track.y, width: track.width, height: track.height, state: root.getAttribute("data-state"), attributes: Array.from(root.attributes).map(({ name, value }) => [name, value]) },
            knob: { x: knob.x, y: knob.y, width: knob.width, height: knob.height, className: (thumb as HTMLElement).className, attributes: Array.from(thumb.attributes).map(({ name, value }) => [name, value]) },
          };
        }, checked);
        expect(placement.topDelta, `${theme} Switch ${index} ${checked ? "checked" : "unchecked"} thumb vertical centering`).toBeLessThanOrEqual(1);
        expect(placement.trackWidth, `${theme} Switch ${index} track width`).toBe(32);
        expect(placement.trackHeight, `${theme} Switch ${index} track height`).toBeCloseTo(18.4, 1);
        expect(placement.thumbWidth, `${theme} Switch ${index} thumb width`).toBe(16);
        expect(placement.thumbHeight, `${theme} Switch ${index} thumb height`).toBe(16);
        expect(placement.trackDisplay).not.toBe("none");
        expect(placement.trackVisibility).toBe("visible");
        expect(placement.trackOpacity).toBeGreaterThan(0);
        expect(placement.thumbMarginTop, `${theme} Switch ${index} thumb must not inherit row-copy spacing`).toBe("0px");
        expect(placement.endInset, `${theme} Switch ${index} ${checked ? "checked" : "unchecked"} thumb endpoint`).toBeLessThanOrEqual(1.5);
        expect(placement.trackColor, `${theme} Switch ${index} ${checked ? "checked" : "unchecked"} track token`).not.toBe("rgba(0, 0, 0, 0)");
        await waitForBackgroundToken(control, checked ? "--primary" : "--control-track");
        const trackSurfaceContrast = await contrastRatio(control.locator("xpath=.."), control);
        expect(trackSurfaceContrast.ratio, `${theme} Switch ${index} ${checked ? "checked" : "unchecked"} track versus adjacent surface`).toBeGreaterThanOrEqual(4.5);
        const switchContrast = await contrastRatio(control, thumb);
        expect(switchContrast.ratio, `${theme} Switch ${index} thumb contrast`).toBeGreaterThanOrEqual(3);
        if (checked) checkedPosition = placement.thumbCenterX;
        else uncheckedPosition = placement.thumbCenterX;
        if (index === 0 && checked) {
          await control.screenshot({ path: `screenshots/components/switch-checked-${theme.toLowerCase()}-1440.png` });
          await control.hover();
          await waitForBackgroundToken(control, "--primary");
          await control.focus();
          await page.keyboard.press("Space");
          await expect(control).toHaveAttribute("aria-checked", "false");
          const focusRing = await control.evaluate((root) => getComputedStyle(root).boxShadow);
          expect(focusRing, `${theme} Switch keyboard focus ring`).not.toBe("none");
          await page.keyboard.press("Space");
          await expect(control).toHaveAttribute("aria-checked", "true");
        }
        if (index === 0 && !checked) {
          await control.screenshot({ path: `screenshots/components/switch-unchecked-${theme.toLowerCase()}-1440.png` });
        }
      }
      expect(checkedPosition! - uncheckedPosition!, `${theme} Switch ${index} state changes must move its thumb`).toBeGreaterThan(10);
    }

    await page.getByRole("tab", { name: "Preferences" }).click();
    const slider = page.getByRole("slider", { name: /density/i });
    await expect(slider).toBeVisible();
    sliderInstances++;
    const sliderParts = await slider.evaluate((thumb) => {
      const root = thumb.closest<HTMLElement>('[data-slot="slider"]')!;
      const track = root.querySelector<HTMLElement>('[data-slot="slider-track"]')!;
      const range = root.querySelector<HTMLElement>('[data-slot="slider-range"]')!;
      const outer = track.getBoundingClientRect();
      const inner = thumb.getBoundingClientRect();
      const fill = range.getBoundingClientRect();
      return {
        orientation: root.getAttribute("data-orientation"),
        trackHeight: outer.height,
        thumbCenterDelta: Math.abs(outer.top + outer.height / 2 - (inner.top + inner.height / 2)),
        thumbWithinTrack: inner.left >= outer.left && inner.right <= outer.right,
        rangeHeight: fill.height,
        rootState: Array.from(root.attributes).map(({ name, value }) => [name, value]),
        thumbValue: thumb.getAttribute("aria-valuenow"),
      };
    });
    expect(sliderParts.orientation).toBe("horizontal");
    expect(sliderParts.trackHeight, `${theme} Slider track height`).toBe(6);
    expect(sliderParts.thumbCenterDelta, `${theme} Slider thumb vertical centering`).toBeLessThanOrEqual(1);
    expect(sliderParts.thumbWithinTrack, `${theme} Slider thumb must stay within the track`).toBe(true);
    expect(sliderParts.rangeHeight, `${theme} Slider fill must align to the track`).toBe(6);
    const sliderRoot = page.locator('[data-slot="slider"]');
    const sliderBounds = await sliderRoot.boundingBox();
    expect(sliderBounds).not.toBeNull();
    const sliderClip = {
      x: Math.max(0, sliderBounds!.x - 8),
      y: Math.max(0, sliderBounds!.y - 8),
      width: sliderBounds!.width + 16,
      height: sliderBounds!.height + 16,
    };
    await page.screenshot({ path: `screenshots/components/slider-control-${theme.toLowerCase()}-1440.png`, clip: sliderClip });
    const before = Number(sliderParts.thumbValue);
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
    await page.screenshot({
      path: `screenshots/components/slider-control-focused-${theme.toLowerCase()}-1440.png`,
      clip: sliderClip,
    });
  }
  console.log(`Control geometry inventory: ${checkboxInstances} visible Checkbox instances, ${switchStateInstances} Switch state instances, and ${sliderInstances} Slider instances verified across both themes.`);
});

test("Button icons, Badge labels, and Avatar fallbacks stay aligned across themes, DPR, and page scale", async ({ browser }) => {
  test.setTimeout(60_000);
  const baseUrl = String(test.info().project.use.baseURL);
  let buttonInstances = 0;
  let badgeInstances = 0;
  let avatarInstances = 0;
  for (const item of [
    { theme: "Light", colorScheme: "light" as const, dpr: 1 },
    { theme: "Dark", colorScheme: "dark" as const, dpr: 2 },
  ]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: item.colorScheme, deviceScaleFactor: item.dpr });
    const page = await context.newPage();
    await page.goto(new URL("projects/", baseUrl).toString());
    if (item.theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);

    for (const route of ["./", "dashboard/", "projects/", "tasks/", "settings/", "sign-in/", "sign-up/", "forgot-password/"]) {
      if (route !== "projects/") await page.goto(new URL(route, baseUrl).toString());
      const buttonMetrics = await page.locator('[data-slot="button"]:visible').evaluateAll((buttons) => buttons.flatMap((button) => {
        const icon = button.querySelector("svg");
        if (!icon || icon.getClientRects().length === 0) return [];
        const root = button.getBoundingClientRect();
        const glyph = icon.getBoundingClientRect();
        return [{ label: button.getAttribute("aria-label") || button.textContent?.trim().slice(0, 40), deltaY: Math.abs(root.top + root.height / 2 - (glyph.top + glyph.height / 2)) }];
      }));
      buttonInstances += buttonMetrics.length;
      expect(buttonMetrics.filter((metric) => metric.deltaY > 1), `${item.theme} ${route} Button icon vertical centers`).toEqual([]);
      if (route === "projects/" && buttonMetrics.length > 0) {
        await page.locator('[data-slot="button"]:visible').filter({ has: page.locator("svg") }).first().screenshot({ path: `screenshots/components/button-icon-${item.theme.toLowerCase()}.png` });
      }

      const badges = page.locator('[data-slot="badge"]:visible');
      badgeInstances += await badges.count();
      if (route === "projects/" && await badges.count() > 0) {
        await badges.first().screenshot({ path: `screenshots/components/badge-label-${item.theme.toLowerCase()}.png` });
      }
      for (let index = 0; index < await badges.count(); index++) {
        const badge = badges.nth(index);
        const metrics = await badge.evaluate((element) => {
          const style = getComputedStyle(element);
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const outer = element.getBoundingClientRect();
          return {
            deltaY: Math.abs(outer.top + outer.height / 2 - (text.top + text.height / 2)),
            display: style.display,
            alignItems: style.alignItems,
            background: style.backgroundColor,
            foreground: style.color,
            text: element.textContent?.trim(),
          };
        });
        expect(metrics.deltaY, `${item.theme} ${route} Badge ${index} text centering`).toBeLessThanOrEqual(1);
        expect(["flex", "inline-flex"]).toContain(metrics.display);
        expect(metrics.alignItems).toBe("center");
        const badgeContrast = await contrastRatio(badge, badge, "color");
        expect(badgeContrast.ratio, `${item.theme} ${route} Badge ${index} text contrast`).toBeGreaterThanOrEqual(4.5);
      }

      const avatars = page.locator('[data-slot="avatar"]:visible').filter({ has: page.locator('[data-slot="avatar-fallback"]') });
      avatarInstances += await avatars.count();
      if (route === "projects/" && await avatars.count() > 0) {
        await avatars.first().screenshot({ path: `screenshots/components/avatar-fallback-${item.theme.toLowerCase()}.png` });
      }
      for (let index = 0; index < await avatars.count(); index++) {
        const avatar = avatars.nth(index);
        const size = await avatar.getAttribute("data-size");
        const accountAvatarVariant = await avatar.evaluate((element) => {
          if (element.closest(".account-trigger-rail")) return "rail";
          if (element.closest(".account-trigger")) return "compact";
          return null;
        });
        const expectedSize = accountAvatarVariant === "compact"
          ? 30
          : accountAvatarVariant === "rail"
            ? 32
            : ({ sm: 24, default: 32, lg: 40, xl: 48 } as const)[size as "sm" | "default" | "lg" | "xl"];
        const avatarBounds = await avatar.boundingBox();
        expect(avatarBounds?.width, `${item.theme} ${route} Avatar ${index} ${size} width`).toBe(expectedSize);
        expect(avatarBounds?.height, `${item.theme} ${route} Avatar ${index} ${size} height`).toBe(expectedSize);
        const fallback = avatar.locator('[data-slot="avatar-fallback"]');
        const delta = await centerDelta(avatar, fallback);
        expect(delta.x, `${item.theme} ${route} Avatar ${index} fallback horizontal alignment`).toBeLessThanOrEqual(1);
        expect(delta.y, `${item.theme} ${route} Avatar ${index} fallback vertical alignment`).toBeLessThanOrEqual(1);
        const initials = await fallback.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const frame = element.getBoundingClientRect();
          return Math.abs(frame.top + frame.height / 2 - (text.top + text.height / 2));
        });
        expect(initials, `${item.theme} ${route} Avatar ${index} initials baseline alignment`).toBeLessThanOrEqual(1);
        const avatarContrast = await contrastRatio(fallback, fallback, "color");
        expect(avatarContrast.ratio, `${item.theme} ${route} Avatar ${index} initials contrast`).toBeGreaterThanOrEqual(4.5);
      }

      if (route === "dashboard/") {
        await page.screenshot({ path: `screenshots/components/dashboard-micro-alignment-${item.theme.toLowerCase()}-dpr-${item.dpr}.png`, fullPage: true });
      }
    }

    await page.goto(new URL("settings/", baseUrl).toString());
    const scaleSession = await context.newCDPSession(page);
    await scaleSession.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.25 });
    await expect.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(1.25, 2);
    const avatar = page.locator('[data-slot="avatar"]:visible').first();
    await expect(avatar).toBeVisible();
    const avatarDelta = await centerDelta(avatar, avatar.locator('[data-slot="avatar-fallback"]'));
    expect(avatarDelta.x, `${item.theme} Avatar frame under 125% page scale`).toBeLessThanOrEqual(1);
    expect(avatarDelta.y, `${item.theme} Avatar frame under 125% page scale`).toBeLessThanOrEqual(1);
    await context.close();
  }
  console.log(`Presentation geometry inventory: ${buttonInstances} icon-bearing Button instances, ${badgeInstances} Badge instances, and ${avatarInstances} Avatar fallback instances verified across Dashboard, Projects, Tasks, Settings, Light/Dark, and DPR 1/2.`);
});
