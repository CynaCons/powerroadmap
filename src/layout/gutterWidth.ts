import { DEFAULT_ROW_TEXT_SIZE, rowFontPx, type Row, type RowTextSize } from '../types/document';
import { depthMap, sectionIds, visibleRowsOf } from './rowTree';

/**
 * How wide the row list wants to be, from the names actually in it
 * (SRS-LAY-050, SRS-LAY-051).
 *
 * The owner's complaint was "the left panel should auto-size to its text": a
 * fixed 200px truncated long package names and wasted half the panel on short
 * ones. The width here is a *default*, not a clamp — the moment the divider is
 * dragged the planner's number wins and this is never consulted again.
 *
 * The offsets below mirror `RowGutter`'s own `x` values rather than deriving
 * them: the two have to agree, and a shared constant in a third file would
 * have to be imported by the renderer purely to satisfy this measurement.
 * They are asserted together in tests/unit/gutterWidth.test.ts.
 */

/** Where each kind of name starts, matching RowGutter's text `x`. */
export const X_GROUP = 38;
export const X_CHILD = 30;
export const X_TOP = 12;
/** How far each further level of nesting steps in (SRS-LAY-062). */
export const X_INDENT = 16;

/**
 * Where a row's name starts. Depth 0 and 1 are exactly the offsets the gutter
 * drew before sections could nest, so a one-level plan is unchanged; each level
 * deeper steps one indent further in. A section's spine and chevron move with
 * its name by `levelShift`.
 */
export function levelShift(depth: number, isGroup: boolean): number {
  return isGroup ? depth * X_INDENT : Math.max(0, depth - 1) * X_INDENT;
}

export function nameX(depth: number, isGroup: boolean): number {
  const base = isGroup ? X_GROUP : depth > 0 ? X_CHILD : X_TOP;
  return base + levelShift(depth, isGroup);
}

/**
 * Room kept after a collapsed section's name for the count of rows it hides
 * (SRS-LAY-068), so the auto-width never cuts a name to fit its own count.
 */
export function hiddenCountRoom(size: RowTextSize = DEFAULT_ROW_TEXT_SIZE): number {
  // 48px held "12 rows" at 11px; the count is drawn at the item size.
  return Math.ceil((48 * rowFontPx(size, false)) / 11);
}
export const HIDDEN_COUNT_ROOM = hiddenCountRoom();

/** Clear space between the longest name and the divider. */
export const RIGHT_PAD = 16;

export const GUTTER_W_MIN = 120;
export const GUTTER_W_MAX = 520;

/** Measures one name as the chart will actually draw it. */
export type MeasureText = (text: string, fontPx: number, bold: boolean) => number;

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";

// Cached across calls: creating a canvas per keystroke of a rename is wasteful,
// and `undefined` here means "not tried yet" while `null` means "no 2d context
// in this host" — jsdom under vitest is the second case, and a width that
// silently became 0 there would make every test agree with every bug.
let ctx: CanvasRenderingContext2D | null | undefined;

export const canvasMeasure: MeasureText = (text, fontPx, bold) => {
  if (ctx === undefined) {
    try {
      ctx = document.createElement('canvas').getContext('2d');
    } catch {
      ctx = null;
    }
  }
  if (!ctx) {
    // 0.55em per character is the mean advance of this stack over mixed-case
    // Latin text. Wrong for "WWWW" and for "iiii", but it only has to keep a
    // contextless host inside the clamp.
    return text.length * fontPx * 0.55;
  }
  ctx.font = `${bold ? 600 : 400} ${fontPx}px ${FONT_STACK}`;
  return ctx.measureText(text).width;
};

export function gutterWidthFor(
  rows: Row[],
  measure: MeasureText = canvasMeasure,
  size: RowTextSize = DEFAULT_ROW_TEXT_SIZE,
): number {
  // The same visibility filter the layout engine applies. Computing it from
  // `doc.rows` instead of reading `layout.visibleRows` is deliberate: the
  // layout depends on the chart width, which depends on the gutter width, so
  // taking the rows from the layout would close a cycle.
  const visible = visibleRowsOf(rows);
  const hasChildren = sectionIds(rows);
  const depth = depthMap(rows);

  let widest = 0;
  for (const row of visible) {
    const group = hasChildren.has(row.id);
    const x = nameX(depth.get(row.id) ?? 0, group);
    const font = rowFontPx(size, group);
    const room = group && row.collapsed ? hiddenCountRoom(size) : 0;
    widest = Math.max(widest, x + measure(row.label, font, group) + room + RIGHT_PAD);
  }

  return Math.max(GUTTER_W_MIN, Math.min(GUTTER_W_MAX, Math.ceil(widest)));
}

/**
 * The name as it can actually be drawn in `available` px, with an ellipsis
 * when it has to be cut (SRS-LAY-053).
 *
 * The gutter is not always as wide as its names want: it is clamped to
 * `GUTTER_W_MIN` on a narrow window, and the divider can be dragged anywhere.
 * `RowGutter` drew the full name regardless, with nothing clipping it, so on a
 * 390px phone 28 of 39 names ran out of the gutter and across the plot — one
 * of them 97px into the bars it was supposed to label (post-release report,
 * v2.34.1).
 *
 * Measured with the same function and the same `RIGHT_PAD` as the auto-width
 * above, which gives the pair an invariant worth having: a gutter sized to its
 * own names never truncates. Text is only ever cut because the gutter is
 * narrower than the names asked for.
 */
export function truncateToGutter(
  text: string,
  available: number,
  fontPx: number,
  bold: boolean,
  measure: MeasureText = canvasMeasure,
): string {
  if (available <= 0) return '';
  if (measure(text, fontPx, bold) <= available) return text;

  const ellipsis = '…';
  if (measure(ellipsis, fontPx, bold) > available) return '';

  // Longest prefix that still fits with the ellipsis on it.
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(text.slice(0, mid).trimEnd() + ellipsis, fontPx, bold) <= available) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? ellipsis : text.slice(0, lo).trimEnd() + ellipsis;
}

/**
 * Plot width the row panel always leaves free, so a divider dragged to the far
 * right still leaves a chart to look at (SRS-LAY-066).
 */
export const CHART_W_MIN = 160;

/**
 * The row panel's drawn width. A width the planner chose is honoured anywhere
 * between `GUTTER_W_MIN` and the room the window leaves after `CHART_W_MIN`;
 * `GUTTER_W_MAX` only caps the measured (auto) width, never a drag
 * (SRS-LAY-066). With no choice made, a narrow window (under 600px) gets the
 * minimum so the chart keeps room to be a chart.
 */
export function panelWidthFor(chosen: number | null, auto: number, containerW: number): number {
  const room = Math.max(GUTTER_W_MIN, containerW - CHART_W_MIN);
  if (chosen !== null) return Math.max(GUTTER_W_MIN, Math.min(chosen, room));
  if (containerW < 600) return GUTTER_W_MIN;
  return Math.min(auto, Math.max(GUTTER_W_MIN, containerW - 320));
}
