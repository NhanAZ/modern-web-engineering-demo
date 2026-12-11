import { expect, test, type Page } from "@playwright/test";
import { initialProjects, initialTasks } from "../src/lib/data";

type Locale = "en" | "vi" | "en-gb";

const longProjectNames = [
  "Design system refresh — Internationalization, accessibility, and component infrastructure",
  "DesignSystemRefreshInternationalizationAccessibilityComponentInfrastructure",
];

async function openEditTask(page: Page, locale: Locale, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(locale === "en" ? "tasks/" : `${locale}/tasks/`);
  const row = page.getByRole("row").filter({ hasText: "DAY-276" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /actions for|thao tác với/i }).click();
  await page.getByRole("menuitem", {
    name: locale === "vi" ? "Chỉnh sửa công việc" : "Edit task",
  }).click();
  const dialog = page.locator('[data-slot="dialog-content"].task-editor-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-slot="select-trigger"]').first()).toBeVisible();
  return dialog;
}

async function measureProjectAndAssignee(dialog: ReturnType<Page["locator"]>) {
  return dialog.locator(".form-grid").evaluate((grid) => {
    const fields = [...grid.querySelectorAll<HTMLElement>(":scope > .field")];
    const project = fields[0];
    const assignee = fields[1];
    const projectTrigger = project.querySelector<HTMLElement>("[data-slot='select-trigger']")!;
    const value = projectTrigger.querySelector<HTMLElement>("[data-slot='select-value']")!;
    const assigneeTrigger = assignee.querySelector<HTMLElement>("[role='combobox']")!;
    const rect = (element: Element) => {
      const { x, y, width, height, left, right, top, bottom } = element.getBoundingClientRect();
      return { x, y, width, height, left, right, top, bottom };
    };
    const dialog = grid.closest<HTMLElement>(".task-editor-dialog")!;
    const triggerStyle = getComputedStyle(projectTrigger);
    const valueStyle = getComputedStyle(value);
    const chevron = projectTrigger.querySelector<SVGElement>(":scope > svg")!;
    return {
      dialog: rect(dialog),
      grid: rect(grid),
      gridColumns: getComputedStyle(grid).gridTemplateColumns,
      projectField: rect(project),
      assigneeField: rect(assignee),
      projectTrigger: rect(projectTrigger),
      assigneeTrigger: rect(assigneeTrigger),
      value: rect(value),
      chevron: rect(chevron),
      triggerPaddingInlineStart: Number.parseFloat(triggerStyle.paddingInlineStart),
      triggerPaddingInlineEnd: Number.parseFloat(triggerStyle.paddingInlineEnd),
      triggerGap: Number.parseFloat(triggerStyle.columnGap),
      valueOverflow: valueStyle.overflow,
      valueTextOverflow: valueStyle.textOverflow,
      valueMinWidth: valueStyle.minWidth,
      valueClassName: value.className,
      valueHtml: value.innerHTML,
      valueDisplay: valueStyle.display,
      valueScrollWidth: value.scrollWidth,
      valueClientWidth: value.clientWidth,
      displayText: value.textContent?.trim(),
    };
  });
}

