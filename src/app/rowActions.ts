/**
 * The row panel's verbs (SRS-EDIT-092): add a row, add a section, indent,
 * outdent, move up, move down.
 *
 * Each one is a list of document operations — the same `DocOp`s an agent sends
 * through `apply_batch` — applied as one undo frame. That is the parity the
 * owner asked for on 2026-12-14 ("every interaction that can be done by the
 * user should also be doable by MCP") made structural: the toolbar has no
 * private path to the document, so there is nothing it can do that an agent
 * cannot say in the same words.
 *
 * Pure planners (`planX`) are exported for the unit suite; the `run` wrappers
 * read the stores and commit.
 */

import type { GanttDocument } from '../types/document';
import { applyOp, rowAboveAtSameLevel, type DocOp } from '../stores/docOps';
import { parentMap, subtreeIds } from '../layout/rowTree';
import { useDocumentStore } from '../stores/documentStore';
import { useSelectionStore, type Selectable } from '../stores/selectionStore';
import { useViewportStore } from '../stores/viewportStore';
import { notify } from '../stores/noticeStore';
import { newId } from '../utils/ids';

/** The selected rows, in plan order, minus any inside another selected row. */
export function selectedRowIds(doc: GanttDocument, selection: readonly Selectable[]): string[] {
  const picked = new Set(selection.filter((s) => s.kind === 'row').map((s) => s.id));
  if (picked.size === 0) return [];
  const parents = parentMap(doc.rows);
  const covered = (id: string): boolean => {
    let cur = parents.get(id);
    while (cur) {
      if (picked.has(cur)) return true;
      cur = parents.get(cur);
    }
    return false;
  };
  return doc.rows.filter((r) => picked.has(r.id) && !covered(r.id)).map((r) => r.id);
}

/** Keep the ops that apply in sequence; drop the ones that would throw. */
function feasible(doc: GanttDocument, ops: DocOp[]): DocOp[] {
  const kept: DocOp[] = [];
  let draft = doc;
  for (const op of ops) {
    try {
      draft = applyOp(draft, op);
      kept.push(op);
    } catch {
      /* not applicable to this row: skipped, as a disabled button would be */
    }
  }
  return kept;
}

/**
 * A new row below the selected one, in its section. On a section, the row goes
 * in as its first entry, as the row menu's "Add row below" does.
 */
export function planAddRow(doc: GanttDocument, anchorId: string | null, id: string): DocOp[] {
  const anchorAt = anchorId ? doc.rows.findIndex((r) => r.id === anchorId) : -1;
  if (anchorAt < 0) return [{ op: 'add_row', row: { id, label: 'New row', groupId: null } }];
  const anchor = doc.rows[anchorAt];
  const isSection = [...parentMap(doc.rows).values()].includes(anchor.id);
  if (isSection) {
    return [{ op: 'add_row', row: { id, label: 'New row', groupId: anchor.id }, index: anchorAt + 1 }];
  }
  return [{ op: 'add_row', row: { id, label: 'New row', groupId: anchor.groupId ?? null }, index: anchorAt + 1 }];
}

/**
 * Wrap the selected rows in a section when they share one; otherwise a new
 * section holding one new row, after the selected row's subtree at its level,
 * or at the foot of the plan with nothing selected.
 */
export function planAddSection(
  doc: GanttDocument,
  rowIds: string[],
  ids: { section: string; child: string },
): DocOp[] {
  const section = { id: ids.section, label: 'New section' };
  if (rowIds.length > 0) {
    const parents = parentMap(doc.rows);
    const p = (id: string) => parents.get(id) ?? null;
    if (rowIds.every((id) => p(id) === p(rowIds[0]))) {
      return [{ op: 'add_section', section, rowIds }];
    }
  }
  const anchor = rowIds[rowIds.length - 1];
  if (anchor) {
    const parent = parentMap(doc.rows).get(anchor) ?? null;
    const own = subtreeIds(doc.rows, anchor);
    let last = -1;
    doc.rows.forEach((r, i) => { if (own.has(r.id)) last = i; });
    return [{ op: 'add_section', section, child: { id: ids.child, label: 'New row' }, parentId: parent, index: last + 1 }];
  }
  return [{ op: 'add_section', section, child: { id: ids.child, label: 'New row' } }];
}

