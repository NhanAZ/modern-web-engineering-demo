import { expect, test, type Locator, type Page } from "@playwright/test";

async function expectControlsAtHeight(controls: Locator, height: number, label: string) {
  const metrics = await controls.evaluateAll((nodes) => nodes.map((node) => {
    const element = node as HTMLElement;
    const rect = element.getBoundingClientRect();
    return {
      label: element.getAttribute("aria-label") || element.textContent?.trim() || element.getAttribute("data-slot") || element.tagName,
      height: rect.height,
      size: element.dataset.size ?? null,
    };
  }));
  expect(metrics.length, `${label} should render controls`).toBeGreaterThan(0);
  for (const metric of metrics) {
    expect(metric.height, `${label} ${metric.label} rendered height`).toBe(height);
  }
  return metrics;
}

async function selectOneVisibleRow(page: Page, route: "projects/" | "tasks/") {
  if (route === "tasks/") await page.getByRole("tab").first().click();
  const rowCheckboxes = page.locator('[data-slot="checkbox"]:visible');
  const count = await rowCheckboxes.count();
  expect(count, `${route} should render selectable rows`).toBeGreaterThan(1);
  await rowCheckboxes.last().click();
}

test("project and task filter bars use the shared default control height", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["projects/", "tasks/"] as const) {
      await page.goto(route);
      const toolbar = page.locator(route === "projects/" ? ".projects-toolbar" : ".tasks-toolbar");
      const filters = toolbar.locator('[data-slot="select-trigger"]');
      const search = toolbar.locator('.toolbar-search [data-slot="input"]');
      await expect(search).toBeVisible();
      await expect(filters.first()).toBeVisible();

      const filterMetrics = await expectControlsAtHeight(
        toolbar.locator('.toolbar-search [data-slot="input"], [data-slot="select-trigger"]'),
        32,
        `${route} ${width}px search and filters`,
      );
      expect(filterMetrics.filter((item) => item.size === "default")).toHaveLength(await filters.count());

      await selectOneVisibleRow(page, route);
      const bulkAction = toolbar.locator('button[data-variant="destructive"]');
      await expect(bulkAction).toBeVisible();
      const actionMetrics = await expectControlsAtHeight(bulkAction, 32, `${route} ${width}px bulk action`);
      expect(actionMetrics[0].size, `${route} bulk action uses the official default Button variant`).toBe("default");
      await toolbar.screenshot({ path: `test-results/${route.slice(0, -1)}-filter-bar-${width}.png` });
    }
  }
});

test("task form controls and dialog footer share the default control height", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("dashboard/");
    await page.locator(".topbar-actions .create-button").click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog).toBeVisible();
    await dialog.evaluate(async (element) => {
      await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
    });

    const formControls = dialog.locator(
      '#task-title, #task-project, #task-status, #task-priority, button[role="combobox"][aria-label="Assignee"], button[aria-label^="Due date"]',
    );
    await expectControlsAtHeight(formControls, 32, `task dialog ${width}px form controls`);
    const selects = dialog.locator('[data-slot="select-trigger"]');
    expect(await selects.count()).toBe(3);
    for (let index = 0; index < await selects.count(); index += 1) {
      await expect(selects.nth(index)).toHaveAttribute("data-size", "default");
    }

    const footerButtons = dialog.locator('[data-slot="dialog-footer"] button[data-slot="button"]');
    const footerMetrics = await expectControlsAtHeight(footerButtons, 32, `task dialog ${width}px footer`);
    expect(footerMetrics.map((item) => item.size)).toEqual(["default", "default"]);
    await page.screenshot({ path: `test-results/task-dialog-control-sizing-${width}.png` });
  }
});

