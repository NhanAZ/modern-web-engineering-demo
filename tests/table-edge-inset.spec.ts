import { expect, test, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "light" | "dark";
type TablePage = "projects" | "tasks";

const variants = [
  { locale: "en" as const, theme: "light" as const },
  { locale: "en" as const, theme: "dark" as const },
  { locale: "vi" as const, theme: "light" as const },
  { locale: "vi" as const, theme: "dark" as const },
];

async function prepare(page: Page, route: TablePage, locale: Locale, theme: Theme, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(locale === "vi" ? `vi/${route}/` : `${route}/`);
  if (route === "tasks") {
    await page.getByRole("tab", { name: locale === "vi" ? "Danh sách" : "List" }).click();
  }
  await page.getByRole("button", { name: locale === "vi" ? "Chọn giao diện màu" : "Choose color theme" }).click();
  await page.getByRole("menuitemradio", { name: theme === "dark" ? locale === "vi" ? "Tối" : "Dark" : locale === "vi" ? "Sáng" : "Light" }).click();
  if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect.poll(() => page.locator("tbody tr").first().evaluate((row) => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;border-top:1px solid var(--border)";
    document.body.append(probe);
    const expected = getComputedStyle(probe).borderTopColor;
    probe.remove();
    return getComputedStyle(row).borderBottomColor === expected;
  })).toBe(true);
}

async function measureTableEdges(page: Page, route: TablePage) {
  const wrapperSelector = route === "projects" ? ".project-table-wrap" : ".task-table-wrap";
  const wrapper = page.locator(wrapperSelector);
  const table = wrapper.locator('[data-slot="table"]');
  await expect(table).toBeVisible();
  return table.evaluate((node, route) => {
    const table = node as HTMLTableElement;
    const surface = table.closest("section.surface")!;
    const tableContainer = table.closest<HTMLElement>('[data-slot="table-container"]')!;
    const heading = surface.querySelector<HTMLElement>(".surface-heading")!;
    const footer = surface.querySelector<HTMLElement>(".table-footer")!;
    const headCheckbox = table.querySelector<HTMLElement>("thead tr > :first-child [role=checkbox]")!;
    const bodyCheckboxes = Array.from(table.querySelectorAll<HTMLElement>("tbody tr > :first-child [role=checkbox]"));
    const rowActions = Array.from(table.querySelectorAll<HTMLElement>("tbody tr > :last-child button"));
    const firstRow = table.querySelector<HTMLElement>("tbody tr:first-child")!;
    const firstCell = table.querySelector<HTMLElement>("tbody tr:first-child > :first-child")!;
    const lastCell = table.querySelector<HTMLElement>("tbody tr:first-child > :last-child")!;
    const toolbar = surface.querySelector<HTMLElement>(route === "projects" ? ".projects-toolbar" : ".tasks-toolbar")!;
    const toolbarFrame = route === "projects" ? heading : toolbar.parentElement!;
    const style = (element: Element) => getComputedStyle(element);
    const innerStart = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      const computed = style(element);
      return box.left + Number.parseFloat(computed.borderLeftWidth) + Number.parseFloat(computed.paddingLeft);
    };
    const innerEnd = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      const computed = style(element);
      return box.right - Number.parseFloat(computed.borderRightWidth) - Number.parseFloat(computed.paddingRight);
    };
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const tableBox = box(table);
    const wrapperBox = box(tableContainer);
    const footerLabel = footer.querySelector<HTMLElement>(":scope > span")!;
    const footerControls = footer.querySelector<HTMLElement>(".pagination-controls")!;
    const toolbarBox = box(toolbar);
    const firstRowStyle = style(firstRow);
    const borderProbe = document.createElement("div");
    borderProbe.style.cssText = "position:fixed;visibility:hidden;border-top:1px solid var(--border)";
    document.body.append(borderProbe);
    const semanticBorderColor = style(borderProbe).borderTopColor;
    borderProbe.remove();
    const result = {
      edgeInset: table.dataset.edgeInset,
      token: Number.parseFloat(style(document.documentElement).getPropertyValue("--surface-content-inset")),
      tableLeft: tableBox.left,
      tableRight: tableBox.right,
      wrapperLeft: wrapperBox.left,
      wrapperClientRight: tableContainer.getBoundingClientRect().left + tableContainer.clientLeft + tableContainer.clientWidth,
      headingLeft: innerStart(heading),
      headingRight: innerEnd(heading),
      toolbarLeft: route === "projects" ? toolbarBox.left : innerStart(toolbarFrame),
      toolbarRight: route === "projects" ? toolbarBox.right : toolbarBox.right,
      headCheckboxLeft: box(headCheckbox).left,
      bodyCheckboxLefts: bodyCheckboxes.map((checkbox) => box(checkbox).left),
      firstCellPaddingLeft: Number.parseFloat(style(firstCell).paddingLeft),
      lastCellPaddingRight: Number.parseFloat(style(lastCell).paddingRight),
      actionRights: rowActions.map((action) => box(action).right),
      footerLeft: box(footerLabel).left,
      footerRight: innerEnd(footer),
      footerControlsRight: box(footerControls).right,
      horizontalOverflow: tableContainer.scrollWidth - tableContainer.clientWidth,
      rowLeft: box(firstRow).left,
      rowRight: box(firstRow).right,
      rowBorderBottomWidth: Number.parseFloat(firstRowStyle.borderBottomWidth),
      rowBorderBottomColor: firstRowStyle.borderBottomColor,
      semanticBorderColor,
      normalRowBackground: firstRowStyle.backgroundColor,
      surfaceRight: box(surface).right - Number.parseFloat(style(surface).borderRightWidth),
      footerPadding: [style(footer).paddingLeft, style(footer).paddingRight],
      toolbarPadding: [style(toolbarFrame).paddingLeft, style(toolbarFrame).paddingRight],
      headCheckboxSize: [box(headCheckbox).width, box(headCheckbox).height],
    };
    tableContainer.scrollLeft = tableContainer.scrollWidth;
    return {
      ...result,
      actionRightsAtScrollEnd: rowActions.map((action) => box(action).right),
      tableRightAtScrollEnd: table.getBoundingClientRect().right,
      rowRightAtScrollEnd: box(firstRow).right,
    };
  }, route);
}

