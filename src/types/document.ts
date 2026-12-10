export type ISODate = string;

export type TimeScale = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type DependencyType = 'finish-to-start' | 'start-to-start' | 'finish-to-finish' | 'start-to-finish';

export type LabelPlacement = 'on-bar' | 'left' | 'right' | 'above' | 'below' | 'hidden';

/**
 * A label dragged somewhere of the user's own choosing, in px from the
 * marker it belongs to. It overrides `labelPlacement`; clearing it returns
 * the label to automatic placement.
 */
export interface LabelOffset {
  dx: number;
  dy: number;
}

export type ThemeName = 'light' | 'dark' | 'print';

/**
 * How dense the vertical rules in the plot are (SRS-TAX-054).
 *
 * Deliberately not derived from `scale` or from the zoom: the owner's decision
 * on 2026-10-29 was that a planner reading days may still want to see where
 * the months break, so the granularity is theirs to state and travels with the
 * roadmap.
 */
export type GridDelimiter = 'none' | 'day' | 'week' | 'month' | 'quarter';

/** Whether the non-working-day mask is painted behind the bars (SRS-TAX-056). */
export type WeekendDisplay = 'off' | 'shaded';

/**
 * What a roadmap written before these two settings existed means by their
 * absence. Read through `gridDelimiterOf`/`weekendDisplayOf` rather than
 * inlined, so the four surfaces that need the answer cannot drift (SRS-TAX-057).
 */
export const DEFAULT_GRID_DELIMITER: GridDelimiter = 'week';
export const DEFAULT_WEEKEND_DISPLAY: WeekendDisplay = 'shaded';

export interface CalendarSettings {
  scale: TimeScale;
  fiscalYearStart: number;
  workingDays: number[];
  holidays: ISODate[];
  /** Absent in every file written before 2026-10-29; see DEFAULT_GRID_DELIMITER. */
  gridDelimiter?: GridDelimiter;
  /** Absent in every file written before 2026-10-29; see DEFAULT_WEEKEND_DISPLAY. */
  weekendDisplay?: WeekendDisplay;
}

export function gridDelimiterOf(calendar: CalendarSettings): GridDelimiter {
  return calendar.gridDelimiter ?? DEFAULT_GRID_DELIMITER;
}

export function weekendDisplayOf(calendar: CalendarSettings): WeekendDisplay {
  return calendar.weekendDisplay ?? DEFAULT_WEEKEND_DISPLAY;
}

export const GRID_DELIMITERS: readonly GridDelimiter[] = ['none', 'day', 'week', 'month', 'quarter'];
export const WEEKEND_DISPLAYS: readonly WeekendDisplay[] = ['off', 'shaded'];

export interface Row {
  id: string;
  label: string;
  groupId: string | null;
  collapsed?: boolean;
}

export interface Task {
  id: string;
  rowId: string;
  label: string;
  start: ISODate;
  end: ISODate;
  percentComplete?: number;
  color?: string;
  labelPlacement?: LabelPlacement;
  labelOffset?: LabelOffset | null;
  notes?: string;
  /** The colour of this bar's own label (SRS-ELEM-073). */
  textColor?: string;
  outline?: BarOutline;
  outlineColor?: string;
}

/**
 * Where in its grid column a dated mark sits (SRS-ELEM-070).
 *
 * `start` is the date's own point on the axis, which is what every document
 * written before this field meant and what a day-delimited grid calls the
 * column's left edge. `middle` and `end` place the mark inside the column the
 * date falls in — the week, month or quarter the grid is drawing — so a
 * release at the end of March reads as the end of March rather than as a
 * glyph straddling the boundary into April.
 */
export type DateAnchor = 'start' | 'middle' | 'end';
export const DATE_ANCHORS: readonly DateAnchor[] = ['start', 'middle', 'end'];

/**
 * The line around a task bar (SRS-ELEM-072).
 *
 * `none` is the default and what every bar looked like before the setting
 * existed. `thin` is a hairline in the bar's own ink unless an outline colour
 * says otherwise; `dashed` is the same line, broken — enough to mark a bar as
 * provisional without taking it out of the chart's colour language.
 */
export type BarOutline = 'none' | 'thin' | 'dashed';
export const BAR_OUTLINES: readonly BarOutline[] = ['none', 'thin', 'dashed'];

/**
 * A bar with no fill at all (SRS-ELEM-075).
 *
 * The owner asked for "one which has no colors, like white &mdash; typically
 * white with dashed black lines". It is a VALUE of the colour, not a fourth
 * field: a sentinel in `color` travels through save, load, copy, paste and
 * `apply_batch` with no schema change, and `fill="none"` is what SVG already
 * calls it.
 *
 * Choosing it promotes an absent outline to `dashed`, because a bar with
 * neither fill nor outline is not a style, it is a bar that disappeared.
 */
export const NO_FILL = 'none';

export function isNoFill(color: string | undefined | null): boolean {
  return color === NO_FILL;
}

/**
 * The rule drawn between rows (SRS-LAY-061).
 *
 * It used to be one hardcoded hairline above each group header. The owner
 * asked to configure it: a line whose width is theirs to pick, or a dashed or
 * dotted one. `solid` at width 1 over groups is exactly what the chart drew
 * before the setting existed, so a file written without it looks unchanged.
 */
export type RowSeparator = 'none' | 'solid' | 'dashed' | 'dotted';
export const ROW_SEPARATORS: readonly RowSeparator[] = ['none', 'solid', 'dashed', 'dotted'];

