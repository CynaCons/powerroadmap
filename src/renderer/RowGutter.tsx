import { useMemo, useState, memo } from 'react';
import { rowFontPx, rowTextSizeOf, type Row } from '../types/document';
import { useDocumentStore } from '../stores/documentStore';
import { useIsSelected } from '../stores/selectionStore';
import { InlineLabel } from '../app/InlineLabel';
import { truncateToGutter, nameX, levelShift, RIGHT_PAD, hiddenCountRoom } from '../layout/gutterWidth';
import { depthMap, parentMap, sectionIds, subtreeIds, descendantIds } from '../layout/rowTree';
import { ROW_HEIGHT } from '../layout/engine';

/**
 * Where a row's name, chevron and spine sit vertically: the centre of its
 * FIRST lane, not of the whole row (SRS-LAY-066).
 *
 * A row whose bars overlap stacks them into lanes and grows, and the name used
 * to sit at the middle of that taller box &mdash; between the bars, level with
 * neither. Lane 0 is where the row's first bar is drawn, so the name now reads
 * across to it.
 */
const LANE_MID = ROW_HEIGHT / 2;


/**
 * How many rows a collapsed section is hiding: the rows that carry work, at
 * any depth, not the sub-section headings between them (SRS-LAY-068).
 */
export function hiddenRowCount(allRows: Row[], sectionId: string): number {
  const below = descendantIds(allRows, sectionId);
  const sections = sectionIds(allRows);
  let n = 0;
  for (const id of below) if (!sections.has(id)) n += 1;
  return n;
}

/**
 * The rail each open section draws down its own rows (SRS-LAY-067): from just
 * under its heading to the foot of its last visible row. Pure, so the extent
 * is checkable without a browser.
 */
export interface SectionRail {
  id: string;
  depth: number;
  y1: number;
  y2: number;
}

export function sectionRails(
  allRows: Row[],
  visible: Row[],
  rowOffsets: number[],
  rowHeights: number[],
): SectionRail[] {
  const sections = sectionIds(allRows);
  const depth = depthMap(allRows);
  const rails: SectionRail[] = [];
  visible.forEach((row, i) => {
    if (!sections.has(row.id) || row.collapsed) return;
    const inside = descendantIds(allRows, row.id);
    let last = -1;
    for (let j = i + 1; j < visible.length; j++) {
      if (inside.has(visible[j].id)) last = j;
      else break;
    }
    if (last < 0) return;
    rails.push({
      id: row.id,
      depth: depth.get(row.id) ?? 0,
      y1: rowOffsets[i] + LANE_MID + 9,
      y2: rowOffsets[last] + rowHeights[last] - 6,
    });
  });
  return rails;
}

interface Props {
  rows: Row[];
  rowHeights: number[];
  rowOffsets: number[];
  width: number;
}

/**
 * The row gutter reads as a hierarchy, not a list.
 *
 * It used to render every row at the same size with the same hairline under
 * it, so a 35-row programme arrived as 35 equal lines and the eye had nothing
 * to hold onto (owner report 2026-10-23: "the left side is a bit meh, not so
 * clear"). Now a group carries a colour spine in its own stream colour and its
 * packages sit indented and lighter beneath it.
 *
 * The spine colour is taken from the group's own tasks rather than stored on
 * the row, so it can never disagree with the bars it labels.
 */
