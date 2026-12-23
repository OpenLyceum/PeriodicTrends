/**
 * describeSelection.ts
 *
 * The explanation of a selection in words: a title, the Z_eff-and-n story, the consequence for
 * the chosen property (the broad trend, then the selected values), a general remark when a step
 * goes against that trend without a note of its own, and any anomalies on the run. The same pieces feed the visible
 * ExplanationNode (RichText markup) and the spoken descriptions (plain text).
 */

import { StringUtils } from "scenerystack/phetcommon";
import { type ElementData, getElement } from "../../common/model/ElementData.js";
import { type PeriodicProperty, valenceZEff } from "../../common/model/PeriodicProperty.js";
import { groupLabel, groupN, outermostGroup, shielding } from "../../common/model/Slater.js";
import { anomaliesFor, hasUnlistedReversal, type TrendAnomaly } from "../../common/model/TrendAnomalies.js";
import type { TrendSelection } from "../../common/model/TrendSelection.js";
import { elementName, formatCharge, propertyName, readout } from "../../common/view/formatValues.js";
import { StringManager } from "../../i18n/StringManager.js";

export type SelectionDescription = {
  readonly title: string;
  /** Paragraphs as RichText markup. */
  readonly paragraphs: readonly string[];
  readonly anomalies: readonly TrendAnomaly[];
  /** Anomaly explanations as RichText markup, in the same order. */
  readonly anomalyTexts: readonly string[];
};

/** Principal quantum number of an element's outermost electron. */
function valenceN(z: number): number {
  return groupN(outermostGroup(getElement(z).configuration));
}

/** Title of a selection: element name, or "Period 3: Na → Ar". */
export function selectionTitle(selection: TrendSelection): string {
  const common = StringManager.getInstance().getCommonStrings();
  const trends = StringManager.getInstance().getTrendsStrings();
  const first = getElement(selection.zs[0] ?? selection.anchorZ);
  const last = getElement(selection.zs[selection.zs.length - 1] ?? selection.anchorZ);
  if (selection.kind === "single") {
    return StringUtils.fillIn(common.elementTitleStringProperty.value, {
      name: elementName(first),
      symbol: first.symbol,
    });
  }
  if (selection.kind === "period") {
    return StringUtils.fillIn(trends.periodTitleStringProperty.value, {
      period: first.period,
      first: first.symbol,
      last: last.symbol,
    });
  }
  return StringUtils.fillIn(trends.groupTitleStringProperty.value, {
    group: first.group,
    first: first.symbol,
    last: last.symbol,
  });
}

/** Explanation text of an anomaly, with element symbols filled in. */
function anomalyText(anomaly: TrendAnomaly): string {
  const texts = StringManager.getInstance().getTrendsStrings().anomalies;
  const template = {
    pBelowS: texts.pBelowSStringProperty,
    pairing: texts.pairingStringProperty,
    nobleGasRadius: texts.nobleGasRadiusStringProperty,
    dContraction: texts.dContractionStringProperty,
    dBlockFlat: texts.dBlockFlatStringProperty,
    unboundAnion: texts.unboundAnionStringProperty,
    halfFilledP: texts.halfFilledPStringProperty,
    fluorineCrowded: texts.fluorineCrowdedStringProperty,
    newShell: texts.newShellStringProperty,
    filledS: texts.filledSStringProperty,
    relativistic: texts.relativisticStringProperty,
    estimatedRadius: texts.estimatedRadiusStringProperty,
    irregularEN: texts.irregularENStringProperty,
    lanthanideContraction: texts.lanthanideContractionStringProperty,
    lanthanideSeries: texts.lanthanideSeriesStringProperty,
  }[anomaly.key].value;
  return StringUtils.fillIn(template, { from: getElement(anomaly.fromZ).symbol, to: getElement(anomaly.toZ).symbol });
}

/** A run's elements split into those with a value of `property` and those without. */
function splitByValue(selection: TrendSelection, property: PeriodicProperty) {
  const elements = selection.zs.map(getElement);
  return {
    known: elements.filter((element) => property.getValue(element) !== null),
    missing: elements.filter((element) => property.getValue(element) === null),
  };
}