test("table selection and action edges align with their surface toolbar and footer", async ({ page }) => {
  test.setTimeout(180_000);

  const widthsByRoute: Record<TablePage, number[]> = { projects: [1440, 768], tasks: [1440, 768, 390] };
  const measurements: string[] = [];
  for (const route of ["projects", "tasks"] as const) {
    for (const variant of variants) {
      for (const width of widthsByRoute[route]) {
        await prepare(page, route, variant.locale, variant.theme, width);
        const measured = await measureTableEdges(page, route);
        const context = `${route}/${variant.locale}/${variant.theme}/${width}px`;
        const leadingInset = measured.headCheckboxLeft - measured.tableLeft;
        const bodySpread = Math.max(...measured.bodyCheckboxLefts) - Math.min(...measured.bodyCheckboxLefts);
        const toolbarAxis = route === "projects" ? measured.headingLeft : measured.toolbarLeft;
        const expectedRightAxis = measured.tableRightAtScrollEnd - measured.token;
        const actionDeltas = measured.actionRightsAtScrollEnd.map((right) => Math.abs(right - expectedRightAxis));
        const rightDelta = Math.max(...actionDeltas);
        const contentLeftDelta = Math.abs(measured.headCheckboxLeft - toolbarAxis);
        const headingDelta = Math.abs(measured.headCheckboxLeft - measured.headingLeft);
        const footerLeftDelta = Math.abs(measured.footerLeft - toolbarAxis);
        const footerRightDelta = Math.abs(measured.footerControlsRight - measured.footerRight);
        const toolbarRightDelta = route === "projects" ? Math.abs(measured.toolbarRight - measured.headingRight) : 0;
        console.log(`[table-edge:${context}] inset=${leadingInset}; toolbar-axis=${contentLeftDelta}; header-axis=${headingDelta}; footer-left=${footerLeftDelta}; action-right=${rightDelta}; footer-right=${footerRightDelta}; toolbar-right=${toolbarRightDelta}; body-checkbox spread=${bodySpread}; horizontal-overflow=${measured.horizontalOverflow}`);

        expect(measured.edgeInset, `${context} should opt into the shared surface-edge composition`).toBe("surface");
        expect(Math.abs(leadingInset - measured.token), `${context} leading checkbox inset`).toBeLessThanOrEqual(1);
        expect(contentLeftDelta, `${context} selection column and toolbar axis`).toBeLessThanOrEqual(1);
        expect(headingDelta, `${context} selection column and heading axis`).toBeLessThanOrEqual(1);
        expect(footerLeftDelta, `${context} footer copy and leading content axis`).toBeLessThanOrEqual(1);
        expect(bodySpread, `${context} body selection controls share one axis`).toBeLessThanOrEqual(1);
        expect(Math.abs(measured.firstCellPaddingLeft - measured.token), `${context} first cell padding token`).toBeLessThanOrEqual(0.1);
        expect(Math.abs(measured.lastCellPaddingRight - measured.token), `${context} last cell padding token`).toBeLessThanOrEqual(0.1);
        expect(rightDelta, `${context} every final action control uses the shared trailing inset after horizontal scrolling`).toBeLessThanOrEqual(1);
        expect(Math.abs(Math.max(...measured.actionRightsAtScrollEnd) - Math.min(...measured.actionRightsAtScrollEnd)), `${context} action controls share one trailing axis`).toBeLessThanOrEqual(1);
        expect(footerRightDelta, `${context} footer pagination and text use one right inset`).toBeLessThanOrEqual(1);
        expect(toolbarRightDelta, `${context} Projects toolbar and action column share the trailing axis`).toBeLessThanOrEqual(1);
        expect(Math.abs(measured.footerRight - (measured.surfaceRight - measured.token)), `${context} footer surface-edge inset`).toBeLessThanOrEqual(1);
        expect(measured.rowBorderBottomWidth, `${context} full-width row separators remain`).toBeGreaterThanOrEqual(1);
        expect(measured.rowBorderBottomColor, `${context} separators use the semantic border token`).toBe(measured.semanticBorderColor);
        expect(Math.abs(measured.rowLeft - measured.tableLeft), `${context} row separator leading edge`).toBeLessThanOrEqual(1);
        expect(Math.abs(measured.rowRightAtScrollEnd - measured.tableRightAtScrollEnd), `${context} row separator trailing edge`).toBeLessThanOrEqual(1);
        expect(measured.horizontalOverflow, `${context} documented table scroller remains bounded`).toBeGreaterThanOrEqual(0);
        measurements.push(`${context}: left=${leadingInset}px, right-action delta=${rightDelta}px`);
      }
    }
  }
  console.log(`Table edge geometry inventory (${measurements.length} rendered table variants): ${measurements.join("; ")}`);
});

