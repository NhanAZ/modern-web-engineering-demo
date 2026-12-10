import { expect, test, type Locator, type Page } from "@playwright/test";

type Locale = "en" | "vi";
type Theme = "Light" | "Dark";

const copy = {
  en: { theme: "Choose color theme", language: "Language: English", notification: "Notifications", account: "Account", light: "Light", dark: "Dark" },
  vi: { theme: "Chọn giao diện màu", language: "Ngôn ngữ: Tiếng Việt", notification: "Thông báo", account: "Tài khoản", light: "Sáng", dark: "Tối" },
} as const;

const variants = [
  ...(["en", "vi"] as const).flatMap((locale) =>
    (["Light", "Dark"] as const).flatMap((theme) =>
      [1440, 821].map((width) => ({ locale, theme, width, height: 900 })),
    ),
  ),
  { locale: "en" as const, theme: "Light" as const, width: 390, height: 844 },
  { locale: "vi" as const, theme: "Dark" as const, width: 390, height: 844 },
];

async function selectTheme(page: Page, locale: Locale, theme: Theme) {
  const labels = copy[locale];
  await page.getByRole("button", { name: labels.theme }).click();
  await page.getByRole("menuitemradio", { name: theme === "Light" ? labels.light : labels.dark }).click();
  if (theme === "Dark") await expect(page.locator("html")).toHaveClass(/dark/);
  else await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
}

async function waitForPopupPosition(popup: Locator) {
  await popup.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
  });
}

