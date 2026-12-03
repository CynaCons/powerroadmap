import { describe, it, expect } from 'vitest';
import type { GanttDocument, Row } from '../../src/types/document';
import { applyOps } from '../../src/stores/docOps';
import { layoutDocument } from '../../src/layout/engine';
import {
  canNestUnder,
  depthMap,
  descendantIds,
  nestIndex,
  parentMap,
  sectionIds,
  visibleRowsOf,
} from '../../src/layout/rowTree';
import { dropIndex, sectionRails, hiddenRowCount } from '../../src/renderer/RowGutter';

/**
 * Sections inside sections (SRS-LAY-062 .. SRS-LAY-065).
 *
 *   prog            (section)
 *     web           (section, inside prog)
 *       ui          row
 *       api         row
 *     ops           row
 *   other           row
 */
const row = (id: string, groupId: string | null = null, collapsed?: boolean): Row => ({
  id,
  label: id,
  groupId,
  ...(collapsed === undefined ? {} : { collapsed }),
});

function tree(): Row[] {
  return [row('prog'), row('web', 'prog'), row('ui', 'web'), row('api', 'web'), row('ops', 'prog'), row('other')];
}

function doc(rows: Row[] = tree()): GanttDocument {
  return {
    schemaVersion: 1,
    title: 'Nested',
    calendar: { scale: 'week', fiscalYearStart: 1, workingDays: [1, 2, 3, 4, 5], holidays: [] },
    rows,
    tasks: [
      { id: 't-ui', rowId: 'ui', label: 'UI', start: '2026-03-02', end: '2026-03-13' },
      { id: 't-api', rowId: 'api', label: 'API', start: '2026-03-09', end: '2026-04-03' },
      { id: 't-ops', rowId: 'ops', label: 'Ops', start: '2026-02-16', end: '2026-02-27' },
      { id: 't-other', rowId: 'other', label: 'Other', start: '2026-01-05', end: '2026-01-09' },
    ],
    milestones: [{ id: 'm-ui', rowId: 'ui', label: 'Ship', date: '2026-03-13' }],
    brackets: [],
    dependencies: [{ id: 'd1', from: 't-ui', to: 't-other', type: 'finish-to-start' }],
    markers: [],
    style: { theme: 'light', preset: 'default' },
  };
}

const ids = (rows: Row[]) => rows.map((r) => r.id);

describe('the row tree (SRS-LAY-062)', () => {
  it('knows each row depth and which rows are sections', () => {
    const d = depthMap(tree());
    expect([...d.entries()]).toEqual([
      ['prog', 0], ['web', 1], ['ui', 2], ['api', 2], ['ops', 1], ['other', 0],
    ]);
    expect([...sectionIds(tree())].sort()).toEqual(['prog', 'web']);
    expect([...descendantIds(tree(), 'prog')]).toEqual(['web', 'ui', 'api', 'ops']);
  });

  it('cuts a cycle in a file rather than looping on it', () => {
    const rows = [row('a', 'b'), row('b', 'a'), row('c', 'nope')];
    const parents = parentMap(rows);
    expect(parents.size).toBe(0);
    expect(visibleRowsOf(rows).length).toBe(3);
  });

  it('refuses to put a section inside itself or its own sub-section', () => {
    expect(canNestUnder(tree(), 'prog', 'prog')).toBe(false);
    expect(canNestUnder(tree(), 'prog', 'web')).toBe(false);
    expect(canNestUnder(tree(), 'web', 'other')).toBe(true);
    expect(canNestUnder(tree(), 'web', null)).toBe(true);
  });
});

describe('collapse hides every level beneath (SRS-LAY-010, SRS-LAY-062)', () => {
  it('collapsing the outer section hides the inner section and its rows', () => {
    const rows = tree().map((r) => (r.id === 'prog' ? { ...r, collapsed: true } : r));
    expect(ids(visibleRowsOf(rows))).toEqual(['prog', 'other']);
    const layout = layoutDocument({ doc: doc(rows), viewStart: '2026-01-01', pxPerDay: 4 });
    expect(ids(layout.visibleRows)).toEqual(['prog', 'other']);
    expect(layout.tasks.map((t) => t.task.id)).toEqual(['t-other']);
  });

  it('collapsing the inner section leaves the outer one open', () => {
    const rows = tree().map((r) => (r.id === 'web' ? { ...r, collapsed: true } : r));
    expect(ids(visibleRowsOf(rows))).toEqual(['prog', 'web', 'ops', 'other']);
  });
});