test("public header actions share the large-control scale across locale and responsive layouts", async ({ page }, testInfo) => {
  for (const locale of ["en", "vi"] as const) {
    for (const width of [1440, 1024, 821, 820, 768, 621, 620, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(locale === "en" ? "./" : "vi/");
      const header = page.locator(".public-header");
      const workspaceAction = header.locator(".public-header-auth [data-slot='button']");
      const localeAction = header.locator(".public-header-controls .locale-menu-trigger");
      const themeAction = header.locator(".public-header-controls button[aria-label*='theme'], .public-header-controls button[aria-label*='giao diện']");
      await expect(workspaceAction).toBeVisible();
      await expect(localeAction).toBeVisible();
      await expect(themeAction).toBeVisible();

      const controls = await Promise.all([workspaceAction, localeAction, themeAction].map(async (control) => ({
        height: await control.evaluate((element) => element.getBoundingClientRect().height),
        cssHeight: await control.evaluate((element) => getComputedStyle(element).height),
        size: await control.getAttribute("data-size"),
        rect: await control.boundingBox(),
      })));
      if (locale === "en" && width === 1440) {
        await page.screenshot({ path: testInfo.outputPath("public-header-controls-desktop.png") });
      }
      if (locale === "en" && width === 390) {
        await page.screenshot({ path: testInfo.outputPath("public-header-controls-mobile.png") });
      }
      expect(controls.map(({ height }) => height), `${locale} public header controls at ${width}px`).toEqual([36, 36, 36]);
      expect(controls.map(({ cssHeight }) => cssHeight), `${locale} computed public header control heights at ${width}px`).toEqual(["36px", "36px", "36px"]);
      expect(controls.map(({ size }) => size), `${locale} public header variants at ${width}px`).toEqual(["lg", "lg", "icon-lg"]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale} landing header must not overflow at ${width}px`)
        .toBeLessThanOrEqual(width + 1);

      const workspaceRect = controls[0].rect!;
      const languageRect = controls[1].rect!;
      const themeRect = controls[2].rect!;
      const sameHeaderRow = Math.abs(workspaceRect.y + workspaceRect.height / 2 - (languageRect.y + languageRect.height / 2)) <= 1;
      expect(Math.abs(languageRect.y + languageRect.height / 2 - (themeRect.y + themeRect.height / 2)), `${locale} utility controls stay aligned at ${width}px`)
        .toBeLessThanOrEqual(1);
      if (sameHeaderRow) {
        const controlCenters = controls.map(({ rect }) => rect!.y + rect!.height / 2);
        expect(Math.max(...controlCenters) - Math.min(...controlCenters), `${locale} public header control row alignment at ${width}px`)
          .toBeLessThanOrEqual(1);
      } else {
        expect(width, `${locale} only wraps the control groups at compact widths`).toBeLessThanOrEqual(620);
        expect(languageRect.y - (workspaceRect.y + workspaceRect.height), `${locale} wrapped control-group clearance`)
          .toBe(12);
      }

      const spacing = await header.evaluate((element) => {
        const auth = element.querySelector<HTMLElement>(".public-header-auth")!;
        const groups = element.querySelector<HTMLElement>(".public-header-controls")!;
        const action = auth.querySelector<HTMLElement>("[data-slot='button']")!;
        const language = groups.querySelector<HTMLElement>(".locale-menu-trigger")!;
        const nav = element.querySelector<HTMLElement>(".public-nav")!;
        const signIn = auth.querySelector<HTMLElement>("a:first-child")!;
        const theme = groups.querySelector<HTMLElement>("button[aria-label*='theme'], button[aria-label*='giao diện']")!;
        const gap = (first: HTMLElement, second: HTMLElement) => second.getBoundingClientRect().left - first.getBoundingClientRect().right;
        return {
          headerGap: getComputedStyle(element).columnGap,
          authGap: getComputedStyle(auth).columnGap,
          controlsGap: getComputedStyle(groups).columnGap,
          actionToLanguage: gap(action, language),
          signInToAction: gap(signIn, action),
          languageToTheme: gap(language, theme),
          navGap: getComputedStyle(nav).columnGap,
          navToAuth: gap(nav, auth),
        };
      });
      const expectedHeaderGap = width <= 820 ? 12 : 30;
      expect(parseFloat(spacing.headerGap), `${locale} header group gap at ${width}px`).toBe(expectedHeaderGap);
      if (sameHeaderRow) {
        expect(spacing.actionToLanguage, `${locale} CTA/language group clearance at ${width}px`).toBe(expectedHeaderGap);
      }
      expect(parseFloat(spacing.authGap), `${locale} sign-in/CTA gap`).toBe(10);
      expect(parseFloat(spacing.controlsGap), `${locale} language/theme gap`).toBe(6);
      expect(parseFloat(spacing.navGap), `${locale} navigation item gap`).toBe(width <= 820 ? 12 : 23);
      if (width > 620) {
        expect(spacing.signInToAction, `${locale} sign-in remains grouped with CTA`).toBe(10);
      }
      expect(spacing.languageToTheme, `${locale} utility controls remain grouped`).toBe(6);
      if (width > 820) {
        expect(spacing.navToAuth, `${locale} navigation retains at least its intended separation`).toBeGreaterThanOrEqual(23);
      }
    }
  }
});

test("workspace topbar controls keep their native large size and mobile peer clearance through breakpoint transitions", async ({ page }, testInfo) => {
  for (const locale of ["en", "vi"] as const) {
    for (const width of [1440, 1024, 821, 820, 768, 621, 620, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(locale === "en" ? "dashboard/" : "vi/dashboard/");
      const controls = page.locator(".topbar-actions > [data-slot='button']:visible");
      await expect(controls.first()).toBeVisible();
      const metrics = await expectControlsAtHeight(controls, 36, `${locale} workspace topbar at ${width}px`);
      expect(metrics.every(({ size }) => size === "lg" || size === "icon-lg"), `${locale} topbar must preserve native size variants at ${width}px`)
        .toBe(true);
      if (width <= 820) {
        const mobileActions = page.locator(".topbar-actions > button:visible");
        await expect(mobileActions).toHaveCount(4);
        const gaps = await mobileActions.evaluateAll((nodes) => nodes.slice(1).map((node, index) => {
          const previous = nodes[index]!.getBoundingClientRect();
          const current = node.getBoundingClientRect();
          return current.left - previous.right;
        }));
        for (const gap of gaps) {
          expect(gap, `${locale} mobile topbar peer controls preserve focus-ring clearance at ${width}px`).toBeGreaterThanOrEqual(8);
        }
        if (width === 390) {
          await mobileActions.nth(0).focus();
          await page.keyboard.press("Tab");
          await expect(mobileActions.nth(1)).toBeFocused();
          expect(await mobileActions.nth(1).evaluate((element) => element.matches(":focus-visible")), `${locale} keyboard-focused action exposes focus-visible`).toBe(true);
          expect(await mobileActions.nth(1).evaluate((element) => getComputedStyle(element).boxShadow), `${locale} focus ring paints on the create action`).not.toBe("none");
          await mobileActions.nth(2).hover();
          const hoveredGap = await mobileActions.evaluateAll((nodes) => nodes.slice(1).map((node, index) => node.getBoundingClientRect().left - nodes[index]!.getBoundingClientRect().right));
          expect(hoveredGap.every((gap) => gap >= 8), `${locale} hover state keeps control clearance`).toBe(true);
          await page.screenshot({ path: testInfo.outputPath(`mobile-topbar-actions-${locale}.png`) });
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale} workspace must not overflow at ${width}px`)
        .toBeLessThanOrEqual(width + 1);
    }
  }
});

