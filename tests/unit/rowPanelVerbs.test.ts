import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyOps, applyOp, canIndentRow, canOutdentRow } from '../../src/stores/docOps';
import { planAddRow, planAddSection, planIndent, planOutdent, planMove, selectedRowIds } from '../../src/app/rowActions';
import { depthMap } from '../../src/layout/rowTree';
import type { GanttDocument, Row } from '../../src/types/document';

/**
 * The row panel toolbar's verbs, and the operations that make them agent
 * verbs too (SRS-EDIT-092, SRS-ABR-080..083).
 *
 * Owner, 2026-12-14: "every interaction that can be done by the user should
 * also be doable by MCP ... on the left panel at the top, we probably need a
 * few buttons ... to add a new row, add a new section, indent, outdent".
 */

const doc = (rows: Row[]): GanttDocument =>
  ({
    schemaVersion: 1,
    title: 'T',
    calendar: { scale: 'month', fiscalYearStart: 1, workingDays: [1, 2, 3, 4, 5], holidays: [] },
    rows,
    tasks: [],
    milestones: [],
    brackets: [],
    dependencies: [],
    markers: [],
    style: { theme: 'light', preset: 'default' },
  }) as unknown as GanttDocument;

const flat = () => doc([
  { id: 'a', label: 'A', groupId: null },
  { id: 'b', label: 'B', groupId: null },
  { id: 'c', label: 'C', groupId: null },
  { id: 'd', label: 'D', groupId: null },
]);

const shape = (d: GanttDocument) => {
  const depth = depthMap(d.rows);
  return d.rows.map((r) => `${'.'.repeat(depth.get(r.id) ?? 0)}${r.id}`).join(' ');
};

describe('indent_row and outdent_row (SRS-ABR-082)', () => {
  it('indent puts a row inside the row above it at its level', () => {
    const next = applyOp(flat(), { op: 'indent_row', id: 'b' });
    expect(shape(next)).toBe('a .b c d');
  });

  it('indenting the next row joins the same section, not the row above it', () => {
    let d = applyOp(flat(), { op: 'indent_row', id: 'b' });
    d = applyOp(d, { op: 'indent_row', id: 'c' });
    expect(shape(d)).toBe('a .b .c d');
  });

  it('the first row at its level cannot be indented, and says why', () => {
    expect(() => applyOp(flat(), { op: 'indent_row', id: 'a' })).toThrow(/no row above/);
    expect(canIndentRow(flat().rows, 'a')).toBe(false);
    expect(canIndentRow(flat().rows, 'b')).toBe(true);
  });

  it('outdent lands the row just after the section it leaves, siblings below stay in', () => {
    let d = applyOps(flat(), [
      { op: 'indent_row', id: 'b' },
      { op: 'indent_row', id: 'c' },
      { op: 'outdent_row', id: 'b' },
    ]);
    expect(shape(d)).toBe('a .c b d');
    expect(() => applyOp(d, { op: 'outdent_row', id: 'a' })).toThrow(/not inside a section/);
    expect(canOutdentRow(d.rows, 'c')).toBe(true);
    d = applyOp(d, { op: 'outdent_row', id: 'c' });
    expect(shape(d)).toBe('a c b d');
  });

  it('a section indents with everything inside it', () => {
    const d = applyOps(flat(), [
      { op: 'indent_row', id: 'c' }, // c under b
      { op: 'indent_row', id: 'b' }, // b (with c) under a
    ]);
    expect(shape(d)).toBe('a .b ..c d');
  });

  it('opens a folded section that a row is indented into', () => {
    const d0 = flat();
    d0.rows[0] = { ...d0.rows[0], collapsed: true };
    const d = applyOp(d0, { op: 'indent_row', id: 'b' });
    expect(d.rows.find((r) => r.id === 'a')?.collapsed).toBe(false);
  });
});

describe('add_section (SRS-ABR-083)', () => {
  it('wraps rows that share a parent, in the place of the first', () => {
    const d = applyOp(flat(), { op: 'add_section', section: { id: 's', label: 'S' }, rowIds: ['c', 'b'] });
    expect(shape(d)).toBe('a s .b .c d');
    expect(d.rows.find((r) => r.id === 's')?.label).toBe('S');
  });

  it('refuses rows from different sections', () => {
    const d = applyOp(flat(), { op: 'indent_row', id: 'b' });
    expect(() => applyOp(d, { op: 'add_section', section: { id: 's', label: 'S' }, rowIds: ['b', 'c'] })).toThrow(/same section/);
  });

  it('without rows, makes a section holding one new row', () => {
    const d = applyOp(flat(), { op: 'add_section', section: { id: 's', label: 'S' }, child: { id: 'n', label: 'N' }, index: 1 });
    expect(shape(d)).toBe('a s .n b c d');
  });

  it('needs either rows to wrap or a child', () => {
    expect(() => applyOp(flat(), { op: 'add_section', section: { id: 's', label: 'S' } })).toThrow(/child/);
  });
});

