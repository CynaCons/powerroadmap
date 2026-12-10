import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gutterWidthFor, hiddenCountRoom, HIDDEN_COUNT_ROOM } from '../../src/layout/gutterWidth';
import { applyOp, type DocOp } from '../../src/stores/docOps';
import { validateDocument } from '../../src/persistence/schema';
import {
  DEFAULT_ROW_TEXT_SIZE,
  rowFontPx,
  rowTextSizeOf,
  type GanttDocument,
  type Row,
} from '../../src/types/document';

/**
 * Owner report 2026-12-10: "the visibility is a bit low for the tasks item in
 * the left ... it's very small, background color and stuff ... maybe just the
 * option to increase the police". A work package name was 11px in
 * --color-text-soft. SRS-LAY-070 (a size the planner picks, default larger)
 * and SRS-THEME-010 (its own near-ink colour in every theme).
 */

const CSS = readFileSync('src/styles/global.css', 'utf8');

function block(selector: string): string {
  const i = CSS.indexOf(`\n${selector} {`);
  expect(i, `no ${selector} block`).toBeGreaterThan(-1);
  return CSS.slice(CSS.indexOf('{', i), CSS.indexOf('\n}', i));
}
function tok(b: string, name: string): string {
  const m = b.match(new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})`));
  expect(m, `${name} missing`).not.toBeNull();
  return m![1];
}
function lum(h: string): number {
  const n = parseInt(h.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('SRS-THEME-010: a work package name reads in every theme', () => {
  for (const sel of [':root', "[data-theme='light']", "[data-theme='dark']", "[data-theme='print']"]) {
    it(`${sel}: at least 10:1 on the sheet, and darker-than-secondary`, () => {
      const b = block(sel);
      const row = tok(b, '--color-row-text');
      const bg = tok(b, '--color-bg');
      expect(contrast(row, bg)).toBeGreaterThanOrEqual(10);
      // It must beat the grey it replaced, or nothing changed.
      expect(contrast(row, bg)).toBeGreaterThan(contrast(tok(b, '--color-text-soft'), bg));
    });
  }

  it('the row panel draws work packages in that token', () => {
    const src = readFileSync('src/renderer/RowGutter.tsx', 'utf8');
    expect(src).toContain('fill="var(--color-row-text)"');
  });
});

const row = (id: string, label: string, groupId: string | null = null, collapsed?: boolean): Row => ({
  id,
  label,
  groupId,
  ...(collapsed === undefined ? {} : { collapsed }),
});

describe('SRS-LAY-070: the row panel text size', () => {
  it('defaults to medium, larger than the 11px every chart drew before', () => {
    expect(DEFAULT_ROW_TEXT_SIZE).toBe('medium');
    expect(rowTextSizeOf(undefined)).toBe('medium');
    expect(rowFontPx('small', false)).toBe(11);
    expect(rowFontPx('small', true)).toBe(12);
    expect(rowFontPx('medium', false)).toBeGreaterThan(11);
    expect(rowFontPx('large', false)).toBeGreaterThan(rowFontPx('medium', false));
    // A section heading stays larger than the rows under it at every size.
    for (const s of ['small', 'medium', 'large'] as const) {
      expect(rowFontPx(s, true)).toBeGreaterThan(rowFontPx(s, false));
    }
  });

  it('reads an unknown size as the default rather than breaking', () => {
    expect(rowTextSizeOf({ rowTextSize: 'huge' as never })).toBe('medium');
  });

  it('measures names at the chosen size, so a larger size widens the panel', () => {
    const measure = (t: string, px: number) => t.length * px * 0.5;
    const rows = [row('r1', 'Stakeholder requirements')];
    const small = gutterWidthFor(rows, measure, 'small');
    const large = gutterWidthFor(rows, measure, 'large');
    expect(large).toBeGreaterThan(small);
    expect(small).toBe(Math.ceil(12 + 24 * 11 * 0.5 + 16));
  });

  it('keeps room for a collapsed section count in proportion to the size', () => {
    expect(hiddenCountRoom('small')).toBe(48);
    expect(hiddenCountRoom('large')).toBeGreaterThan(hiddenCountRoom('medium'));
    expect(HIDDEN_COUNT_ROOM).toBe(hiddenCountRoom(DEFAULT_ROW_TEXT_SIZE));
  });

  const doc = (): GanttDocument =>
    ({
      schemaVersion: 1,
      title: 'T',
      calendar: { scale: 'month', fiscalYearStart: 1, workingDays: [1, 2, 3, 4, 5], holidays: [] },
      rows: [],
      tasks: [],
      milestones: [],
      brackets: [],
      dependencies: [],
      markers: [],
      style: { theme: 'light', preset: 'default' },
    }) as unknown as GanttDocument;

  it('is an operation an agent can send, and refuses a size that does not exist', () => {
    expect(applyOp(doc(), { op: 'set_row_text_size', size: 'large' }).style.rowTextSize).toBe('large');
    expect(() => applyOp(doc(), { op: 'set_row_text_size', size: 'huge' } as unknown as DocOp)).toThrow(
      /rowTextSize must be one of/,
    );
  });

  it('round-trips through the file reader, and old files without it still load', () => {
    const d = applyOp(doc(), { op: 'set_row_text_size', size: 'small' });
    expect(validateDocument(JSON.parse(JSON.stringify(d))).style.rowTextSize).toBe('small');
    expect(validateDocument(JSON.parse(JSON.stringify(doc()))).style.rowTextSize).toBeUndefined();
  });
});