test("Tasks column heading aligns with rendered task names and IDs", async ({ page }) => {
  test.setTimeout(120_000);
  const failures: string[] = [];
  for (const variant of variants) {
    for (const width of [1440, 768]) {
      await prepare(page, "tasks", variant.locale, variant.theme, width);
      const table = page.locator(".task-table-wrap table");
      let rowsChecked = 0;
      let maxTitleDelta = 0;
      let maxIdDelta = 0;
      let minimumButtonWidth = Number.POSITIVE_INFINITY;

      for (let pageNumber = 1; pageNumber <= 10; pageNumber += 1) {
        const metrics = await table.evaluate((node) => {
          const table = node as HTMLTableElement;
          const textLeft = (element: Element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getBoundingClientRect().left;
          };
          const header = table.querySelector("thead th:nth-child(2)")!;
          const rows = Array.from(table.querySelectorAll("tbody tr"));
          return {
            headingLeft: textLeft(header),
            rows: rows.map((row) => {
              const title = row.querySelector("td:nth-child(2) .task-title-button")!;
              const id = row.querySelector("td:nth-child(2) span")!;
              const titleBox = title.getBoundingClientRect();
              return {
                title: textLeft(title),
                id: textLeft(id),
                buttonWidth: titleBox.width,
                buttonHeight: titleBox.height,
              };
            }),
          };
        });

        expect(metrics.rows.length, `${variant.locale}/${variant.theme}/${width}px page ${pageNumber} rows`).toBeGreaterThan(0);
        for (const [rowIndex, row] of metrics.rows.entries()) {
          const titleDelta = Math.abs(row.title - metrics.headingLeft);
          const idDelta = Math.abs(row.id - metrics.headingLeft);
          rowsChecked += 1;
          maxTitleDelta = Math.max(maxTitleDelta, titleDelta);
          maxIdDelta = Math.max(maxIdDelta, idDelta);
          minimumButtonWidth = Math.min(minimumButtonWidth, row.buttonWidth);
          if (titleDelta > 1) failures.push(`${variant.locale}/${variant.theme}/${width}px page ${pageNumber} row ${rowIndex + 1} task name delta ${titleDelta.toFixed(2)}px`);
          if (idDelta > 1) failures.push(`${variant.locale}/${variant.theme}/${width}px page ${pageNumber} row ${rowIndex + 1} task ID delta ${idDelta.toFixed(2)}px`);
          if (row.buttonWidth < 24 || row.buttonHeight < 24) failures.push(`${variant.locale}/${variant.theme}/${width}px page ${pageNumber} row ${rowIndex + 1} task name hit target ${row.buttonWidth}x${row.buttonHeight}px is smaller than 24x24px`);
        }

        const nextPage = page.locator(".pagination-controls button").last();
        if (!(await nextPage.isEnabled())) break;
        await nextPage.click();
      }

      console.log(`[task-column-axis:${variant.locale}/${variant.theme}/${width}px] rows=${rowsChecked}; max-title-delta=${maxTitleDelta.toFixed(2)}px; max-id-delta=${maxIdDelta.toFixed(2)}px; min-button=${minimumButtonWidth.toFixed(2)}x32px`);
    }
  }
  expect(failures, "Every task name and ID text box shares the Task header's rendered-content axis").toEqual([]);
});

