/**
 * Explanation, announcements and small-text checks in a real page: what the parallel DOM holds,
 * what is announced, and how large the "Why?" text is.
 */

import { expect, type Page, test } from "@playwright/test";
import type { Node, RichText } from "scenerystack/scenery";
import type { ScreenView } from "scenerystack/sim";
import type { ShieldingModel } from "../../src/shielding/model/ShieldingModel.js";
import type { TrendsModel } from "../../src/trends/model/TrendsModel.js";

type SimulationWindow<Model> = {
  phet: { joist: { sim: { selectedScreenProperty: { value: { model: Model; view: ScreenView } } } } };
  announced: string[];
};

async function ready(page: Page, query: string) {
  await page.goto(`/?ea&${query}`);
  await page.getByRole("radio").first().waitFor();
}

/** Records every accessible response of the screen's nodes from now on. */
async function recordResponses(page: Page) {
  await page.evaluate(() => {
    const win = window as unknown as SimulationWindow<unknown>;
    win.announced = [];
    const visit = (node: Node) => {
      const original = node.addAccessibleResponse.bind(node);
      node.addAccessibleResponse = (...args: Parameters<Node["addAccessibleResponse"]>) => {
        win.announced.push(String(args[0]));
        original(...args);
      };
      node.children.forEach(visit);
    };
    visit(win.phet.joist.sim.selectedScreenProperty.value.view);
  });
}

const announced = (page: Page) =>
  page.evaluate(() => (window as unknown as SimulationWindow<unknown>).announced.splice(0));

test("the whole explanation is in the parallel DOM as plain text", async ({ page }) => {
  await ready(page, "screens=1");
  await page.getByRole("radio", { name: "Ionization energy", exact: true }).press("Space");
  const paragraphs = async () => (await page.locator("p").allTextContents()).join("\n");
  await expect(page.getByRole("heading", { name: "Why?" })).toHaveCount(1);
  const text = await paragraphs();
  expect(text).toContain("Slater's estimate of Z eff rises from 1.30 to 5.85");
  expect(text).toContain("Be → B: the new electron goes into a p orbital");
  expect(text).toContain("N → O: O has the first paired p electron");
  expect(text).toContain("2 exceptions to the trend");
  const grid = page.getByRole("application", { name: /^Periodic table/ });
  await grid.focus();
  await page.keyboard.press("g");
  expect(await paragraphs()).not.toContain("Be → B");
});

test("focusing the table announces the element under the cursor", async ({ page }) => {
  await ready(page, "screens=1");
  await recordResponses(page);
  await page.getByRole("application", { name: /^Periodic table/ }).focus();
  expect((await announced(page)).join(" ")).toContain("Lithium, Li, atomic number 3");
});

test("changing only the electron is announced once, and an element change is not doubled", async ({ page }) => {
  await ready(page, "screens=2");
  await recordResponses(page);
  await page.getByRole("radio", { name: "(3s, 3p)", exact: true }).press("ArrowUp");
  expect((await announced(page)).filter((text) => text.includes("Total shielding"))).toEqual([
    "2s, 2p electron. Total shielding 4.15, effective nuclear charge 12.85.",
  ]);
  await page.getByRole("button", { name: "Next element", exact: true }).press("Enter");
  const texts = await announced(page);
  expect(texts.filter((text) => text.startsWith("Argon."))).toHaveLength(1);
  expect(texts.filter((text) => text.includes("Total shielding"))).toHaveLength(0);
});

test("one shielding electron is described in the singular, and every d or f target has the note", async ({ page }) => {
  await ready(page, "screens=2&maxZ=86");
  const show = (z: number, group?: string) =>
    page.evaluate(
      ({ atomicNumber, target }) => {
        const { model, view } = (window as unknown as SimulationWindow<ShieldingModel>).phet.joist.sim
          .selectedScreenProperty.value;
        model.selectedElement.zProperty.value = atomicNumber;
        if (target) {
          model.targetGroupProperty.value = target as ShieldingModel["targetGroupProperty"]["value"];
        }
        const texts: string[] = [];
        const visit = (node: Node) => {
          if (node.constructor.name === "RichText") {
            texts.push((node as RichText).string);
          }
          node.children.forEach(visit);
        };
        visit(view.children.find((node) => node.constructor.name === "SlaterBreakdownNode")!);
        const charge = view.children.find((node) => node.constructor.name === "EffectiveChargeNode")!;
        return { text: texts.join("\n"), overflow: charge.bottom - view.layoutBounds.maxY };
      },
      { atomicNumber: z, target: group },
    );
  await show(2);
  expect((await page.locator("p").allTextContents()).join("\n")).toContain("1 1s electron shields 0.30.");
  for (const [z, group] of [
    [30, "3d"],
    [46, "4d"],
    [86, "4d"],
    [86, "4f"],
    [86, "5d"],
  ] as const) {
    const { text, overflow } = await show(z, group);
    expect(text).toContain(`For a ${group} electron`);
    expect(overflow).toBeLessThanOrEqual(0);
  }
  expect((await show(86, "6sp")).text).not.toContain("every electron in an inner group");
});