export function planIndent(doc: GanttDocument, rowIds: string[]): DocOp[] {
  // Top to bottom, so a run of siblings nests under the row above the run.
  return feasible(doc, rowIds.map((id) => ({ op: 'indent_row', id }) as DocOp));
}

export function planOutdent(doc: GanttDocument, rowIds: string[]): DocOp[] {
  // Bottom to top, so a run of siblings keeps its order after the section.
  return feasible(doc, [...rowIds].reverse().map((id) => ({ op: 'outdent_row', id }) as DocOp));
}

/** The nearest row after `id`'s subtree with the same parent, or null. */
function siblingBelow(doc: GanttDocument, id: string): string | null {
  const parents = parentMap(doc.rows);
  const mine = parents.get(id) ?? null;
  const own = subtreeIds(doc.rows, id);
  let last = -1;
  doc.rows.forEach((r, i) => { if (own.has(r.id)) last = i; });
  for (let i = last + 1; i < doc.rows.length; i++) {
    const p = parents.get(doc.rows[i].id) ?? null;
    if (p === mine) return doc.rows[i].id;
    // Climbed out of the parent: nothing below at this level.
    if (mine !== null && !subtreeIds(doc.rows, mine).has(doc.rows[i].id)) return null;
  }
  return null;
}

/**
 * Swap with the sibling above or below, subtree and all, never leaving the
 * section. `move_row` speaks indices into the rows that remain once the moving
 * subtree is lifted out.
 */
export function planMove(doc: GanttDocument, rowIds: string[], dir: -1 | 1): DocOp[] {
  const ordered = dir === -1 ? rowIds : [...rowIds].reverse();
  const ops: DocOp[] = [];
  let draft = doc;
  for (const id of ordered) {
    const other = dir === -1 ? rowAboveAtSameLevel(draft.rows, id) : siblingBelow(draft, id);
    if (!other || rowIds.includes(other)) continue;
    const moving = subtreeIds(draft.rows, id);
    const rest = draft.rows.filter((r) => !moving.has(r.id));
    const otherAt = rest.findIndex((r) => r.id === other);
    const to = dir === -1 ? otherAt : otherAt + subtreeIds(rest, other).size;
    const op: DocOp = { op: 'move_row', id, toIndex: to };
    draft = applyOp(draft, op);
    ops.push(op);
  }
  return ops;
}

/* ------------------------------------------------------------------ */
/* Commit                                                              */
/* ------------------------------------------------------------------ */

function commit(ops: DocOp[]): boolean {
  if (ops.length === 0) return false;
  try {
    useDocumentStore.getState().applyBatch(ops, 'user');
    return true;
  } catch (err) {
    notify(err instanceof Error ? err.message : String(err), 'fail');
    return false;
  }
}

function current() {
  const doc = useDocumentStore.getState().doc;
  const rows = selectedRowIds(doc, useSelectionStore.getState().items);
  return { doc, rows };
}

function land(id: string): void {
  useSelectionStore.getState().setSelection([{ kind: 'row', id }]);
  useViewportStore.getState().reveal(id);
}

export const rowActions = {
  addRow(): void {
    const { doc, rows } = current();
    const id = newId('row');
    if (commit(planAddRow(doc, rows[rows.length - 1] ?? null, id))) land(id);
  },
  addSection(): void {
    const { doc, rows } = current();
    const ids = { section: newId('row'), child: newId('row') };
    const ops = planAddSection(doc, rows, ids);
    if (commit(ops)) land(ids.section);
  },
  indent(): void {
    const { doc, rows } = current();
    commit(planIndent(doc, rows));
  },
  outdent(): void {
    const { doc, rows } = current();
    commit(planOutdent(doc, rows));
  },
  moveUp(): void {
    const { doc, rows } = current();
    commit(planMove(doc, rows, -1));
  },
  moveDown(): void {
    const { doc, rows } = current();
    commit(planMove(doc, rows, 1));
  },
};

/** Which verbs would do something right now, for the toolbar's disabled states. */
export function rowActionAvailability(doc: GanttDocument, selection: readonly Selectable[]) {
  const rows = selectedRowIds(doc, selection);
  return {
    hasRows: rows.length > 0,
    indent: planIndent(doc, rows).length > 0,
    outdent: planOutdent(doc, rows).length > 0,
    up: planMove(doc, rows, -1).length > 0,
    down: planMove(doc, rows, 1).length > 0,
  };
}