/**
 * The run's end values in words. Elements without a value (e.g. the electronegativity of neon) are
 * never used as an end; they are named instead. `pattern` has {{first}} and {{last}}.
 */
function runValuesText(
  selection: TrendSelection,
  property: PeriodicProperty,
  electronVolts: boolean,
  pattern: string,
  nameOf: (element: ElementData) => string,
): string {
  const trends = StringManager.getInstance().getTrendsStrings();
  const { known, missing } = splitByValue(selection, property);
  const first = known[0];
  const last = known[known.length - 1];
  if (!(first && last)) {
    return trends.noValuesStringProperty.value;
  }
  if (first === last) {
    return StringUtils.fillIn(trends.onlyValueStringProperty.value, {
      element: nameOf(first),
      value: readout(property, first, electronVolts),
    });
  }
  const values = StringUtils.fillIn(pattern, {
    property: propertyName(property),
    first: readout(property, first, electronVolts),
    last: readout(property, last, electronVolts),
  });
  if (missing.length === 0) {
    return values;
  }
  const missingText = StringUtils.fillIn(trends.missingValuesStringProperty.value, {
    elements: missing.map(nameOf).join(", "),
  });
  return `${values} ${missingText}`;
}

/** The broad trend of the property, the selected end values, and whether a step goes against the trend. */
function consequence(selection: TrendSelection, property: PeriodicProperty, electronVolts: boolean): string {
  const trends = StringManager.getInstance().getTrendsStrings();
  const set = selection.kind === "period" ? trends.consequence.period : trends.consequence.group;
  const trend = {
    atomicRadius: set.atomicRadiusStringProperty,
    ionizationEnergy: set.ionizationEnergyStringProperty,
    electronAffinity: set.electronAffinityStringProperty,
    electronegativity: set.electronegativityStringProperty,
    zEff: set.zEffStringProperty,
  }[property.key].value;
  if (property.key === "zEff") {
    return trend;
  }
  const values = runValuesText(
    selection,
    property,
    electronVolts,
    trends.selectedValuesStringProperty.value,
    (element) => element.symbol,
  );
  // Kept in the same paragraph, so the trend is never on show without the remark that qualifies it.
  return hasUnlistedReversal(selection, property)
    ? `${trend} ${values} ${trends.irregular.generalStringProperty.value}`
    : `${trend} ${values}`;
}

/**
 * Why a run may go against the trend where no numbered note says so, or null when there is only
 * the general remark to make.
 */
function irregularReason(selection: TrendSelection, property: PeriodicProperty): string | null {
  const irregular = StringManager.getInstance().getTrendsStrings().irregular;
  if (selection.kind === "group" && property.key === "electronAffinity") {
    return irregular.electronAffinityGroupStringProperty.value;
  }
  if (selection.kind === "group" && selection.zs.every((z) => getElement(z).block === "d")) {
    return irregular.dBlockGroupStringProperty.value;
  }
  return null;
}

/** RichText markup as plain text for the parallel DOM: "Z<sub>eff</sub>" → "Z eff". */
export function toPlainText(markup: string): string {
  return markup.replace(/<sub>/g, " ").replace(/<\/?[a-z]+>/g, "");
}

