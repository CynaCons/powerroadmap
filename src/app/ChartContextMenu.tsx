import { useContextMenuStore } from '../stores/contextMenuStore';
import { useDocumentStore } from '../stores/documentStore';
import { useSelectionStore, selectionSubjects } from '../stores/selectionStore';
import { useEditStore } from '../stores/editStore';
import { useViewStore } from '../stores/viewStore';
import { useViewportStore } from '../stores/viewportStore';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';
import { LabelPositionPicker } from './LabelPositionPicker';
import { Pencil, Copy, Trash2, Plus, Diamond, Brackets as BracketIcon, Flag, GitBranch, SlidersHorizontal, ArrowUp, ArrowDown, FolderPlus, FolderInput, Rows3 } from 'lucide-react';
import { deleteSelection } from './documentActions';
import { newId } from '../utils/ids';
import { addDays, todayISO } from '../utils/dates';
import type { DependencyType, LabelPlacement } from '../types/document';
import { depthMap, nestIndex, sectionIds, subtreeIds } from '../layout/rowTree';

const DEP_TYPES: { value: DependencyType; label: string }[] = [
  { value: 'finish-to-start', label: 'Finish → Start (default)' },
  { value: 'start-to-start', label: 'Start → Start' },
  { value: 'finish-to-finish', label: 'Finish → Finish' },
  { value: 'start-to-finish', label: 'Start → Finish' },
];


/**
 * Where a label sits relative to its own marker.
 *
 * The placements existed in the model and the renderer from the start, but
 * nothing could set them: only an agent could, which left a person with no way
 * to resolve an overlap the allocator could not (owner report 2026-10-23).
 * `undefined` means automatic — the allocator decides and routes around every
 * explicit choice.
 */
/**
 * Where a label sits relative to its own marker.
 *
 * The placements existed in the model and the renderer from the start, but
 * nothing could set them: only an agent could (owner report 2026-10-23).
 * `undefined` means automatic — the allocator decides and routes around every
 * explicit choice.
 */
function labelPositionItem(
  current: LabelPlacement | undefined,
  onPick: (p: LabelPlacement | undefined) => void,
  kind: 'task' | 'milestone',
): ContextMenuItem {
  return {
    id: 'label-position',
    custom: <LabelPositionPicker current={current} onPick={onPick} kind={kind} />,
  };
}

