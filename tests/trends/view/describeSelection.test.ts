import { describe, expect, it } from "vitest";
import { getElement } from "../../../src/common/model/ElementData.js";
import { PeriodicProperty } from "../../../src/common/model/PeriodicProperty.js";
import { TableExtent } from "../../../src/common/model/TableExtent.js";
import { reversesTrend } from "../../../src/common/model/TrendAnomalies.js";
import { groupSelection, periodSelection, type TrendSelection } from "../../../src/common/model/TrendSelection.js";
import { describeSelection, speakSelection, toPlainText } from "../../../src/trends/view/describeSelection.js";

function run(zs: number[]): TrendSelection {
  return { kind: "period", zs, anchorZ: zs[0]! };
}

describe("period explanation consistency", () => {
  it("retains the same-shell explanation for the regular period-2 s/p run", () => {
    const description = describeSelection(periodSelection(TableExtent.KRYPTON, 2), PeriodicProperty.Z_EFF, false);
    expect(description.paragraphs[0]).toContain("n stays 2");
    expect(description.paragraphs[0]).toContain("rises from 1.30 to 5.85");
    expect(description.paragraphs[0]).toContain("Slater's estimate");
  });

  it("describes the V-to-Cr reversal without claiming that charge rises", () => {
    const description = describeSelection(run([23, 24]), PeriodicProperty.Z_EFF, false);
    expect(description.paragraphs[0]).toContain("changes from 3.30 to 2.95");
    expect(description.paragraphs.join(" ")).not.toContain("rises");
    expect(description.paragraphs[1]).toContain("Changes in d/f occupation");
  });

  it("identifies both target groups and principal quantum numbers for Pd-to-Ag", () => {
    const description = describeSelection(run([46, 47]), PeriodicProperty.Z_EFF, false);
    expect(description.paragraphs[0]).toContain("changes from 6.85 to 3.70");
    expect(description.paragraphs[0]).toContain("(4d) (n = 4)");
    expect(description.paragraphs[0]).toContain("(5s, 5p) (n = 5)");
    expect(description.paragraphs.join(" ")).not.toContain("n stays");
    expect(description.paragraphs[1]).toContain("depend on the orbital");
  });

  it("detects configuration changes within a run even when its endpoints use the same shell", () => {
    const description = describeSelection(periodSelection(TableExtent.XENON, 5), PeriodicProperty.Z_EFF, false);
    expect(description.paragraphs.join(" ")).not.toContain("n stays");
    expect(description.paragraphs[1]).toContain("target electron");
  });

  it("qualifies the broad trend when selected experimental values reverse", () => {
    const description = describeSelection(run([46, 47]), PeriodicProperty.IONIZATION_ENERGY, true);
    expect(description.paragraphs[1]).toContain("generally rises");
    expect(description.paragraphs[1]).toContain("8.34 eV → 7.58 eV");
  });
});

const AGAINST_TREND = "goes against the general trend";

describe("group explanation consistency", () => {
  const groups = TableExtent.enumeration.values.flatMap((table) =>
    Array.from({ length: 18 }, (_, i) => groupSelection(table, i + 1)).filter(({ kind }) => kind === "group"),
  );

  it("never presents a reversed step as the trend without saying so", () => {
    for (const property of PeriodicProperty.enumeration.values) {
      for (const selection of groups) {
        const { paragraphs, anomalies } = describeSelection(selection, property, false);
        const known = selection.zs.filter((z) => property.getValue(getElement(z)) !== null);
        const unexplained = known.some((z, i) => {
          const previous = known[i - 1];
          return (
            previous !== undefined &&
            reversesTrend(property, "group", previous, z) &&
            !anomalies.some((anomaly) => anomaly.fromZ === previous && anomaly.toZ === z)
          );
        });
        const label = `${property.key} ${selection.zs.join(",")}`;
        expect(paragraphs.join(" ").includes(AGAINST_TREND), label).toBe(unexplained);
        if (property !== PeriodicProperty.Z_EFF) {
          expect(paragraphs[1], label).toContain("generally");
        }
      }
    }
  });

  it("says that n grows only when it grows at every step", () => {
    for (const selection of groups) {
      const story = describeSelection(selection, PeriodicProperty.IONIZATION_ENERGY, false).paragraphs[0];
      expect(story?.includes("n does not grow"), selection.zs.join(",")).toBe(selection.zs.includes(46));
    }
    const story = describeSelection(
      { kind: "group", zs: [28, 46], anchorZ: 28 },
      PeriodicProperty.IONIZATION_ENERGY,
      false,
    ).paragraphs[0];
    expect(story).toContain("(4d) (n = 4) at the bottom");
  });

  it("gives the d-block and electron-affinity reasons", () => {
    const chromium = describeSelection(groupSelection(TableExtent.XENON, 6), PeriodicProperty.IONIZATION_ENERGY, false);
    expect(chromium.paragraphs[1]).toContain("653 kJ/mol → 684 kJ/mol");
    expect(chromium.paragraphs[2]).toContain("In the d-block");
    const nitrogen = describeSelection(
      groupSelection(TableExtent.KRYPTON, 15),
      PeriodicProperty.ELECTRON_AFFINITY,
      false,
    );
    expect(nitrogen.paragraphs[2]).toContain("Electron affinity follows the group trend only loosely");
  });
});

describe("elements without a value", () => {
  const EN = PeriodicProperty.ELECTRONEGATIVITY;

  it("ends on the last element that has a value and names the others", () => {
    const selection = periodSelection(TableExtent.KRYPTON, 2);
    expect(describeSelection(selection, EN, false).paragraphs[1]).toContain("0.98 → 3.98. No value is listed for Ne.");
    expect(speakSelection(selection, EN, false)).toContain("goes from 0.98 to 3.98. No value is listed for Neon.");
  });

  it("does not describe a change when one or no element has a value", () => {
    expect(describeSelection(groupSelection(TableExtent.KRYPTON, 18), EN, false).paragraphs[1]).toContain(
      "Only Kr has a value: 3.00.",
    );
    expect(describeSelection(run([2, 10]), EN, false).paragraphs[1]).toContain("None of these elements has a value.");
  });
});

describe("spoken text", () => {
  it("counts the exceptions noted in the explanation", () => {
    const IE = PeriodicProperty.IONIZATION_ENERGY;
    expect(speakSelection(periodSelection(TableExtent.KRYPTON, 2), IE, false)).toContain("2 exceptions");
    expect(speakSelection(groupSelection(TableExtent.XENON, 6), IE, false)).toContain("1 exception ");
    expect(speakSelection(groupSelection(TableExtent.KRYPTON, 1), IE, false)).not.toContain("exception");
  });

  it("strips markup but keeps a bare less-than sign", () => {
    expect(toPlainText("Z<sub>eff</sub>: < 0 (no stable anion) → 78")).toBe("Z eff: < 0 (no stable anion) → 78");
  });
});
