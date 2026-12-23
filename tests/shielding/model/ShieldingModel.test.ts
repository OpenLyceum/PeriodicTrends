import { EnumerationProperty } from "scenerystack/axon";
import { describe, expect, it } from "vitest";
import { SelectedElementModel } from "../../../src/common/model/SelectedElementModel.js";
import { TableExtent } from "../../../src/common/model/TableExtent.js";
import { ShieldingModel } from "../../../src/shielding/model/ShieldingModel.js";

function createModel(extent = TableExtent.KRYPTON): ShieldingModel {
  return new ShieldingModel(new SelectedElementModel(new EnumerationProperty(extent)));
}

describe("ShieldingModel", () => {
  it("targets the outermost electron of each new element", () => {
    const model = createModel(TableExtent.RADON);
    model.targetGroupProperty.value = "1s";
    model.selectedElement.zProperty.value = 26;
    expect(model.targetGroupProperty.value).toBe("4sp");
    expect(model.shieldingProperty.value.zEff).toBeCloseTo(3.75, 6);
    model.selectedElement.zProperty.value = 46;
    expect(model.targetGroupProperty.value).toBe("4d");
  });

  it("recomputes the shielding when only the electron changes", () => {
    const model = createModel();
    model.selectedElement.zProperty.value = 30;
    model.targetGroupProperty.value = "3d";
    expect(model.elementProperty.value.z).toBe(30);
    expect(model.shieldingProperty.value.zEff).toBeCloseTo(8.85, 6);
  });

  it("steps by one element and stops at both ends of the table", () => {
    const model = createModel();
    model.selectedElement.zProperty.value = 1;
    model.stepElement(-1);
    expect(model.elementProperty.value.z).toBe(1);
    model.stepElement(1);
    expect(model.elementProperty.value.z).toBe(2);
    model.selectedElement.zProperty.value = 36;
    model.stepElement(1);
    expect(model.elementProperty.value.z).toBe(36);
  });

  it("reset restores chlorine and its outermost electron", () => {
    const model = createModel();
    model.targetGroupProperty.value = "1s";
    model.reset();
    expect(model.elementProperty.value.z).toBe(17);
    expect(model.targetGroupProperty.value).toBe("3sp");
  });
});