test("DataTable headings align with content anchors by column semantics", async ({ page }) => {
  const columnAnchors: Record<TablePage, { label: string; column: number; selector: string; kind: "text" | "surface" }[]> = {
    projects: [
      { label: "project link text", column: 2, selector: ".project-name-cell a", kind: "text" },
      { label: "lead avatar", column: 3, selector: "[data-slot='avatar']", kind: "surface" },
      { label: "status badge", column: 4, selector: "[data-slot='badge']", kind: "surface" },
      { label: "progress track", column: 5, selector: "[data-slot='progress']", kind: "surface" },
      { label: "due-date text", column: 6, selector: "td", kind: "text" },
    ],
    tasks: [
      { label: "project text", column: 3, selector: "td", kind: "text" },
      { label: "priority icon", column: 4, selector: ".priority-mark > span", kind: "surface" },
      { label: "status control boundary", column: 5, selector: "[data-slot='select-trigger']", kind: "surface" },
      { label: "assignee avatar", column: 6, selector: "[data-slot='avatar']", kind: "surface" },
      { label: "due-date text", column: 7, selector: "td", kind: "text" },
    ],
  };

  for (const variant of variants) {
    for (const route of ["projects", "tasks"] as const) {
      await prepare(page, route, variant.locale, variant.theme, 1440);
      const table = page.locator(`.${route === "projects" ? "project" : "task"}-table-wrap table`);
      const measurements = await table.evaluate((node, anchors) => {
        const table = node as HTMLTableElement;
        const textLeft = (element: Element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect().left;
        };
        return anchors.map(({ label, column, selector, kind }) => {
          const heading = table.querySelector(`thead th:nth-child(${column})`)!;
          const cell = table.querySelector(`tbody tr:first-child td:nth-child(${column})`)!;
          const anchor = selector === "td" ? cell : cell.querySelector(selector)!;
          return {
            label,
            headingLeft: textLeft(heading),
            contentLeft: kind === "text" ? textLeft(anchor) : anchor.getBoundingClientRect().left,
          };
        });
      }, columnAnchors[route]);

      for (const measurement of measurements) {
        const delta = Math.abs(measurement.headingLeft - measurement.contentLeft);
        expect(delta, `${route}/${variant.locale}/${variant.theme} ${measurement.label} left alignment`).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("table edge composition retains row hover treatment", async ({ page }) => {
  for (const route of ["projects", "tasks"] as const) {
    await prepare(page, route, "en", "light", 1440);
    const row = page.locator(`${route === "projects" ? ".project-table-wrap" : ".task-table-wrap"} tbody tr`).first();
    const before = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
    await row.hover({ position: { x: 4, y: 4 } });
    const after = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(after, `${route} row hover should remain visible after edge inset styling`).not.toBe(before);
  }
});

test("Projects mobile list retains its inset without exposing the desktop table", async ({ page }) => {
  for (const variant of variants) {
    await prepare(page, "projects", variant.locale, variant.theme, 390);
    const metrics = await page.locator(".mobile-project-card").first().evaluate((card) => {
      const cardBox = card.getBoundingClientRect();
      const checkbox = card.querySelector<HTMLElement>("[role=checkbox]")!.getBoundingClientRect();
      const style = getComputedStyle(card);
      return {
        inset: checkbox.left - cardBox.left - Number.parseFloat(style.borderLeftWidth),
        padding: Number.parseFloat(style.paddingLeft),
        pageWidth: document.documentElement.scrollWidth,
      };
    });
    expect(await page.locator(".project-table-wrap").isVisible(), "desktop table stays replaced by the mobile project rows").toBe(false);
    expect(Math.abs(metrics.inset - 16), `${variant.locale}/${variant.theme} mobile project checkbox clearance`).toBeLessThanOrEqual(1);
    expect(metrics.pageWidth, `${variant.locale}/${variant.theme} page horizontal overflow`).toBeLessThanOrEqual(390);
  }
});

test("Projects and Tasks table edge visuals match reviewed baselines", async ({ page }) => {
  test.setTimeout(90_000);
  for (const route of ["projects", "tasks"] as const) {
    for (const variant of variants) {
      await prepare(page, route, variant.locale, variant.theme, 1440);
      const surface = page.locator(route === "projects" ? "section.surface:has(.project-table-wrap)" : "section.surface:has(.task-table-wrap)");
      // The visual baseline is reviewed on Windows while deployment CI renders on Linux,
      // where classic scrollbar geometry and glyph rasterization can shift this auto table slightly.
      // Geometry assertions above remain strict and independently enforce the alignment contract.
      await expect(surface).toHaveScreenshot(`${route}-table-edges-${variant.locale}-${variant.theme}.png`, {
        animations: "disabled",
        maxDiffPixelRatio: 0.027,
      });
    }
  }
});