function RowGutterInner({ rows, rowHeights, rowOffsets, width }: Props) {
  const updateRow = useDocumentStore((s) => s.updateRow);
  const moveRow = useDocumentStore((s) => s.moveRow);
  const isSelected = useIsSelected();
  // Renaming belongs here, on the name itself, not in the bottom bar — the bar
  // is for quick actions (owner directive 2026-10-26).
  const [editing, setEditing] = useState<string | null>(null);
  const allRows = useDocumentStore((s) => s.doc.rows);
  const tasks = useDocumentStore((s) => s.doc.tasks);
  // The planner's chosen size (SRS-LAY-070). Read here and in the auto-width
  // alike, so a name measured at one size is never drawn at another.
  const textSize = useDocumentStore((s) => rowTextSizeOf(s.doc.style));
  const itemPx = rowFontPx(textSize, false);
  const sectionPx = rowFontPx(textSize, true);
  /**
   * Reordering by hand (SRS-EDIT-091).
   *
   * `move_row` already existed and already carried a section's children with
   * it — the only thing missing was a way to reach it that is not a menu. The
   * drop target is held in VISIBLE-row terms while dragging, because that is
   * what the planner is looking at, and converted to the operation's own index
   * on release.
   *
   * Pointer events rather than mouse events, so a finger reorders rows as well
   * as a mouse does; the gutter sets `touch-action: none` or the browser
   * claims the gesture as a pan before the first move is seen.
   */
  const [drag, setDrag] = useState<{ id: string; at: number | null } | null>(null);

  const { sections, depth, groupColor } = useMemo(() => {
    // rowId -> its section's id, so a task can colour the section it belongs
    // to — and, through it, every section above that (SRS-LAY-062).
    const parentOf = parentMap(allRows);

    const colors = new Map<string, string>();
    for (const t of tasks) {
      if (!t.color) continue;
      let cur = parentOf.get(t.rowId);
      while (cur) {
        if (!colors.has(cur)) colors.set(cur, t.color);
        cur = parentOf.get(cur);
      }
    }
    return { sections: sectionIds(allRows), depth: depthMap(allRows), groupColor: colors };
  }, [allRows, tasks]);

  const beginDrag = (e: React.PointerEvent, id: string, i: number) => {
    if (e.button !== 0 || editing === id) return;
    // Screen y of this group's local origin, so the pointer can be read in the
    // same coordinates the row offsets are written in — the gutter is inside a
    // scrolled, translated group and no other mapping survives a scroll.
    const box = (e.currentTarget as SVGGElement).getBoundingClientRect();
    const originY = box.top - rowOffsets[i];
    const startY = e.clientY;
    let moved = false;
    let at: number | null = null;

    const boundary = (clientY: number): number => {
      const localY = clientY - originY;
      for (let k = 0; k < rows.length; k++) {
        if (localY < rowOffsets[k] + rowHeights[k] / 2) return k;
      }
      return rows.length;
    };

    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientY - startY) < DRAG_THRESHOLD_PX) return;
      moved = true;
      at = boundary(ev.clientY);
      setDrag({ id, at });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key);
      setDrag(null);
      if (!moved || at === null) return;
      // The operation indexes into the rows that REMAIN once the moving ones
      // are lifted out, which is what `move_row` does with them. A section
      // takes its children, so they leave the list too.
      const to = dropIndex(allRows, rows, id, at);
      if (to !== null) moveRow(id, to);
    };
    // Escape abandons the gesture and writes nothing, as everywhere else.
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      moved = false;
      up();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key);
  };

  // Each name cut to the gutter it has to fit in. Memoised on purpose: this
  // component re-renders on every scroll frame, and the fit is a binary search
  // over canvas measurements per row.
  const fitted = useMemo(() => {
    const out = new Map<string, string>();
    for (const row of rows) {
      const group = sections.has(row.id);
      const x = nameX(depth.get(row.id) ?? 0, group);
      const room = group && row.collapsed ? hiddenCountRoom(textSize) : 0;
      out.set(row.id, truncateToGutter(row.label, width - x - RIGHT_PAD - room, rowFontPx(textSize, group), group));
    }
    return out;
  }, [rows, width, sections, depth, textSize]);

  const rails = useMemo(
    () => sectionRails(allRows, rows, rowOffsets, rowHeights),
    [allRows, rows, rowOffsets, rowHeights],
  );

  return (
    <g>
      {rows.map((row, i) => {
        const isGroup = sections.has(row.id);
        const level = depth.get(row.id) ?? 0;
        const shift = levelShift(level, isGroup);
        const h = rowHeights[i];
        const spine = groupColor.get(row.id) ?? 'var(--color-text-soft)';
        // The editor's field is 0.92 alpha, not opaque, so the name underneath
        // ghosted through it and the user read two names at once — the one
        // being typed and the one being replaced (SRS-EDIT-051). The spine and
        // the collapse chevron stay: they are structure, not the value.
        const renaming = editing === row.id;

        return (
          // The data attributes live on the GROUP, not on the backing rect:
          // the right-click handler resolves its target with `closest()`, which
          // walks ancestors, and the label text sits as a sibling of the rect
          // rather than inside it.
          <g
            key={row.id}
            data-pp-kind="row"
            data-pp-id={row.id}
            data-pp-selected={isSelected(row.id) ? '1' : undefined}
            data-pp-depth={level}
            transform={`translate(0 ${rowOffsets[i]})`}
            onDoubleClick={() => setEditing(row.id)}
            onPointerDown={(e) => beginDrag(e, row.id, i)}
            // The row selects on a click, renames on a double-click and now
            // reorders on a drag, so the default arrow was telling the user
            // there was nothing here. `touch-action: none` or the browser pans
            // the chart instead of handing us the gesture.
            style={{
              cursor: drag?.id === row.id ? 'grabbing' : 'pointer',
              touchAction: 'none',
              opacity: drag?.id === row.id ? 0.45 : 1,
            }}
          >
            <rect
              x={0}
              y={0}
              width={width}
              height={h}
              // The band is drawn once, across the whole sheet, by `Rows`
              // (SRS-EDIT-024). Tinting the gutter cell here as well would
              // double the wash over exactly the part the band already covers.
              fill="transparent"
            />

            {isGroup ? (
              <>
                <rect x={10 + shift} y={LANE_MID - 7} width={3} height={14} fill={spine} />
                <g
                  data-pp-chevron="1"
                  transform={`translate(${shift} 0)`}
                  onClick={() => updateRow(row.id, { collapsed: !row.collapsed })}
                  style={{ cursor: 'pointer' }}
                >
                  <rect x={18} y={LANE_MID - 8} width={16} height={16} fill="transparent" />
                  <polygon
                    points={
                      row.collapsed
                        ? `${23},${LANE_MID - 4} ${29},${LANE_MID} ${23},${LANE_MID + 4}`
                        : `${21},${LANE_MID - 3} ${31},${LANE_MID - 3} ${26},${LANE_MID + 4}`
                    }
                    fill="var(--color-text-dim)"
                  />
                </g>
                {!renaming && (
                  <text
                    x={nameX(level, true)}
                    y={LANE_MID + sectionPx / 3}
                    fill="var(--color-text)"
                    fontSize={sectionPx}
                    fontWeight={600}
                    data-pp-row-name="section"
                    style={{ cursor: 'text' }}
                  >
                    {fitted.get(row.id)}
                    {/* Only when it was cut. A <title> repeating a name that is
                        already fully drawn is a second copy of it in the text
                        tree — a screen reader says it twice, and a locator
                        looking for the name finds the invisible one first. */}
                    {fitted.get(row.id) !== row.label && <title>{row.label}</title>}
                    {/* A collapsed section says what it is hiding, so a
                        folded plan is not mistaken for a short one
                        (SRS-LAY-068). */}
                    {row.collapsed && (
                      <tspan
                        data-pp-hidden-count={hiddenRowCount(allRows, row.id)}
                        dx={7}
                        fill="var(--color-text-dim)"
                        fontWeight={400}
                        fontSize={itemPx}
                      >
                        {(() => {
                          const n = hiddenRowCount(allRows, row.id);
                          return `${n} ${n === 1 ? 'row' : 'rows'}`;
                        })()}
                      </tspan>
                    )}
                  </text>
                )}
              </>
            ) : (
              !renaming && (
                <text
                  x={nameX(level, false)}
                  y={LANE_MID + itemPx / 3}
                  // Its own token, not --color-text-soft: that grey is right
                  // for secondary chrome and wrong for the names the whole
                  // chart is read by (SRS-THEME-010, owner report 2026-12-10).
                  fill="var(--color-row-text)"
                  fontSize={itemPx}
                  data-pp-row-name="item"
                  style={{ cursor: 'text' }}
                >
                  {fitted.get(row.id)}
                  {fitted.get(row.id) !== row.label && <title>{row.label}</title>}
                </text>
              )
            )}
          </g>
        );
      })}

      {/* Each open section's rail (SRS-LAY-067). It is what makes the extent
          of a section, and the level of a sub-section, readable without
          counting indents.

          Drawn OVER the rows, not under them (SRS-LAY-069). Under them, the
          row's hover fill is an opaque rect, so the rail vanished from
          whichever row the pointer was on: the one row being looked at was the
          one that lost its level (owner report 2026-12-09: "the highlight
          hides the lines to show the nested levels"). It takes no pointer
          events, so a click still lands on the row beneath it. */}
      <g pointerEvents="none">
        {rails.map((r) => (
          <line
            key={`rail-${r.id}`}
            data-pp-rail={r.id}
            x1={11.5 + levelShift(r.depth, true)}
            x2={11.5 + levelShift(r.depth, true)}
            y1={r.y1}
            y2={r.y2}
            stroke={groupColor.get(r.id) ?? 'var(--color-text-soft)'}
            strokeOpacity={0.55}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        ))}
      </g>
      {/* The rename field sits above the rails, or the rail now drawn over
          the rows would run across the text being typed (SRS-LAY-069). */}
      {(() => {
        const i = editing ? rows.findIndex((r) => r.id === editing) : -1;
        if (i < 0) return null;
        const row = rows[i];
        return (
          <g transform={`translate(0 ${rowOffsets[i]})`}>
            <InlineLabel
              text={row.label}
              x={8}
              y={4}
              width={width - 16}
              height={rowHeights[i] - 8}
              onCommit={(text) => {
                if (text.trim()) updateRow(row.id, { label: text.trim() });
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          </g>
        );
      })()}

      {/* Where it will land. Without this the planner is dragging a row that
          went translucent and guessing at the rest (SRS-EDIT-091). */}
      {drag?.at != null && (
        <g pointerEvents="none" data-pp-rowdrop={drag.at}>
          <line
            x1={4}
            x2={width - 4}
            y1={drag.at < rows.length ? rowOffsets[drag.at] : rowOffsets[rows.length - 1] + rowHeights[rows.length - 1]}
            y2={drag.at < rows.length ? rowOffsets[drag.at] : rowOffsets[rows.length - 1] + rowHeights[rows.length - 1]}
            stroke="var(--color-accent)"
            strokeWidth={2}
          />
          <circle
            cx={6}
            cy={drag.at < rows.length ? rowOffsets[drag.at] : rowOffsets[rows.length - 1] + rowHeights[rows.length - 1]}
            r={3}
            fill="var(--color-accent)"
          />
        </g>
      )}
    </g>
  );
}

/** How far a press travels before it is a reorder and not a click. */
const DRAG_THRESHOLD_PX = 4;

/**
 * Where a dropped row lands, in the index `move_row` speaks (SRS-EDIT-091).
 *
 * Pure, and exported, because this is the whole of the reorder worth being
 * sure about and a jsdom pointer drag proves nothing about it. The operation
 * removes the moving rows first and then inserts at `toIndex`, so the answer
 * is an index into what REMAINS — not into the list the planner can see, and
 * not into the full document either.
 *
 * `boundary` is a slot between visible rows: 0 is above the first, and
 * `visible.length` is past the last. Returns null when the move is a no-op,
 * which is a drop onto the moving row itself or onto one of its own children.
 */
export function dropIndex(
  allRows: Row[],
  visible: Row[],
  movingId: string,
  boundary: number,
): number | null {
  // A section takes everything beneath it, at any depth (SRS-LAY-062).
  const movingIds = subtreeIds(allRows, movingId);
  const rest = allRows.filter((r) => !movingIds.has(r.id));
  const before = boundary >= 0 && boundary < visible.length ? visible[boundary] : null;
  // Dropping a section onto its own child would ask the operation to insert a
  // run of rows inside the hole those same rows just left.
  if (before && movingIds.has(before.id)) return null;
  if (!before) return rest.length;
  const to = rest.findIndex((r) => r.id === before.id);
  return to < 0 ? rest.length : to;
}

/**
 * Memoised because nothing here changes while a bar is dragged or a title is
 * typed (SRS-LAY-057).
 *
 * React re-renders a child whenever its parent renders, whatever the props
 * are, so narrowing the layout memo stopped the layout being RECOMPUTED but
 * not the whole chart being reconciled. Measured at 6x CPU throttle, ten
 * keystrokes in the title cost 3,855ms before and 3,749ms after that change
 * alone — indistinguishable. The reconciliation was the cost.
 */
export const RowGutter = memo(RowGutterInner);