function expectContainedGeometry(geometry: Awaited<ReturnType<typeof measureProjectAndAssignee>>, context: string) {
  const details = JSON.stringify(geometry);
  expect(geometry.projectField.left, `${context}: project field must stay inside its grid; ${details}`).toBeGreaterThanOrEqual(geometry.grid.left - 1);
  expect(geometry.projectField.right, `${context}: project field must stay inside its grid; ${details}`).toBeLessThanOrEqual(geometry.grid.right + 1);
  expect(geometry.assigneeField.left, `${context}: assignee field must stay inside its grid; ${details}`).toBeGreaterThanOrEqual(geometry.grid.left - 1);
  expect(geometry.assigneeField.right, `${context}: assignee field must stay inside its grid; ${details}`).toBeLessThanOrEqual(geometry.grid.right + 1);
  if (Math.abs(geometry.projectField.top - geometry.assigneeField.top) <= 1) {
    expect(geometry.assigneeField.left - geometry.projectField.right, `${context}: peer fields must retain the grid gap; ${details}`).toBeGreaterThanOrEqual(15);
  } else {
    expect(geometry.assigneeField.top - geometry.projectField.bottom, `${context}: stacked fields must retain vertical clearance; ${details}`).toBeGreaterThanOrEqual(15);
  }
  expect(geometry.projectTrigger.left, `${context}: project control must start inside its field; ${details}`).toBeGreaterThanOrEqual(geometry.projectField.left - 1);
  expect(geometry.projectTrigger.right, `${context}: project control must end inside its field; ${details}`).toBeLessThanOrEqual(geometry.projectField.right + 1);
  expect(geometry.assigneeTrigger.left, `${context}: assignee control must start inside its field; ${details}`).toBeGreaterThanOrEqual(geometry.assigneeField.left - 1);
  expect(geometry.assigneeTrigger.right, `${context}: assignee control must end inside its field; ${details}`).toBeLessThanOrEqual(geometry.assigneeField.right + 1);

  const availableValueRight = geometry.projectTrigger.right
    - geometry.triggerPaddingInlineEnd
    - geometry.chevron.width
    - geometry.triggerGap;
  expect(geometry.value.left, `${context}: selected text must respect leading control padding; ${details}`).toBeGreaterThanOrEqual(geometry.projectTrigger.left + geometry.triggerPaddingInlineStart - 1);
  expect(geometry.value.right, `${context}: selected text must leave room for the chevron and trailing padding; ${details}`).toBeLessThanOrEqual(availableValueRight + 1);
  expect(geometry.valueMinWidth, `${context}: selected value must be allowed to shrink inside its trigger; ${details}`).toBe("0px");
  expect(geometry.valueTextOverflow, `${context}: long selected values must be indicated as truncated; ${details}`).toBe("ellipsis");
}

test("Edit Task project Select remains contained beside Assignee at the target viewport", async ({ page }, testInfo) => {
  const dialog = await openEditTask(page, "en", 768);
  const geometry = await measureProjectAndAssignee(dialog);
  await page.screenshot({ path: testInfo.outputPath("edit-task-project-assignee-after.png") });
  await dialog.screenshot({ path: testInfo.outputPath("edit-task-dialog-after.png") });
  expect(geometry.displayText).toBe("Design system refresh");
  expectContainedGeometry(geometry, "English Edit Task at 768px");
});