test("Header popup and toolbar controls keep shared clearance and separator treatment", async ({ page }) => {
  test.setTimeout(120_000);
  const triggerHeights: { context: string; label: string; height: number; size: string | null }[] = [];
  const labeledPeerVariants: { context: string; control: string; height: number; size: string | null }[] = [];
  const popupGaps: { context: string; kind: string; ownTriggerGap: number; adjacentClearance: number | null; adjacentLabel: string | null }[] = [];
  const separatorStyles: { context: string; kind: string; count: number; height: number | null; background: string | null; token: string; marginBlock: string | null }[] = [];

  for (const variant of variants) {
    await page.setViewportSize({ width: variant.width, height: variant.height });
    await page.goto(variant.locale === "vi" ? "vi/dashboard/" : "dashboard/");
    await selectTheme(page, variant.locale, variant.theme);
    const context = variant.locale + "/" + variant.theme + "/" + variant.width;
    const toolbar = page.locator(".topbar-actions");
    const visibleButtons = toolbar.locator("button:visible");
    const buttonMetrics = await visibleButtons.evaluateAll((nodes) =>
      nodes.map((node) => {
        const element = node as HTMLElement;
        const bounds = element.getBoundingClientRect();
        return {
          label: element.getAttribute("aria-label") ?? element.textContent?.trim() ?? "",
          height: bounds.height,
          size: element.dataset.size ?? null,
        };
      }),
    );
    triggerHeights.push(...buttonMetrics.map((item) => ({ context, ...item })));

    const labeledPeerControls = [
      { control: "search", locator: toolbar.locator(".command-button") },
      { control: "create task", locator: toolbar.locator(".create-button") },
      { control: "language", locator: toolbar.locator(".locale-menu-trigger") },
    ];
    for (const item of labeledPeerControls) {
      if (item.control === "language" && variant.width <= 820) continue;
      const metrics = await item.locator.evaluate((element) => {
        const button = element as HTMLElement;
        return { height: button.getBoundingClientRect().height, size: button.dataset.size ?? null };
      });
      labeledPeerVariants.push({ context, control: item.control, ...metrics });
    }

    const labels = copy[variant.locale];
    const candidates: { kind: string; trigger: Locator; available: boolean }[] = [
      { kind: "notification", trigger: page.getByRole("button", { name: labels.notification, exact: true }), available: true },
      { kind: "account", trigger: toolbar.locator("button.account-trigger:not(.account-trigger-rail)"), available: variant.width > 820 },
      { kind: "language", trigger: toolbar.locator("button.locale-menu-trigger"), available: variant.width > 820 },
      { kind: "theme", trigger: page.getByRole("button", { name: labels.theme, exact: true }), available: true },
    ];

    for (const candidate of candidates.filter((item) => item.available)) {
      await expect(candidate.trigger).toBeVisible();
      const triggerHandle = await candidate.trigger.elementHandle();
      expect(triggerHandle, context + " " + candidate.kind + " trigger must exist before opening").not.toBeNull();
      await candidate.trigger.click();
      const popup = page.locator('[data-slot="dropdown-menu-content"][data-state="open"]');
      await expect(popup).toBeVisible();
      await waitForPopupPosition(popup);
      const geometry = await popup.evaluate((element, triggerNode) => {
        const popupBox = element.getBoundingClientRect();
        const triggerBox = (triggerNode as HTMLElement).getBoundingClientRect();
        const side = element.getAttribute("data-side");
        const ownTriggerGap = side === "top"
          ? triggerBox.top - popupBox.bottom
          : side === "left"
            ? triggerBox.left - popupBox.right
            : side === "right"
              ? popupBox.left - triggerBox.right
              : popupBox.top - triggerBox.bottom;
        const toolbar = document.querySelector<HTMLElement>(".topbar-actions")!;
        const neighbors = Array.from(toolbar.querySelectorAll<HTMLElement>("button"))
          .filter((button) => button !== triggerNode && getComputedStyle(button).display !== "none")
          .map((button) => {
            const rect = button.getBoundingClientRect();
            const xOverlap = Math.min(popupBox.right, rect.right) - Math.max(popupBox.left, rect.left);
            const xGap = Math.max(0, Math.max(popupBox.left - rect.right, rect.left - popupBox.right));
            const yGap = Math.max(0, Math.max(popupBox.top - rect.bottom, rect.top - popupBox.bottom));
            return { label: button.getAttribute("aria-label") ?? button.textContent?.trim() ?? "", xOverlap, distance: Math.hypot(xGap, yGap) };
          })
          .filter((neighbor) => neighbor.xOverlap > 0)
          .sort((left, right) => left.distance - right.distance);
        return {
          ownTriggerGap,
          adjacentClearance: neighbors[0]?.distance ?? null,
          adjacentLabel: neighbors[0]?.label ?? null,
        };
      }, triggerHandle);
      popupGaps.push({ context, kind: candidate.kind, ...geometry });

      const separatorCount = await popup.locator('[data-slot="dropdown-menu-separator"]').count();
      const separatorResult = await popup.evaluate((root) => {
        const probe = document.createElement("span");
        probe.style.backgroundColor = "var(--border)";
        document.body.append(probe);
        const token = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const separator = root.querySelector<HTMLElement>('[data-slot="dropdown-menu-separator"]');
        const style = separator ? getComputedStyle(separator) : null;
        const label = root.querySelector<HTMLElement>('[data-slot="dropdown-menu-label"]');
        const labelStyle = label ? getComputedStyle(label) : null;
        return {
          token,
          height: separator?.getBoundingClientRect().height ?? null,
          background: style?.backgroundColor ?? labelStyle?.borderBottomColor ?? null,
          marginBlock: style ? style.marginTop + " " + style.marginBottom : null,
        };
      });
      separatorStyles.push({ context, kind: candidate.kind, count: separatorCount, ...separatorResult });

      if ((variant.locale === "en" && variant.theme === "Light" && variant.width === 1440)
        || (variant.locale === "vi" && variant.theme === "Dark" && variant.width === 1440)) {
        await page.screenshot({ path: "test-results/header-" + candidate.kind + "-" + variant.locale + "-" + variant.theme.toLowerCase() + ".png" });
      }
      await page.keyboard.press("Escape");
      await expect(popup).toBeHidden();
      await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
    }
  }

  const observedHeights = [...new Set(triggerHeights.map((item) => item.height))];
  const minimumAnchorGap = Math.min(...popupGaps.map((item) => item.ownTriggerGap));
  const minimumAdjacentClearance = Math.min(...popupGaps.flatMap((item) => item.adjacentClearance === null ? [] : [item.adjacentClearance]));
  console.log("Header geometry: " + triggerHeights.length + " controls, observed heights " + observedHeights.join(", ") + "px.");
  console.log("Labeled toolbar peers: " + labeledPeerVariants.length + " measured with the official lg size variant.");
  console.log("Popup clearance: " + popupGaps.length + " open states, minimum anchor gap " + minimumAnchorGap + "px, minimum adjacent-control clearance " + minimumAdjacentClearance + "px.");
  console.log("Notification separators: " + separatorStyles.filter((item) => item.kind === "notification").length + " checked against their theme token and a peer popup.");

  for (const item of triggerHeights) {
    expect(item.height, item.context + " " + item.label + " control height").toBe(36);
  }
  for (const item of labeledPeerVariants) {
    expect(item.size, item.context + " " + item.control + " shadcn size variant").toBe("lg");
    expect(item.height, item.context + " " + item.control + " rendered peer height").toBe(36);
  }
  for (const item of popupGaps) {
    expect(item.ownTriggerGap, item.context + " " + item.kind + ": trigger anchor gap").toBeGreaterThanOrEqual(3);
    expect(item.ownTriggerGap, item.context + " " + item.kind + ": trigger anchor gap").toBeLessThanOrEqual(5);
    if (item.adjacentClearance !== null) {
      expect(item.adjacentClearance, item.context + " " + item.kind + ": adjacent toolbar control " + item.adjacentLabel).toBeGreaterThanOrEqual(3);
    }
  }

  const notificationSeparators = separatorStyles.filter((item) => item.kind === "notification");
  for (const item of notificationSeparators) {
    const referenceSeparator = separatorStyles.find((reference) =>
      (reference.kind === "account" || reference.kind === "theme") && reference.context === item.context,
    );
    expect(referenceSeparator, item.context + ": a peer popup must provide the shared separator reference").toBeDefined();
    expect(item.count, item.context + ": Notification popup must use the shared dropdown separator").toBe(1);
    expect(item.height, item.context + ": Notification separator thickness").toBe(1);
    expect(item.background, item.context + ": Notification separator token").toBe(item.token);
    expect(item.background, item.context + ": Notification separator matches Account popup").toBe(referenceSeparator?.background);
    expect(item.marginBlock, item.context + ": Notification separator breathing room").toBe("4px 4px");
  }
});