describe('add_row index and set_row_separator (SRS-ABR-080, SRS-ABR-081)', () => {
  it('places a row by index', () => {
    const d = applyOp(flat(), { op: 'add_row', row: { id: 'x', label: 'X', groupId: null }, index: 2 });
    expect(d.rows.map((r) => r.id).join('')).toBe('abxcd');
  });

  it('refuses a row in a section that does not exist', () => {
    expect(() => applyOp(flat(), { op: 'add_row', row: { id: 'x', label: 'X', groupId: 'nope' } })).toThrow(/does not exist/);
  });

  it('sets the row rule, and only to values the panel offers', () => {
    const d = applyOp(flat(), { op: 'set_row_separator', separator: 'dashed', width: 2, scope: 'all' });
    expect(d.style.rowSeparator).toBe('dashed');
    expect(d.style.rowSeparatorWidth).toBe(2);
    expect(d.style.rowSeparatorScope).toBe('all');
    expect(() => applyOp(flat(), { op: 'set_row_separator', width: 9 })).toThrow();
    expect(() => applyOp(flat(), { op: 'set_row_separator', separator: 'wavy' as never })).toThrow();
  });
});

describe('the toolbar plans only operations an agent can send (SRS-EDIT-092)', () => {
  it('add row goes below the selected row, in its section', () => {
    const d = applyOp(flat(), { op: 'indent_row', id: 'b' });
    const next = applyOps(d, planAddRow(d, 'b', 'n'));
    expect(shape(next)).toBe('a .b .n c d');
  });

  it('add row on a section goes in as its first entry', () => {
    const d = applyOp(flat(), { op: 'indent_row', id: 'b' });
    const next = applyOps(d, planAddRow(d, 'a', 'n'));
    expect(shape(next)).toBe('a .n .b c d');
  });

  it('add section wraps the selection, or adds one after the selected row', () => {
    expect(shape(applyOps(flat(), planAddSection(flat(), ['b', 'c'], { section: 's', child: 'n' })))).toBe('a s .b .c d');
    const d = applyOp(flat(), { op: 'indent_row', id: 'b' });
    expect(shape(applyOps(d, planAddSection(d, ['a', 'c'], { section: 's', child: 'n' })))).toBe('s .a ..b .c d');
    // Rows from different sections cannot be wrapped: a new section follows the last one.
    expect(shape(applyOps(d, planAddSection(d, ['b', 'c'], { section: 's', child: 'n' })))).toBe('a .b c s .n d');
    expect(shape(applyOps(flat(), planAddSection(flat(), [], { section: 's', child: 'n' })))).toBe('a b c d s .n');
  });

  it('indent and outdent skip rows they cannot move rather than failing the batch', () => {
    expect(planIndent(flat(), ['a', 'b']).length).toBe(1);
    expect(shape(applyOps(flat(), planIndent(flat(), ['b', 'c'])))).toBe('a .b .c d');
    const d = applyOps(flat(), planIndent(flat(), ['b', 'c']));
    expect(shape(applyOps(d, planOutdent(d, ['b', 'c'])))).toBe('a b c d');
  });

  it('move up and down swap with a sibling and never leave the section', () => {
    const d = applyOps(flat(), planIndent(flat(), ['b', 'c'])); // a .b .c d
    expect(shape(applyOps(d, planMove(d, ['c'], -1)))).toBe('a .c .b d');
    expect(planMove(d, ['b'], -1)).toEqual([]);
    expect(planMove(d, ['c'], 1)).toEqual([]);
    expect(shape(applyOps(d, planMove(d, ['a'], 1)))).toBe('d a .b .c');
    expect(shape(applyOps(d, planMove(d, ['d'], -1)))).toBe('d a .b .c');
  });

  it('a row inside a selected section is not moved twice', () => {
    const d = applyOps(flat(), planIndent(flat(), ['b']));
    expect(selectedRowIds(d, [{ kind: 'row', id: 'a' }, { kind: 'row', id: 'b' }, { kind: 'task', id: 't' }])).toEqual(['a']);
  });

  it('commits through applyBatch, with no private path to the document', () => {
    const src = readFileSync('src/app/rowActions.ts', 'utf8');
    expect(src).toContain("applyBatch(ops, 'user')");
    expect(src).not.toMatch(/\.(addRow|moveRow|updateRow)\(/);
  });
});
