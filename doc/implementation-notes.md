# Periodic Trends — Implementation Notes

Developer notes on the two-screen layout, shared element synchronization, selection rules and
rebuild-and-dispose views. Dataset provenance, Slater's rules and trend anomalies are in
[model.md](./model.md).

## Architecture

Two screens live under `src/trends/` and `src/shielding/`, sharing `src/common/` and
`src/preferences/` (`PeriodicTrendsPreferencesModel`, `PeriodicTrendsPreferencesNode`,
`periodicTrendsQueryParameters` — public `?electronVolts` and `?maxZ=36|54|86`).

- **Trends** (`src/trends/`, 1024 × 618 layout bounds): the table across the top left, 36 × 40 px cells with a
  16 px header row / column of group and period numbers. The empty slots of periods 1–3, groups
  3–12 hold the anchor element's card and the colour key (`PeriodicTableNode.spanBounds`). The
  graph sits below (560 × 300 px), the property panel and "Why?" panel in a 290 px right column.
  Every element's cell (all 86) is built once and hidden beyond the table extent, so changing the
  preference rebuilds nothing. A larger table (and the card and colour key with it) is scaled to
  at most 250 px tall, and the graph takes the height left under it (`TrendChartNode.setChartHeight`).
- **Shielding**: element picker (22 px cells; hidden cells excluded from its bounds) top left, the
  atom below it, scaled (up to 1.2) to fill the space the picker leaves; beyond krypton its up to
  ten rings are spread evenly and crowded rings draw smaller electrons, Slater's
  rules and the effective-charge bars in a 280 px middle column, the electron choice and colour
  key in a 200 px right column.
  The four-column Slater grid is uniformly scaled to a maximum width of 280 px, keeping its
  headings, swatches and values aligned within that middle column in every locale.

## Key design decisions

### Shared state and screen hand-off

`SelectedElementModel` is constructed once in `main.ts` and passed to both screen models.
`TrendsModel.select()` writes the selection's anchor into it; the Shielding screen derives its
element from it and resets the chosen electron to the outermost one on every change. The
"Explain with shielding" button switches screens through a callback that `main.ts` closes over
`sim.selectedScreenProperty`. Trends initialization and reset both synchronize the shared
element to the default period selection's Li anchor. Shielding opened first independently
starts on its chlorine worked example.
Activating Explain resynchronizes the shared element to the visible Trends selection, including
after a visit to Shielding changes that shared element independently.
Shielding reset preserves the current table preference and resets the selected atom and numeric
range together. Calling `NumberProperty.reset()` would restore its startup range too, leaving
the picker and Previous/Next controls inconsistent with a changed extent.

## Selections

`TrendSelection` is `{ kind, zs, anchorZ }`, compared by value (`selectionsEqual`) so dragging
over the same run does not re-notify. A drag (or a Shift+arrow extension) snaps to the axis with
more movement: more columns → period run, otherwise group run. Runs are always ordered by
increasing Z, so the explanation can say "across" and "down" without tracking direction. A run
that contains one element becomes a single selection (e.g. group 5 is just V).

A single selection plots every element on the table against Z (the classic sawtooth) with the
element ringed, rather than a lone point. With more than 40 points only the noble gases and the
chosen element are labelled. Its localized overview title interpolates the actual last element
of the current table (Kr, Xe or Rn).

The table owns cursor synchronization. Its own keyboard commits preserve the moving cursor
endpoint; external selections move it to the new anchor and clear any previous Shift+arrow
extension. Reset and extent changes also clear the extension anchor.

Selections are made against the current `TableExtent` (grid cells are `{ row, column }`). When
the table shrinks, a selection that no longer fits is replaced by period 2, and the shared element
by the default if it is off the table.

Atom ring hit areas are annular shapes, with reversed inner winding, rather than filled
bounding rectangles. Bands are clipped at adjacent ring midpoints so even the crowded extended
atom has separate mouse and touch targets. The shielding colour legend follows the electron
panel's bounds as extent-dependent radio choices appear and disappear.

The same-shell explanation is reserved for s/p runs with a constant outer-electron n and
nondecreasing Slater Z_eff. Runs containing d/f configurations instead state the endpoint target
groups and n values, describe the estimate as changing rather than necessarily rising, and
explain why configuration/target changes can interrupt the simple trend. Every element in the
run is checked, so an interior Pd exception is handled even when both endpoints use n = 5.
Group runs are checked the same way: "n grows" is said only when n grows at every step, which
Ni → Pd does not. Experimental-property consequences state the broad trend separately from the
selected values, for periods and groups alike, and say so in the same paragraph when a step goes
against the trend without a numbered note.

Explanation text is never scaled down. `ExplanationNode` splits it into pages when it is taller than
the panel, with previous/next buttons beside the heading. The parallel DOM holds every paragraph
whatever page is showing.

## Rebuild-and-dispose views

The graph, the explanation and the atom rebuild their children on every relevant change and
dispose the old nodes first, because they hold links to `ProfileColorProperty` fills. They depend
on `localeProperty` as well as the model so the text follows a language switch.

In `src/shielding/view/ShellAtomNode.ts`, each ring carries a `FireListener` tracked in
`ringListeners` and disposed before every rebuild: `Node.dispose()` does not dispose input
listeners, and live `FireListener`s stay linked to the display's pointer state.
`tests/memory-leak.test.ts` verifies both that listener counts stay flat across rebuilds and that
previous drawings' ring `FireListener`s are disposed.

## Colours

Cell fills blend `heatLow` and `heatHigh` (`Color.interpolateRGBA`) at runtime; the cell text
switches between `cellTextDark` and `cellTextLight` by the fill's WCAG luminance. The table
re-colours on profile change because the heat colours are in its Multilink. No colour literal
lives outside `PeriodicTrendsColors.ts`.

## Text

Visible explanations are RichText markup (`Z<sub>eff</sub>`); spoken text goes through
`toPlainText` or uses separate a11y strings that say "effective nuclear charge". All templates
use `StringUtils.fillIn` with `{{placeholders}}`. Element names are in the strings files keyed by
symbol, so they translate; `StringManager.getElementsStrings()` (`src/i18n/StringManager.ts`) maps
`Object.entries(stringProperties.elements)` with typed `ReadOnlyProperty<string>` entries.
`tableDescriptionProperty` derives both tables' accessible labels and the Trends play-area
summary from their localized pattern and current endpoint element name. It observes extent,
pattern and locale changes; these descriptions live for the whole screen.

## Testing

- Unit suites (`npm test`): `Slater` (including `Pd 4d` and `d`/`f` worked examples),
  `ElementData`, `TrendSelection`, `SelectedElementModel`, `TrendAnomalies`, `TrendsModel`,
  `ShieldingModel` and `describeSelection`.
- Disposal regression (`tests/memory-leak.test.ts`): WeakRef/GC checks plus rebuild listener-count
  and disposed-`FireListener` assertions on `ShellAtomNode`.
- Browser regressions (`npm run test:browser`): `tests/browser/review-regressions.spec.ts` and
  `tests/browser/follow-up-regressions.spec.ts` (extent switching, selection cursors, Explain
  hand-off and locale updates), and `tests/browser/accessible-explanation.spec.ts` (explanation
  paragraphs and paging, announcements, d/f shielding note, Z_eff overlay).
