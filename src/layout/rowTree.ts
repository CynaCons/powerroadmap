import type { Row } from '../types/document';

/**
 * The row list read as a tree (SRS-LAY-062).
 *
 * A row names its parent with `groupId`, and a parent is simply a row that
 * other rows name. Until v2.38.0 every reader assumed the tree was one level
 * deep: collapse looked at the direct parent only, the gutter had one indent
 * for "inside a section", and a section summary read its direct children. So a
 * section placed inside another section half-worked — collapsing the outer one
 * left the inner one's rows on screen. These helpers are the one place the
 * hierarchy is walked, so every surface agrees on it at any depth.
 *
 * A file can carry anything, so each walk is guarded: a `groupId` that names
 * no row is treated as top level, and a cycle is cut where it closes rather
 * than looping. Neither can be produced through the app or the bridge.
 */

/** Each row's parent, keeping only links that are real and acyclic. */
export function parentMap(rows: Row[]): Map<string, string> {
  const ids = new Set(rows.map((r) => r.id));
  const raw = new Map<string, string>();
  for (const r of rows) if (r.groupId && r.groupId !== r.id && ids.has(r.groupId)) raw.set(r.id, r.groupId);
  const out = new Map<string, string>();
  for (const r of rows) {
    const p = raw.get(r.id);
    if (!p) continue;
    // Walk up from the parent; if we come back to this row the link closes a
    // cycle and is dropped.
    const seen = new Set<string>([r.id]);
    let cur: string | undefined = p;
    let cyclic = false;
    while (cur) {
      if (seen.has(cur)) { cyclic = true; break; }
      seen.add(cur);
      cur = raw.get(cur);
    }
    if (!cyclic) out.set(r.id, p);
  }
  return out;
}

/** Rows that at least one other row names as its parent. */
export function sectionIds(rows: Row[]): Set<string> {
  return new Set(parentMap(rows).values());
}

/** How many sections each row sits inside: 0 for a top-level row. */
export function depthMap(rows: Row[]): Map<string, number> {
  const parents = parentMap(rows);
  const depth = new Map<string, number>();
  const of = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    const p = parents.get(id);
    const d = p ? of(p) + 1 : 0;
    depth.set(id, d);
    return d;
  };
  for (const r of rows) of(r.id);
  return depth;
}

/** The rows on screen: every row with no collapsed section anywhere above it. */
export function visibleRowsOf(rows: Row[]): Row[] {
  const parents = parentMap(rows);
  const collapsed = new Set(rows.filter((r) => r.collapsed).map((r) => r.id));
  return rows.filter((r) => {
    let cur = parents.get(r.id);
    while (cur) {
      if (collapsed.has(cur)) return false;
      cur = parents.get(cur);
    }
    return true;
  });
}

/** Every row beneath `id`, at any depth, in document order. */
export function descendantIds(rows: Row[], id: string): Set<string> {
  const parents = parentMap(rows);
  const out = new Set<string>();
  for (const r of rows) {
    let cur = parents.get(r.id);
    while (cur) {
      if (cur === id) { out.add(r.id); break; }
      cur = parents.get(cur);
    }
  }
  return out;
}

/** `id` and everything beneath it. */
export function subtreeIds(rows: Row[], id: string): Set<string> {
  const out = descendantIds(rows, id);
  out.add(id);
  return out;
}

/**
 * Whether making `parentId` the parent of `id` is legal: the parent must
 * exist, and must not be the row itself or anything beneath it — a section
 * cannot be put inside itself.
 */
export function canNestUnder(rows: Row[], id: string, parentId: string | null): boolean {
  if (parentId === null) return true;
  if (!rows.some((r) => r.id === parentId)) return false;
  return !subtreeIds(rows, id).has(parentId);
}

/**
 * Where `id` (with its subtree) should land so that it reads as the last thing
 * inside `parentId`, in the index `move_row` speaks: an index into the rows
 * that remain once the moving ones are lifted out. With `parentId` null it is
 * the foot of the plan.
 *
 * Re-parenting a row without moving it left it wherever it was in the list,
 * so the gutter drew it indented under whatever happened to be above it.
 * With one level that was a quirk; with nesting it draws a tree that is not
 * the one in the document.
 */
export function nestIndex(rows: Row[], id: string, parentId: string | null): number {
  const moving = subtreeIds(rows, id);
  const rest = rows.filter((r) => !moving.has(r.id));
  if (parentId === null) return rest.length;
  const target = subtreeIds(rest, parentId);
  let last = -1;
  rest.forEach((r, i) => { if (target.has(r.id)) last = i; });
  return last < 0 ? rest.length : last + 1;
}