/** Whether the rule lands between every row or only between groups. */
export type RowSeparatorScope = 'groups' | 'all';
export const ROW_SEPARATOR_SCOPES: readonly RowSeparatorScope[] = ['groups', 'all'];

export const DEFAULT_ROW_SEPARATOR: RowSeparator = 'solid';
export const DEFAULT_ROW_SEPARATOR_WIDTH = 1;
export const DEFAULT_ROW_SEPARATOR_SCOPE: RowSeparatorScope = 'groups';
/** Widths the picker offers. A rule heavier than this competes with the bars. */
export const ROW_SEPARATOR_WIDTHS: readonly number[] = [1, 2, 3, 4];

/**
 * How large the names in the row panel are drawn (SRS-LAY-070).
 *
 * The panel drew a work package at 11px in a secondary grey, and the owner
 * could not read it: "the visibility is a bit low for the tasks item in the
 * left ... it's very small" (owner report 2026-12-10). The size is a property
 * of the document, like the separator, so a plan printed or exported reads the
 * way its author set it.
 */
export type RowTextSize = 'small' | 'medium' | 'large';
export const ROW_TEXT_SIZES: readonly RowTextSize[] = ['small', 'medium', 'large'];
/** Absent means medium. Small is what every chart drew before 2026-12-10. */
export const DEFAULT_ROW_TEXT_SIZE: RowTextSize = 'medium';

/** Font px for a work package and for a section heading, per size. */
const ROW_TEXT_PX: Record<RowTextSize, { item: number; section: number }> = {
  small: { item: 11, section: 12 },
  medium: { item: 13, section: 14 },
  large: { item: 15, section: 16 },
};

export function rowTextSizeOf(style: { rowTextSize?: RowTextSize } | undefined): RowTextSize {
  const v = style?.rowTextSize;
  return v && v in ROW_TEXT_PX ? v : DEFAULT_ROW_TEXT_SIZE;
}

export function rowFontPx(size: RowTextSize, isSection: boolean): number {
  const px = ROW_TEXT_PX[size] ?? ROW_TEXT_PX[DEFAULT_ROW_TEXT_SIZE];
  return isSection ? px.section : px.item;
}

export interface Milestone {
  id: string;
  rowId: string;
  label: string;
  date: ISODate;
  anchor?: DateAnchor;
  textColor?: string;
  labelPlacement?: LabelPlacement;
  labelOffset?: LabelOffset | null;
  color?: string;
}

export interface Bracket {
  id: string;
  label: string;
  start: ISODate;
  end: ISODate;
  rowIds: string[];
  color?: string;
}

export interface Dependency {
  id: string;
  from: string;
  to: string;
  type: DependencyType;
}

export type MarkerType = 'today' | 'deadline' | 'note';

export interface Marker {
  id: string;
  type: MarkerType;
  label: string;
  date: ISODate;
  anchor?: DateAnchor;
  color?: string;
}

export interface StyleSettings {
  theme: ThemeName;
  preset: string;
  /** Absent in every file written before 2026-11-04; see DEFAULT_ROW_SEPARATOR. */
  rowSeparator?: RowSeparator;
  /** In px. Absent means DEFAULT_ROW_SEPARATOR_WIDTH. */
  rowSeparatorWidth?: number;
  /** Absent means DEFAULT_ROW_SEPARATOR_SCOPE, which is what the chart drew before. */
  rowSeparatorScope?: RowSeparatorScope;
  /** Absent means DEFAULT_ROW_TEXT_SIZE (SRS-LAY-070). */
  rowTextSize?: RowTextSize;
  /**
   * Let bars that cover the same dates share one band instead of stacking
   * into lanes — think-cell's overlap (SRS-LAY-024).
   *
   * Absent means off, which is what every document written before this
   * setting existed implies, so the field is optional and old files load.
   */
  allowOverlap?: boolean;
}

/**
 * What a roadmap written before the separator settings existed means by their
 * absence (SRS-LAY-061). Read through these rather than inlining `??`, for the
 * same reason `gridDelimiterOf` exists.
 */
export function rowSeparatorOf(style: StyleSettings | undefined): RowSeparator {
  return style?.rowSeparator ?? DEFAULT_ROW_SEPARATOR;
}

export function rowSeparatorWidthOf(style: StyleSettings | undefined): number {
  const w = style?.rowSeparatorWidth ?? DEFAULT_ROW_SEPARATOR_WIDTH;
  // A width off the end of the picker would still have to draw something
  // sensible: a file can carry any number, and 0 is "none" said twice.
  return Math.max(1, Math.min(4, Math.round(w)));
}

export function rowSeparatorScopeOf(style: StyleSettings | undefined): RowSeparatorScope {
  return style?.rowSeparatorScope ?? DEFAULT_ROW_SEPARATOR_SCOPE;
}

export interface Viewport {
  startDate: ISODate;
  endDate: ISODate;
  pxPerDay: number;
}

export interface BaselineSnapshot {
  capturedAt: ISODate;
  tasks: Array<Pick<Task, 'id' | 'start' | 'end'>>;
}

export interface GanttDocument {
  schemaVersion: 1;
  title: string;
  calendar: CalendarSettings;
  rows: Row[];
  tasks: Task[];
  milestones: Milestone[];
  brackets: Bracket[];
  dependencies: Dependency[];
  markers: Marker[];
  style: StyleSettings;
  baseline?: BaselineSnapshot;
}