export function describeSelection(
  selection: TrendSelection,
  property: PeriodicProperty,
  electronVolts: boolean,
): SelectionDescription {
  const trends = StringManager.getInstance().getTrendsStrings();
  const anomalies = anomaliesFor(selection, property);
  const anomalyTexts = anomalies.map(anomalyText);
  const title = selectionTitle(selection);

  if (selection.kind === "single") {
    const element = getElement(selection.anchorZ);
    const result = shielding(element.z, element.configuration);
    const paragraphs = [
      StringUtils.fillIn(trends.singleStringProperty.value, {
        n: valenceN(element.z),
        zEff: formatCharge(result.zEff),
        z: element.z,
        s: formatCharge(result.s),
      }),
      StringUtils.fillIn(trends.singleValueStringProperty.value, {
        property: propertyName(property),
        value: readout(property, element, electronVolts),
      }),
      trends.singleHintStringProperty.value,
    ];
    return { title, paragraphs, anomalies, anomalyTexts };
  }

  const first = getElement(selection.zs[0] ?? selection.anchorZ);
  const last = getElement(selection.zs[selection.zs.length - 1] ?? selection.anchorZ);
  const elements = selection.zs.map(getElement);
  // The same-shell story is only applicable to a regular s/p run. In particular, Pd uses 4d
  // rather than 5s, and exceptional d-block occupations can reverse the Slater estimate.
  const simplePeriod = elements.every(
    (element, i) =>
      (element.block === "s" || element.block === "p") &&
      valenceN(element.z) === valenceN(first.z) &&
      valenceZEff(element) >= valenceZEff(elements[i - 1] ?? element),
  );
  // Pd's outer electron is 4d, so n does not grow from Ni to Pd: every step has to be checked.
  const simpleGroup = elements.every((element, i) => {
    const previous = elements[i - 1];
    return !previous || valenceN(element.z) > valenceN(previous.z);
  });
  const isPeriod = selection.kind === "period";
  const simple = isPeriod ? simplePeriod : simpleGroup;
  const storyProperty = isPeriod
    ? simple
      ? trends.periodStringProperty
      : trends.periodConfigurationsStringProperty
    : simple
      ? trends.groupStringProperty
      : trends.groupConfigurationsStringProperty;
  const story = StringUtils.fillIn(storyProperty.value, {
    period: first.period,
    group: first.group,
    n: valenceN(first.z),
    firstGroup: groupLabel(outermostGroup(first.configuration)),
    lastGroup: groupLabel(outermostGroup(last.configuration)),
    nFirst: valenceN(first.z),
    nLast: valenceN(last.z),
    zEffFirst: formatCharge(valenceZEff(first)),
    zEffLast: formatCharge(valenceZEff(last)),
  });
  const reason = hasUnlistedReversal(selection, property) ? irregularReason(selection, property) : null;
  return {
    title,
    paragraphs: [
      story,
      !simple && property.key === "zEff"
        ? trends.configurationComparisonStringProperty.value
        : consequence(selection, property, electronVolts),
      ...(reason === null ? [] : [reason]),
    ],
    anomalies,
    anomalyTexts,
  };
}

/** One spoken response (or live summary) for a selection. */
export function speakSelection(selection: TrendSelection, property: PeriodicProperty, electronVolts: boolean): string {
  const a11y = StringManager.getInstance().getTrendsA11yStrings();
  if (selection.kind === "single") {
    const element = getElement(selection.anchorZ);
    return StringUtils.fillIn(a11y.currentDetailsSingleStringProperty.value, {
      name: elementName(element),
      property: propertyName(property),
      value: readout(property, element, electronVolts),
      zEff: formatCharge(valenceZEff(element)),
    });
  }
  const first = getElement(selection.zs[0] ?? selection.anchorZ);
  const last = getElement(selection.zs[selection.zs.length - 1] ?? selection.anchorZ);
  const sentences = [
    StringUtils.fillIn(a11y.currentDetailsRunStringProperty.value, { title: selectionTitle(selection) }),
    runValuesText(selection, property, electronVolts, a11y.runValuesStringProperty.value, elementName),
  ];
  if (property.key !== "zEff") {
    sentences.push(
      StringUtils.fillIn(a11y.runZEffStringProperty.value, {
        first: formatCharge(valenceZEff(first)),
        last: formatCharge(valenceZEff(last)),
      }),
    );
  }
  const exceptions = anomaliesFor(selection, property).length + (hasUnlistedReversal(selection, property) ? 1 : 0);
  if (exceptions === 1) {
    sentences.push(a11y.oneExceptionStringProperty.value);
  } else if (exceptions > 1) {
    sentences.push(StringUtils.fillIn(a11y.exceptionsStringProperty.value, { count: exceptions }));
  }
  return sentences.join(" ");
}