for (const scenario of [
  { locale: "vi" as const, width: 640, theme: "dark", name: longProjectNames[0], label: "Vietnamese spaced project name at 640px" },
  { locale: "en-gb" as const, width: 1024, theme: "light", name: longProjectNames[1], label: "British English unbroken project name at 1024px" },
  { locale: "vi" as const, width: 620, theme: "light", name: longProjectNames[1], label: "Vietnamese unbroken project name at the single-column breakpoint" },
  { locale: "en" as const, width: 390, theme: "dark", name: longProjectNames[1], label: "English unbroken project name at 390px" },
]) {
  test(`Edit Task form contains dynamic project values: ${scenario.label}`, async ({ page }, testInfo) => {
    const projects = [
      ...initialProjects,
      { ...initialProjects[4], id: `PRJ-${scenario.width}`, name: scenario.name },
    ];
    const tasks = initialTasks.map((task) => task.id === "DAY-276" ? { ...task, project: scenario.name } : task);
    await page.addInitScript(({ storedProjects, storedTasks, theme }) => {
      localStorage.setItem("daymark-projects", JSON.stringify(storedProjects));
      localStorage.setItem("daymark-tasks", JSON.stringify(storedTasks));
      localStorage.setItem("daymark-theme", theme);
    }, { storedProjects: projects, storedTasks: tasks, theme: scenario.theme });

    const dialog = await openEditTask(page, scenario.locale, scenario.width);
    await expect.poll(() => page.locator("html").getAttribute("data-theme")).toBe(scenario.theme);
    const geometry = await measureProjectAndAssignee(dialog);
    await page.screenshot({ path: testInfo.outputPath(`edit-task-${scenario.width}-content-stress.png`) });
    await dialog.screenshot({ path: testInfo.outputPath(`edit-task-dialog-${scenario.width}-content-stress.png`) });
    expect(geometry.displayText).toBe(scenario.name);
    expectContainedGeometry(geometry, scenario.label);
    await dialog.locator("#task-project").click();
    await expect(page.getByRole("option", { name: scenario.name })).toBeVisible();
    const menu = page.locator('[data-slot="select-content"]');
    const optionGeometry = await page.getByRole("option", { name: scenario.name }).evaluate((option) => {
      const label = option.querySelector<HTMLElement>(".select-item-label")!;
      const rect = (element: Element) => {
        const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
      };
      const range = document.createRange();
      range.selectNodeContents(label);
      return {
        option: rect(option),
        label: rect(label),
        labelScrollWidth: label.scrollWidth,
        labelClientWidth: label.clientWidth,
        labelOverflow: getComputedStyle(label).overflow,
        labelWhiteSpace: getComputedStyle(label).whiteSpace,
        labelWrap: getComputedStyle(label).overflowWrap,
        textRects: [...range.getClientRects()].map((item) => ({ left: item.left, right: item.right, top: item.top, bottom: item.bottom })),
        popup: rect(option.closest<HTMLElement>('[data-slot="select-content"]')!),
        popupScrollWidth: (option.closest<HTMLElement>('[data-slot="select-content"]')!).scrollWidth,
        popupClientWidth: (option.closest<HTMLElement>('[data-slot="select-content"]')!).clientWidth,
      };
    });
    await menu.screenshot({ path: testInfo.outputPath(`edit-task-project-options-${scenario.width}.png`) });
    expect(optionGeometry.popup.left).toBeGreaterThanOrEqual(8);
    expect(optionGeometry.popup.right).toBeLessThanOrEqual(scenario.width - 8);
    expect(optionGeometry.labelScrollWidth).toBeLessThanOrEqual(optionGeometry.labelClientWidth + 1);
    expect(optionGeometry.option.right - optionGeometry.label.right).toBeGreaterThanOrEqual(24);
    expect(optionGeometry.textRects.every((rect) => rect.left >= optionGeometry.label.left - 1 && rect.right <= optionGeometry.label.right + 1)).toBe(true);
    if (scenario.width === 390) expect(optionGeometry.textRects.length).toBeGreaterThan(1);
    await page.keyboard.press("Escape");
  });
}

test("layout assertions detect the original intrinsic-size overflow when restored", async ({ page }, testInfo) => {
  const projectName = longProjectNames[1];
  const projects = [
    ...initialProjects,
    { ...initialProjects[4], id: "PRJ-MUTATION", name: projectName },
  ];
  const tasks = initialTasks.map((task) => task.id === "DAY-276" ? { ...task, project: projectName } : task);
  await page.addInitScript(({ storedProjects, storedTasks }) => {
    localStorage.setItem("daymark-projects", JSON.stringify(storedProjects));
    localStorage.setItem("daymark-tasks", JSON.stringify(storedTasks));
  }, { storedProjects: projects, storedTasks: tasks });

  const dialog = await openEditTask(page, "en", 768);
  await page.addStyleTag({ content: `
    [data-slot="select-trigger"] { min-width: auto !important; }
    [data-slot="select-value"] {
      min-width: auto !important;
      flex: 0 1 auto !important;
      text-overflow: clip !important;
    }
  ` });
  const geometry = await measureProjectAndAssignee(dialog);
  await dialog.screenshot({ path: testInfo.outputPath("edit-task-intrinsic-sizing-before.png") });
  expect(geometry.projectTrigger.right).toBeGreaterThan(geometry.projectField.right + 1);
  expect(geometry.projectTrigger.right).toBeGreaterThan(geometry.dialog.right - 1);
});