export function ChartContextMenu() {
  const { open, x, y, target, close } = useContextMenuStore();
  const doc = useDocumentStore((s) => s.doc);
  const docActions = useDocumentStore();
  const setSelection = useSelectionStore((s) => s.setSelection);
  const openDetailsFor = useViewStore((s) => s.openDetails);

  /**
   * Select the thing, then open its details. Selecting first is what makes the
   * dialog know what it is editing, and it leaves the quick actions in the bar
   * pointing at the same element the user just right-clicked.
   */
  const openDetails = (id: string, kind: 'task' | 'milestone' | 'bracket' | 'row') => {
    setSelection([{ kind, id }]);
    openDetailsFor({ kind, id });
  };
  const beginEdit = useEditStore((s) => s.beginEdit);
  // A row inserted off-screen is a row the planner cannot see they made
  // (SRS-EDIT-028).
  const reveal = useViewportStore((s) => s.reveal);

  if (!open || !target) return null;

  /**
   * The menu's Delete acts on the whole selection, like the Del key
   * (SRS-EDIT-088).
   *
   * Each delete item used to name one id, so with four bars selected the
   * menu's "Delete task" removed exactly one of them, posted no notice, and
   * left the footer still reading "4 selected" — while Del on the same
   * selection took all four and said so. Right-clicking an item that is
   * already in a selection keeps that selection, so by the time this menu is
   * open the selection IS what the planner means.
   */
  const picked = selectionSubjects(useSelectionStore.getState().items);
  const inSelection = picked.some((i) => i.id === target.id);
  const deleteLabel = (noun: string) =>
    inSelection && picked.length > 1 ? `Delete ${picked.length} items` : `Delete ${noun}`;
  const deleteWhatIsPicked = (justThisOne: () => void) => {
    if (inSelection && picked.length > 1) deleteSelection();
    else justThisOne();
  };

  const items: ContextMenuItem[] = [];

  if (target.kind === 'background') {
    const date = target.date ?? todayISO();
    const clickedRow = target.rowId ?? doc.rows[0]?.id;

    /**
     * The row the insert lands on, created if there is none (SRS-EDIT-061).
     *
     * Both inserts used to read the clicked row and `return` when it was
     * undefined, which is exactly the state an empty roadmap is in — so the
     * first gesture a first-time user makes on an empty chart was a menu item
     * that did nothing and said nothing.
     */
    const rowForInsert = (): string => {
      if (clickedRow) return clickedRow;
      const id = newId('row');
      docActions.addRow({ id, label: 'Row 1', groupId: null });
      return id;
    };

    items.push({
      id: 'add-task',
      label: 'Add task here',
      icon: Plus,
      shortcut: 'T',
      onClick: () => {
        const rowId = rowForInsert();
        const id = newId('task');
        docActions.addTask({ id, rowId, label: 'New task', start: date, end: addDays(date, 7), percentComplete: 0 });
        setSelection([{ kind: 'task', id }]);
      },
    });
    items.push({
      id: 'add-milestone',
      label: 'Add milestone here',
      icon: Diamond,
      shortcut: 'Y',
      onClick: () => {
        const rowId = rowForInsert();
        const id = newId('ms');
        docActions.addMilestone({ id, rowId, label: 'New milestone', date });
        setSelection([{ kind: 'milestone', id }]);
      },
    });
    /**
     * A row, from the canvas (SRS-EDIT-060).
     *
     * Until now a row came from the command bar’s Insert group or from an
     * existing row’s own menu — both of which need a row to exist and be found
     * first — and from nowhere on the chart, which is where the planner is
     * already pointing when they run out of rows. It lands under the row the
     * click was on, so the menu uses the one piece of context it has.
     */
    items.push({
      id: 'add-row-here',
      label: clickedRow ? 'Add row below' : 'Add row',
      icon: Rows3,
      onClick: () => {
        const id = newId('row');
        const at = clickedRow ? doc.rows.findIndex((r) => r.id === clickedRow) : -1;
        const under = doc.rows[at];
        docActions.addRow({ id, label: `Row ${doc.rows.length + 1}`, groupId: under?.groupId ?? null }, at >= 0 ? at + 1 : undefined);
        setSelection([{ kind: 'row', id }]);
        reveal(id);
      },
    });
    items.push({ id: 's1', separator: true });
    items.push({
      id: 'add-deadline',
      label: 'Add deadline marker',
      icon: Flag,
      onClick: () => docActions.addMarker({ id: newId('mk'), type: 'deadline', label: 'Deadline', date }),
    });
  }

  /**
   * Row operations. Everything an agent can do to the row list, a person can do
   * here (SRS-ABR-019) — ordering, sections, and membership of one.
   */
  if (target.kind === 'row' && target.id) {
    const rowId = target.id;
    const index = doc.rows.findIndex((r) => r.id === rowId);
    const row = doc.rows[index];
    if (!row) { close(); return null; }
    const allSections = sectionIds(doc.rows);
    const isSection = allSections.has(rowId);
    // Sections this row could move *to*: not the one it is already in — a
    // no-op dressed up as a choice — and, for a section, not itself or
    // anything inside it, which would put it inside itself (SRS-LAY-062).
    const own = subtreeIds(doc.rows, rowId);
    const depth = depthMap(doc.rows);
    const sections = doc.rows.filter(
      (r) => allSections.has(r.id) && !own.has(r.id) && r.id !== row.groupId,
    );
    /**
     * Re-parent and re-position as one undo step: the row (and, for a section,
     * everything in it) goes to the foot of its new section, so the list draws
     * the tree the document holds.
     */
    const nestInto = (parentId: string | null, at?: number) => {
      docActions.transact(() => {
        const s = useDocumentStore.getState();
        const to = at ?? nestIndex(s.doc.rows, rowId, parentId);
        s.updateRow(rowId, { groupId: parentId });
        s.moveRow(rowId, to);
      });
    };

    /*
     * Adding a row comes FIRST (owner, 2026-11-03: "usually when I right-click
     * on the entries in the left-side panel, that's because I want to add a new
     * row below"). It existed only on the chart background, which is the one
     * place a planner is not looking when they want a row next to this one.
     *
     * A new row inherits the clicked row's section, so adding below a row
     * inside "Platform" lands inside "Platform" rather than at the top level.
     */
    const addRowAt = (at: number) => {
      const id = newId('row');
      docActions.addRow({ id, label: 'New row', groupId: isSection ? rowId : row.groupId ?? null });
      docActions.moveRow(id, at);
    };
    items.push({
      id: 'add-row-above',
      label: 'Add row above',
      icon: Rows3,
      onClick: () => addRowAt(index),
    });
    items.push({
      id: 'add-row-below',
      label: 'Add row below',
      icon: Rows3,
      onClick: () => addRowAt(index + 1),
    });
    items.push({ id: 'rs0', separator: true });
    items.push({
      id: 'rename-row',
      label: 'Rename row…',
      icon: Pencil,
      onClick: () => {
        openDetails(rowId, 'row');
      },
    });
    items.push({ id: 'rs1', separator: true });
    items.push({
      id: 'move-up',
      label: 'Move up',
      icon: ArrowUp,
      disabled: index <= 0,
      onClick: () => docActions.moveRow(rowId, Math.max(0, index - 1)),
    });
    items.push({
      id: 'move-down',
      label: 'Move down',
      icon: ArrowDown,
      disabled: index >= doc.rows.length - 1,
      onClick: () => docActions.moveRow(rowId, index + 1),
    });
    items.push({ id: 'rs2', separator: true });

    {
      /*
       * Wrapping keeps the row where it was in the tree: the new section takes
       * the row's own place, inside whatever section the row was in. That is
       * how a section comes to hold a section (owner, 2026-12-03: "Can we have
       * it possible to have nested sections?") — wrap a row that is already
       * inside one, or wrap a section itself.
       */
      items.push({
        id: 'new-section',
        label: isSection ? 'Wrap in a new parent section' : 'Wrap in a new section',
        icon: FolderPlus,
        onClick: () => {
          const id = newId('row');
          docActions.transact(() => {
            const s = useDocumentStore.getState();
            s.addRow({ id, label: 'New section', groupId: row.groupId ?? null });
            s.moveRow(id, index);
            s.updateRow(rowId, { groupId: id });
          });
        },
      });
      /*
       * One Move, not one per section (owner, 2026-11-03: "instead of having
       * all these, like, moving to, moving to, moving to sections, and so on,
       * which makes very, very large menu, we could have a generic move, and
       * then a follow-up").
       *
       * The old loop pushed an entry PER SECTION, so the menu's height was a
       * function of the plan: a programme with a dozen streams opened a dozen
       * near-identical lines between "Wrap in a new section" and Delete. Behind
       * one item they are a list, which is what they always were.
       */
      if (sections.length > 0 || row.groupId) {
        items.push({
          id: 'move-to',
          label: 'Move to section',
          icon: FolderInput,
          submenu: [
            ...sections.map((s) => ({
              id: `into-${s.id}`,
              // Indented by depth, so a nested section reads as the one inside
              // its parent and two "Design" sections can be told apart.
              label: `${'\u2003'.repeat(depth.get(s.id) ?? 0)}${s.label}`,
              icon: FolderInput,
              onClick: () => nestInto(s.id),
            })),
            ...(row.groupId
              ? [
                  { id: 'ungroup-sep', separator: true },
                  {
                    id: 'ungroup',
                    label: 'Take out of its section',
                    // One level up, landing just after the section it left: a
                    // row taken out of a sub-section stays in the outer one.
                    onClick: () => {
                      const parent = doc.rows.find((r) => r.id === row.groupId);
                      nestInto(parent?.groupId ?? null, nestIndex(doc.rows, rowId, row.groupId));
                    },
                  },
                ]
              : []),
          ],
        });
      }
    }

    items.push({ id: 'rs3', separator: true });
    items.push({
      id: 'delete-row',
      label: isSection ? 'Delete section and its rows' : 'Delete row',
      icon: Trash2,
      onClick: () => docActions.deleteRow(rowId),
    });
  }

  if (target.kind === 'task' && target.id) {
    const task = doc.tasks.find((t) => t.id === target.id);
    if (!task) { close(); return null; }
    items.push({ id: 'edit', label: 'Edit label', icon: Pencil, shortcut: 'F2', onClick: () => beginEdit(task.id) });
    items.push({
      id: 'details',
      label: 'Details…',
      icon: SlidersHorizontal,
      shortcut: 'Enter',
      onClick: () => openDetails(task.id, 'task'),
    });
    items.push({
      id: 'dup',
      label: 'Duplicate',
      icon: Copy,
      onClick: () => {
        const id = newId('task');
        docActions.addTask({ ...task, id, label: `${task.label} copy`, start: addDays(task.start, 1), end: addDays(task.end, 1) });
        setSelection([{ kind: 'task', id }]);
      },
    });
    items.push({
      id: 'bracket',
      label: 'Wrap in bracket',
      icon: BracketIcon,
      onClick: () => docActions.addBracket({ id: newId('br'), label: 'Phase', start: task.start, end: task.end, rowIds: [task.rowId] }),
    });
    items.push({ id: 'lp-sep', separator: true });
    items.push(
      labelPositionItem(
        task.labelPlacement,
        // Choosing a position also releases a dragged label, or it could
        // never be handed back to the allocator.
        (p) => docActions.updateTask(task.id, { labelPlacement: p, labelOffset: null }),
        'task',
      ),
    );
    items.push({ id: 's1', separator: true });
    items.push({ id: 'del', label: deleteLabel('task'), icon: Trash2, danger: true, shortcut: 'Del', onClick: () => deleteWhatIsPicked(() => docActions.deleteTask(task.id)) });
  }

  if (target.kind === 'milestone' && target.id) {
    const m = doc.milestones.find((x) => x.id === target.id);
    if (!m) { close(); return null; }
    items.push({
      id: 'details',
      label: 'Details…',
      icon: SlidersHorizontal,
      shortcut: 'Enter',
      onClick: () => openDetails(m.id, 'milestone'),
    });
    items.push({
      id: 'dup',
      label: 'Duplicate',
      icon: Copy,
      onClick: () => {
        const id = newId('ms');
        docActions.addMilestone({ ...m, id, date: addDays(m.date, 1) });
      },
    });
    items.push({ id: 'lp-sep', separator: true });
    items.push(
      labelPositionItem(
        m.labelPlacement,
        (p) => docActions.updateMilestone(m.id, { labelPlacement: p, labelOffset: null }),
        'milestone',
      ),
    );
    items.push({ id: 's1', separator: true });
    items.push({ id: 'del', label: deleteLabel('milestone'), icon: Trash2, danger: true, shortcut: 'Del', onClick: () => deleteWhatIsPicked(() => docActions.deleteMilestone(m.id)) });
  }

  if (target.kind === 'bracket' && target.id) {
    items.push({
      id: 'details',
      label: 'Details…',
      icon: SlidersHorizontal,
      shortcut: 'Enter',
      onClick: () => openDetails(target.id!, 'bracket'),
    });
    items.push({ id: 's1', separator: true });
    items.push({ id: 'del', label: deleteLabel('bracket'), icon: Trash2, danger: true, shortcut: 'Del', onClick: () => deleteWhatIsPicked(() => docActions.deleteBracket(target.id!)) });
  }

  if (target.kind === 'dependency' && target.id) {
    const dep = doc.dependencies.find((d) => d.id === target.id);
    if (!dep) { close(); return null; }
    for (const dt of DEP_TYPES) {
      items.push({
        id: dt.value,
        label: dt.label + (dep.type === dt.value ? '  ✓' : ''),
        icon: GitBranch,
        onClick: () => docActions.updateDependency(dep.id, { type: dt.value }),
      });
    }
    items.push({ id: 's1', separator: true });
    items.push({ id: 'del', label: deleteLabel('dependency'), icon: Trash2, danger: true, shortcut: 'Del', onClick: () => deleteWhatIsPicked(() => docActions.deleteDependency(dep.id)) });
  }

  if (target.kind === 'marker' && target.id) {
    /* It used to set the selection and nothing else — an item called "Edit
       label" that opened no editor, which is why a marker could be created
       and never renamed. SR-IXC-16: this verb starts an in-place rename, in
       every context and for every element type. */
    items.push({
      id: 'edit',
      label: 'Rename',
      icon: Pencil,
      shortcut: 'F2',
      onClick: () => {
        setSelection([{ kind: 'marker', id: target.id! }]);
        beginEdit(target.id!);
      },
    });
    items.push({ id: 's1', separator: true });
    items.push({ id: 'del', label: deleteLabel('marker'), icon: Trash2, danger: true, shortcut: 'Del', onClick: () => deleteWhatIsPicked(() => docActions.deleteMarker(target.id!)) });
  }

  if (items.length === 0) { close(); return null; }

  return <ContextMenu x={x} y={y} items={items} onClose={close} />;
}