test("page actions, form controls, and authentication controls preserve their intended native scales", async ({ page }) => {
  for (const locale of ["en", "vi"] as const) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const localized = (path: string) => locale === "en" ? path : `vi/${path}`;

      await page.goto(localized("projects/"));
      const projectActions = page.locator(".page-heading-action [data-slot='button']");
      const projectActionMetrics = await expectControlsAtHeight(projectActions, 28, `${locale} project page actions at ${width}px`);
      expect(projectActionMetrics.map(({ size }) => size)).toEqual(["sm", "sm"]);
      await projectActions.last().click();
      const projectDialog = page.locator('[data-slot="dialog-content"]');
      await expect(projectDialog).toBeVisible();
      await projectDialog.evaluate(async (element) => {
        await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
      });
      await expectControlsAtHeight(projectDialog.locator("#project-name, #project-description"), 32, `${locale} project form fields at ${width}px`);
      const projectFooter = projectDialog.locator('[data-slot="dialog-footer"] button[data-slot="button"]');
      const projectFooterMetrics = await expectControlsAtHeight(projectFooter, 32, `${locale} project dialog actions at ${width}px`);
      expect(projectFooterMetrics.map(({ size }) => size)).toEqual(["default", "default"]);

      await page.goto(localized("settings/"));
      const settingsActions = page.locator(".page-heading-action [data-slot='button']");
      const settingsActionMetrics = await expectControlsAtHeight(settingsActions, 28, `${locale} settings page actions at ${width}px`);
      expect(settingsActionMetrics.map(({ size }) => size)).toEqual(["sm", "sm"]);
      await expectControlsAtHeight(page.locator("#profile-name, #profile-email, #profile-role, #profile-timezone"), 32, `${locale} profile form fields at ${width}px`);

      await page.goto(localized("sign-in/"));
      const authControls = page.locator("#auth-email, #auth-password, .auth-form button[type='submit']");
      const authMetrics = await expectControlsAtHeight(authControls, 32, `${locale} sign-in controls at ${width}px`);
      expect(authMetrics.map(({ size }) => size)).toEqual([null, null, "default"]);
      const passwordVisibility = page.locator(".auth-form button[aria-label]");
      const passwordVisibilityMetrics = await expectControlsAtHeight(passwordVisibility, 32, `${locale} password visibility control at ${width}px`);
      expect(passwordVisibilityMetrics[0].size).toBe("icon");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale} public forms must not overflow at ${width}px`)
        .toBeLessThanOrEqual(width + 1);
    }
  }
});
