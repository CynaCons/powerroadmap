import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  nameX,
  HIDDEN_COUNT_ROOM,
  gutterWidthFor,
  truncateToGutter,
  GUTTER_W_MIN,
  GUTTER_W_MAX,
  X_GROUP,
  X_TOP,
  RIGHT_PAD,
  panelWidthFor,
  CHART_W_MIN,
} from '../../src/layout/gutterWidth';
import type { Row } from '../../src/types/document';

/**
 * SRS-LAY-050, SRS-LAY-051 — the row panel sizes itself to its own names.
 *
 * The width was `ROW_GUTTER_W_BASE = 200` whatever was in the panel, so a long
 * package name was cut off mid-word and a plan of short names spent a quarter
 * of the window on empty panel. Owner report 2026-10-29: "the left panel
 * should auto-size to its text".
 *
 * Observed red on 79ccbdb: `src/layout/gutterWidth.ts` did not exist and the
 * width was a module constant with no input, so every case below failed on
 * import.
 *
 * jsdom has no 2d canvas context, so `canvasMeasure` falls through to its
 * per-character estimate here. These cases are therefore about the *rule* —
 * longer names mean a wider panel, depth costs indent, the clamp holds — not
 * about exact pixel advances, which only a real browser can give.
 */

const row = (id: string, label: string, groupId: string | null = null, collapsed?: boolean): Row => ({
  id,
  label,
  groupId,
  ...(collapsed === undefined ? {} : { collapsed }),
});

/** A measure with a known answer, so the arithmetic is checkable. */
const flat = (text: string) => text.length * 10;
const measure = (text: string) => flat(text);

describe('the row panel measures its own names (SRS-LAY-050)', () => {
  it('grows with the longest name', () => {
    const short = gutterWidthFor([row('r1', 'Spec')], measure);
    const long = gutterWidthFor([row('r1', 'Spec'), row('r2', 'Qualification campaign')], measure);
    expect(long).toBeGreaterThan(short);
  });

  it('places a top-level name at its own indent plus padding', () => {
    // x=12 for a top-level row, 16px of right padding.
    expect(gutterWidthFor([row('r1', 'abcdefghijklmnop')], measure)).toBe(12 + 160 + 16);
  });

  it('charges a child row for its indent', () => {
    const parent = row('g1', 'Phase');
    const child = row('r1', 'abcdefghij', 'g1');
    // x=30 for a child, and 'Phase' under x=38 at bold 12 is the shorter of the two.
    expect(gutterWidthFor([parent, child], measure)).toBe(30 + 100 + 16);
  });

  it('ignores the names of rows a collapsed group is hiding', () => {
    const rows = [
      row('g1', 'Phase', null, true),
      row('r1', 'a name far longer than the header', 'g1'),
    ];
    const collapsed = gutterWidthFor(rows, measure);
    const open = gutterWidthFor([row('g1', 'Phase'), rows[1]], measure);
    expect(collapsed).toBeLessThan(open);
    // Only the header is left to measure: x=38 for a group, 'Phase' is 5
    // chars, and a collapsed section keeps room for its hidden count
    // (SRS-LAY-068).
    expect(collapsed).toBe(38 + 50 + HIDDEN_COUNT_ROOM + 16);
  });

  it('charges a nested row one more indent per level (SRS-LAY-062)', () => {
    const rows = [
      row('g1', 'A'),
      row('g2', 'B', 'g1'),
      row('r1', 'abcdefghijklmnop', 'g2'),
    ];
    // Depth 2 plain row: X_CHILD + one indent.
    expect(nameX(2, false)).toBe(30 + 16);
    expect(nameX(1, true)).toBe(38 + 16);
    expect(gutterWidthFor(rows, measure)).toBe(46 + 160 + 16);
  });

  it('never leaves the usable range, however long or short the names', () => {
    expect(gutterWidthFor([row('r1', 'x')], measure)).toBe(GUTTER_W_MIN);
    expect(gutterWidthFor([row('r1', 'y'.repeat(500))], measure)).toBe(GUTTER_W_MAX);
    expect(gutterWidthFor([], measure)).toBe(GUTTER_W_MIN);
  });

  it('agrees with the x offsets RowGutter actually draws', () => {
    // The two files used to carry the offsets separately, and this test read
    // both sources to catch them drifting apart. They share the constants now,
    // so there is nothing left to drift — what this guards is that the
    // renderer still takes them from here rather than going back to literals.
    const gutter = readFileSync('src/renderer/RowGutter.tsx', 'utf8');
    expect(gutter).toContain("from '../layout/gutterWidth'");
    expect(gutter).toContain('x={nameX(level, true)}');
    expect(gutter).toContain('x={nameX(level, false)}');
    const widths = readFileSync('src/layout/gutterWidth.ts', 'utf8');
    expect(widths).toContain('X_GROUP = 38');
    expect(widths).toContain('X_CHILD = 30');
    expect(widths).toContain('X_TOP = 12');
  });
});