test("the Z_eff overlay is left out, and its checkbox disabled, when Z_eff is plotted", async ({ page }) => {
  await ready(page, "screens=1");
  const linePlots = () =>
    page.evaluate(() => {
      const { view } = (window as unknown as SimulationWindow<TrendsModel>).phet.joist.sim.selectedScreenProperty.value;
      const chart = view.children.find((node) => node.constructor.name === "TrendChartNode")!;
      return chart.children[0]!.children.filter((node) => node.constructor.name === "LinePlot").length;
    });
  const checkbox = page.getByRole("checkbox", { name: "Show effective nuclear charge on graph" });
  expect(await linePlots()).toBe(2);
  await page.getByRole("radio", { name: "Effective nuclear charge", exact: true }).press("Space");
  expect(await linePlots()).toBe(1);
  await expect(checkbox).toBeDisabled();
  await page.getByRole("radio", { name: "Atomic radius", exact: true }).press("Space");
  expect(await linePlots()).toBe(2);
  await expect(checkbox).toBeEnabled();
});

for (const locale of ["en", "fr", "es"]) {
  test(`explanations are paged instead of shrunk in ${locale}`, async ({ page }) => {
    await ready(page, `screens=1&maxZ=86&locale=${locale}`);
    const results = await page.evaluate(
      async (modulePaths) => {
        const { PeriodicProperty } = (await import(
          modulePaths.property
        )) as typeof import("../../src/common/model/PeriodicProperty.js");
        const { groupSelection, periodSelection } = (await import(
          modulePaths.selection
        )) as typeof import("../../src/common/model/TrendSelection.js");
        const { model, view } = (window as unknown as SimulationWindow<TrendsModel>).phet.joist.sim
          .selectedScreenProperty.value;
        const table = model.tableExtentProperty.value;
        const panel = view.children.find((node) => node.constructor.name === "ExplanationNode")! as Node & {
          pages: Node[][];
          showPage(index: number): void;
        };
        const resetAll = view.children.find((node) => node.constructor.name === "ResetAllButton")!;
        const selections = [
          ...[1, 2, 3, 4, 5, 6].map((period) => periodSelection(table, period)),
          ...Array.from({ length: 18 }, (_, i) => groupSelection(table, i + 1)),
        ];
        const found = { minScale: 1, maxOverlap: Number.NEGATIVE_INFINITY, maxPages: 0, widths: new Set<number>() };
        for (const property of PeriodicProperty.enumeration.values) {
          model.periodicPropertyProperty.value = property;
          for (const selection of selections) {
            model.select(selection);
            found.maxPages = Math.max(found.maxPages, panel.pages.length);
            panel.pages.forEach((blocks, i) => {
              panel.showPage(i);
              found.maxOverlap = Math.max(found.maxOverlap, panel.bottom - resetAll.top);
              found.widths.add(Math.round(panel.width));
              for (const block of blocks) {
                const scale = block.getUniqueTrail().getMatrix().getScaleVector().x;
                found.minScale = Math.min(found.minScale, scale / view.getUniqueTrail().getMatrix().getScaleVector().x);
              }
            });
          }
        }
        return { ...found, widths: [...found.widths] };
      },
      { property: "/src/common/model/PeriodicProperty.ts", selection: "/src/common/model/TrendSelection.ts" },
    );
    expect(results.minScale).toBeCloseTo(1, 6);
    expect(results.maxOverlap).toBeLessThanOrEqual(0);
    expect(results.maxPages).toBeGreaterThan(1);
    expect(results.widths).toHaveLength(1);
  });
}

test("the pager reaches every page by keyboard and restarts with a new selection", async ({ page }) => {
  await ready(page, "screens=1&maxZ=86");
  await page.getByRole("radio", { name: "Ionization energy", exact: true }).press("Space");
  const state = () =>
    page.evaluate(() => {
      const { view } = (window as unknown as SimulationWindow<TrendsModel>).phet.joist.sim.selectedScreenProperty.value;
      const panel = view.children.find((node) => node.constructor.name === "ExplanationNode")! as unknown as {
        pageIndex: number;
        pages: unknown[];
      };
      return { index: panel.pageIndex, count: panel.pages.length };
    });
  await page.evaluate(() => {
    const { model } = (window as unknown as SimulationWindow<TrendsModel>).phet.joist.sim.selectedScreenProperty.value;
    model.select({ kind: "period", zs: Array.from({ length: 32 }, (_, i) => i + 55), anchorZ: 55 });
  });
  const { count } = await state();
  expect(count).toBeGreaterThan(1);
  const next = page.getByRole("button", { name: "Next part of the explanation", exact: true });
  for (let i = 1; i < count; i++) {
    await next.press("Enter");
    expect((await state()).index).toBe(i);
  }
  await expect(next).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("last-page.png") });
  await page.getByRole("application", { name: /^Periodic table/ }).focus();
  await page.keyboard.press("g");
  expect((await state()).index).toBe(0);
});