describe('a section summary spans its whole subtree (SRS-LAY-063)', () => {
  it('the outer section covers the inner section\'s work', () => {
    const layout = layoutDocument({ doc: doc(), viewStart: '2026-01-01', pxPerDay: 4 });
    const byRow = new Map(layout.summaries.map((s) => [s.rowId, s]));
    expect(byRow.get('prog')).toMatchObject({ start: '2026-02-16', end: '2026-04-03' });
    expect(byRow.get('web')).toMatchObject({ start: '2026-03-02', end: '2026-04-03' });
  });
});

describe('moving and deleting carry the subtree (SRS-LAY-064)', () => {
  it('move_row takes a section with its sub-sections and their rows', () => {
    const after = applyOps(doc(), [{ op: 'move_row', id: 'web', toIndex: 2 }]);
    // rest = prog, ops, other → insert at 2 (before other)
    expect(ids(after.rows)).toEqual(['prog', 'ops', 'web', 'ui', 'api', 'other']);
  });

  it('a drag of a section lands in the index move_row speaks', () => {
    const rows = tree();
    // Dropped at the very end of the visible list.
    expect(dropIndex(rows, rows, 'web', rows.length)).toBe(3);
    // Dropped onto its own grandchild is a no-op.
    expect(dropIndex(rows, rows, 'prog', 3)).toBeNull();
  });

  it('delete_row on a section takes every row beneath it and what stands on them', () => {
    const after = applyOps(doc(), [{ op: 'delete_row', id: 'prog' }]);
    expect(ids(after.rows)).toEqual(['other']);
    expect(after.tasks.map((t) => t.id)).toEqual(['t-other']);
    expect(after.milestones).toEqual([]);
    expect(after.dependencies).toEqual([]);
  });
});

describe('the bridge cannot build a loop (SRS-LAY-065)', () => {
  it('nests a section inside another section', () => {
    const after = applyOps(doc(), [{ op: 'update_row', id: 'ops', patch: { groupId: 'web' } }]);
    expect(depthMap(after.rows).get('ops')).toBe(2);
  });

  it('refuses a section placed inside its own sub-section', () => {
    expect(() => applyOps(doc(), [{ op: 'update_row', id: 'prog', patch: { groupId: 'ui' } }])).toThrow(/cannot go inside/);
    expect(() => applyOps(doc(), [{ op: 'update_row', id: 'web', patch: { groupId: 'web' } }])).toThrow(/itself/);
  });

  it('refuses a parent that does not exist', () => {
    expect(() => applyOps(doc(), [{ op: 'update_row', id: 'ops', patch: { groupId: 'ghost' } }])).toThrow();
  });
});

describe('re-parenting puts the row at the foot of its new section', () => {
  it('lands after the target section\'s last descendant', () => {
    // Move `other` into `web`: rest = prog, web, ui, api, ops → after api = 4.
    expect(nestIndex(tree(), 'other', 'web')).toBe(4);
    // Move `other` into `prog`: after ops = 5.
    expect(nestIndex(tree(), 'other', 'prog')).toBe(5);
  });
});

describe('the row panel reads at a glance (SRS-LAY-067, SRS-LAY-068)', () => {
  it('each open section draws a rail to the foot of its last visible row', () => {
    const rows = tree();
    const vis = visibleRowsOf(rows);
    const heights = vis.map(() => 36);
    const offsets = vis.map((_, i) => i * 36);
    const rails = sectionRails(rows, vis, offsets, heights);
    expect(rails.map((r) => [r.id, r.depth])).toEqual([['prog', 0], ['web', 1]]);
    // prog runs to the foot of ops (index 4), web to the foot of api (index 3).
    expect(rails[0].y2).toBe(4 * 36 + 36 - 6);
    expect(rails[1].y2).toBe(3 * 36 + 36 - 6);
  });

  it('a collapsed section draws no rail and counts the work rows it hides', () => {
    const rows = tree().map((r) => (r.id === 'prog' ? { ...r, collapsed: true } : r));
    const vis = visibleRowsOf(rows);
    expect(sectionRails(rows, vis, vis.map((_, i) => i * 36), vis.map(() => 36))).toEqual([]);
    // ui, api, ops — the sub-section heading `web` is not a row of work.
    expect(hiddenRowCount(rows, 'prog')).toBe(3);
  });
});
