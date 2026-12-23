import { EXPLANATION_NODE_SETTINGS } from "../../PeriodicTrendsConstants.js";
/**
 * ExplanationNode.ts
 *
 * The "Why?" panel: the selection's Z_eff-and-n story, its consequence for the chosen property,
 * and numbered notes for the anomalies (numbers match the badges on the graph). Rebuilt when the
 * selection, property, units or locale change; old text nodes are disposed.
 *
 * Text is never shrunk to fit: when it is taller than the panel it is split into pages, with
 * previous/next buttons beside the heading. The parallel DOM always holds the whole explanation,
 * one plain-text paragraph per block, whatever page is showing.
 */

import { Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { localeProperty } from "scenerystack/joist";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, RichText, Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { ArrowButton } from "scenerystack/sun";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS } from "../../common/PeriodicTrendsButtonOptions.js";
import { PeriodicTrendsPanel } from "../../common/PeriodicTrendsPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import PeriodicTrendsColors from "../../PeriodicTrendsColors.js";
import { FONT_SIZE } from "../../PeriodicTrendsConstants.js";
import type { TrendsModel } from "../model/TrendsModel.js";
import { AnomalyBadge } from "./AnomalyBadge.js";
import { describeSelection, toPlainText } from "./describeSelection.js";

/** Splits blocks into pages no taller than `maxHeight`; a block that is taller gets its own page. */
function paginate(blocks: readonly Node[], maxHeight: number): Node[][] {
  const pages: Node[][] = [];
  let page: Node[] = [];
  let height = 0;
  for (const block of blocks) {
    const added = block.height + (page.length > 0 ? EXPLANATION_NODE_SETTINGS.BODY_SPACING : 0);
    if (page.length > 0 && height + added > maxHeight) {
      pages.push(page);
      page = [block];
      height = block.height;
    } else {
      page.push(block);
      height += added;
    }
  }
  return [...pages, page];
}

export class ExplanationNode extends PeriodicTrendsPanel {
  /** Every page of the current explanation. */
  private pages: Node[][] = [[]];
  private pageIndex = 0;

  private readonly body: VBox;
  private readonly pager: HBox;
  private readonly pageLabel: Text;
  private readonly previousButton: ArrowButton;
  private readonly nextButton: ArrowButton;

  public constructor(
    model: TrendsModel,
    electronVoltsProperty: TReadOnlyProperty<boolean>,
    contentWidth: number,
    maxContentHeight: number,
  ) {
    const strings = StringManager.getInstance().getTrendsStrings();
    const a11y = StringManager.getInstance().getTrendsA11yStrings();

    // ── Heading and pager ───────────────────────────────────────────────────────
    const arrowButton = (direction: "left" | "right", step: number, accessibleName: TReadOnlyProperty<string>) =>
      new ArrowButton(
        direction,
        () => {
          this.showPage(this.pageIndex + step);
          this.addAccessibleResponse(this.pageLabel.string);
        },
        {
          ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
          arrowHeight: EXPLANATION_NODE_SETTINGS.PAGER_ARROW_HEIGHT,
          touchAreaXDilation: EXPLANATION_NODE_SETTINGS.PAGER_TOUCH_DILATION,
          touchAreaYDilation: EXPLANATION_NODE_SETTINGS.PAGER_TOUCH_DILATION,
          accessibleName,
        },
      );
    const previousButton = arrowButton("left", -1, a11y.previousPageStringProperty);
    const nextButton = arrowButton("right", 1, a11y.nextPageStringProperty);
    const pageLabel = new Text("", {
      font: new PhetFont(FONT_SIZE.small),
      fill: PeriodicTrendsColors.textColorProperty,
    });
    const pager = new HBox({
      spacing: EXPLANATION_NODE_SETTINGS.PAGER_SPACING,
      children: [previousButton, pageLabel, nextButton],
    });
    const heading = new Text(strings.explanationTitleStringProperty, {
      font: new PhetFont({ size: FONT_SIZE.heading, weight: "bold" }),
      fill: PeriodicTrendsColors.textColorProperty,
      maxWidth: contentWidth / 2,
    });
    const header = new HBox({
      justify: "spaceBetween",
      layoutOptions: { stretch: true },
      children: [heading, pager],
    });
    const headerHeight = Math.max(heading.height, pager.height);

    // ── Text ────────────────────────────────────────────────────────────────────
    const titleLayer = new Node();
    const body = new VBox({ align: "left", spacing: EXPLANATION_NODE_SETTINGS.BODY_SPACING });
    const accessibleText = new Node();
    const content = new VBox({
      align: "left",
      spacing: EXPLANATION_NODE_SETTINGS.CONTENT_SPACING,
      children: [header, titleLayer, body],
      // Keeps the panel a fixed width whatever the text.
      preferredWidth: contentWidth,
    });
    super(new Node({ children: [content, accessibleText] }), {
      tagName: "div",
      accessibleHeading: strings.explanationTitleStringProperty,
    });
    this.pdomOrder = [accessibleText, pager];
    this.body = body;
    this.pager = pager;
    this.pageLabel = pageLabel;
    this.previousButton = previousButton;
    this.nextButton = nextButton;

    const font = new PhetFont(FONT_SIZE.small + 1);
    const paragraph = (markup: string, width: number) =>
      new RichText(markup, {
        font,
        fill: PeriodicTrendsColors.textColorProperty,
        lineWrap: width,
        leading: EXPLANATION_NODE_SETTINGS.LEADING,
      });

    Multilink.multilink(
      [model.selectionProperty, model.periodicPropertyProperty, electronVoltsProperty, localeProperty],
      (selection, property, electronVolts) => {
        for (const child of [...this.pages.flat(), ...titleLayer.children, ...accessibleText.children]) {
          child.dispose();
        }
        const description = describeSelection(selection, property, electronVolts);
        const title = new RichText(description.title, {
          font: new PhetFont({ size: FONT_SIZE.label, weight: "bold" }),
          fill: PeriodicTrendsColors.selectionColorProperty,
          maxWidth: contentWidth,
        });
        titleLayer.children = [title];
        const notes: Node[] = description.anomalyTexts.map((text, i) => {
          const badge = new AnomalyBadge(i + 1);
          return new HBox({
            align: "top",
            spacing: EXPLANATION_NODE_SETTINGS.NOTES_SPACING,
            children: [badge, paragraph(text, contentWidth - badge.width - EXPLANATION_NODE_SETTINGS.NOTES_SPACING)],
          });
        });
        this.pages = paginate(
          [...description.paragraphs.map((markup) => paragraph(markup, contentWidth)), ...notes],
          maxContentHeight - headerHeight - title.height - 2 * EXPLANATION_NODE_SETTINGS.CONTENT_SPACING,
        );
        this.showPage(0);
        accessibleText.children = [description.title, ...description.paragraphs, ...description.anomalyTexts].map(
          (markup) => new Node({ accessibleParagraph: toPlainText(markup) }),
        );
      },
    );
  }

  /** Shows one page of the explanation and updates the pager. */
  private showPage(index: number): void {
    const count = this.pages.length;
    this.pageIndex = Math.min(count - 1, Math.max(0, index));
    this.body.children = this.pages[this.pageIndex] ?? [];
    this.pager.visible = count > 1;
    this.previousButton.enabled = this.pageIndex > 0;
    this.nextButton.enabled = this.pageIndex < count - 1;
    this.pageLabel.string = StringUtils.fillIn(
      StringManager.getInstance().getTrendsStrings().pageOfStringProperty.value,
      { page: this.pageIndex + 1, count },
    );
  }
}