describe('a name is cut to the panel it has to fit (SRS-LAY-053)', () => {
  // `measure` above is 10px a character, so the arithmetic is checkable.
  it('leaves a name that fits exactly as it is', () => {
    expect(truncateToGutter('Spec', 40, 11, false, measure)).toBe('Spec');
    expect(truncateToGutter('Spec', 1000, 11, false, measure)).toBe('Spec');
  });

  it('cuts a name that does not, and says so with an ellipsis', () => {
    const cut = truncateToGutter('Qualification', 60, 11, false, measure);
    expect(cut).toBe('Quali…');
    expect(measure(cut)).toBeLessThanOrEqual(60);
  });

  it('never returns something wider than it was given, at any width', () => {
    const name = 'Failover, retries and circuit breakers';
    for (let available = 0; available <= 400; available += 7) {
      const cut = truncateToGutter(name, available, 11, false, measure);
      expect(measure(cut), `"${cut}" at ${available}px`).toBeLessThanOrEqual(available);
    }
  });

  it('gives up rather than show a lone ellipsis-sized sliver of nothing', () => {
    expect(truncateToGutter('Qualification', 5, 11, false, measure)).toBe('');
    expect(truncateToGutter('Qualification', 0, 11, false, measure)).toBe('');
    expect(truncateToGutter('Qualification', -20, 11, false, measure)).toBe('');
  });

  it('does not cut a name in a panel sized to hold it (SRS-LAY-050)', () => {
    // The invariant the two functions share: the auto width includes the same
    // RIGHT_PAD this one keeps clear, so auto-sizing and truncation agree.
    for (const label of ['Spec', 'Qualification campaign', 'Failover, retries and circuit breakers']) {
      const width = gutterWidthFor([row('r1', label)], measure);
      expect(truncateToGutter(label, width - X_TOP - RIGHT_PAD, 11, false, measure)).toBe(label);
    }
  });

  it('holds for a group name too, at its own deeper indent', () => {
    const label = 'Platform — API and data';
    const width = gutterWidthFor([row('g1', label), row('r1', 'child', 'g1')], measure);
    expect(truncateToGutter(label, width - X_GROUP - RIGHT_PAD, 12, true, measure)).toBe(label);
  });
});

describe("a width the planner chose is not revised (SRS-LAY-051)", () => {
  it('holds the drag behind a nullable state, not behind the measured width', () => {
    // The measured width is a default, so the state has to be able to say
    // "nobody has chosen": a `number` initialised to the auto width could not
    // tell a stored 200 from a measured 200, and the panel would stop
    // following its names the first time they happened to agree.
    const chart = readFileSync('src/app/ChartArea.tsx', 'utf8');
    expect(chart).toContain('useState<number | null>');
    expect(chart).toContain('panelWidthFor(gutterW, autoGutterW, size.width)');
    // A chosen width wins over the measured one, whatever the two are.
    expect(panelWidthFor(300, 200, 1400)).toBe(300);
    expect(panelWidthFor(null, 200, 1400)).toBe(200);
  });

  it('does not store a width when no drag ever moved', () => {
    const chart = readFileSync('src/app/ChartArea.tsx', 'utf8');
    expect(chart).toContain('if (w !== null)');
  });
});

describe('the divider can be dragged to any width the window leaves (SRS-LAY-066)', () => {
  // Owner report 2026-12-09: "I can't resize freely the left side panel".
  // Observed red on c5b4bbf: a drag stopped at GUTTER_W_MAX (520px) however
  // wide the window was, and a chart narrower than 600px pinned a chosen
  // width to the 120px minimum.
  it('honours a chosen width past the measured cap', () => {
    expect(panelWidthFor(900, 200, 1400)).toBe(900);
    expect(900).toBeGreaterThan(GUTTER_W_MAX);
  });

  it('always leaves the chart its minimum room', () => {
    expect(panelWidthFor(5000, 200, 1400)).toBe(1400 - CHART_W_MIN);
  });

  it('never goes below the minimum', () => {
    expect(panelWidthFor(10, 200, 1400)).toBe(GUTTER_W_MIN);
    expect(panelWidthFor(400, 200, 200)).toBe(GUTTER_W_MIN);
  });

  it('keeps a chosen width on a narrow chart, but the auto width drops to the minimum', () => {
    expect(panelWidthFor(250, 200, 560)).toBe(250);
    expect(panelWidthFor(null, 300, 560)).toBe(GUTTER_W_MIN);
  });
});
