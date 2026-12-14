import {
  Rows3, FolderPlus, IndentIncrease, IndentDecrease, ArrowUp, ArrowDown,
  PanelLeftClose, PanelLeftOpen, MoreHorizontal,
} from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useDocumentStore } from '../stores/documentStore';
import { useSelectionStore } from '../stores/selectionStore';
import { useLayoutStore } from '../stores/layoutStore';
import { rowActions, rowActionAvailability } from './rowActions';

/**
 * The row panel's toolbar (SRS-EDIT-092), in the corner above the row names.
 *
 * That corner was an empty panel-coloured box the height of the calendar
 * header, the "white gap below the icon and then the first row" of the owner's
 * 2026-12-14 report. It is where an outliner keeps its outline verbs, so they
 * live there now: add row, add section, indent, outdent, move up and down, and
 * the fold for the panel itself.
 *
 * Every button sends document operations through `rowActions`, the same ones
 * an agent can send, so the toolbar adds no capability the bridge lacks.
 */

interface Verb {
  id: string;
  label: string;
  hint?: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  run: () => void;
  enabled: boolean;
}

const BTN = 26;
const GAP = 2;
const SEP = 9;
const PAD = 6;

/**
 * The width that shows every verb: three pairs, two separators, the fold.
 * ChartArea keeps the panel's automatic width at least this wide, so the
 * toolbar is whole unless the planner drags the panel narrower; then the verbs
 * that do not fit move into a "More" menu rather than disappearing.
 */
export const ROWBAR_FULL_W = PAD * 2 + 3 * (2 * BTN + GAP) + 2 * SEP + SEP + BTN;

export function RowPanelToolbar({ width, height }: { width: number; height: number }) {
  const doc = useDocumentStore((s) => s.doc);
  const selection = useSelectionStore((s) => s.items);
  const collapsed = useLayoutStore((s) => s.rowPanelCollapsed);
  const toggle = useLayoutStore((s) => s.toggle);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', esc);
    };
  }, [moreOpen]);

  const fold = (
    <button
      type="button"
      className="rowbar__btn rowbar__fold"
      data-testid="row-panel-fold"
      onClick={() => toggle('rowPanel')}
      title={collapsed ? 'Show the row panel' : 'Hide the row panel'}
      aria-label={collapsed ? 'Show the row panel' : 'Hide the row panel'}
      aria-expanded={!collapsed}
    >
      {collapsed ? <PanelLeftOpen size={15} strokeWidth={1.75} /> : <PanelLeftClose size={15} strokeWidth={1.75} />}
    </button>
  );

  if (collapsed) {
    return (
      <div className="rowbar rowbar--collapsed" style={{ width, height }} role="toolbar" aria-label="Row panel">
        {fold}
      </div>
    );
  }

  const can = rowActionAvailability(doc, selection);
  const groups: Verb[][] = [
    [
      { id: 'add-row', label: 'Add row', hint: can.hasRows ? 'below the selected row' : 'at the end', icon: Rows3, run: rowActions.addRow, enabled: true },
      {
        id: 'add-section',
        label: can.hasRows ? 'Add section around the selected rows' : 'Add section',
        icon: FolderPlus,
        run: rowActions.addSection,
        enabled: true,
      },
    ],
    [
      { id: 'indent', label: 'Indent', hint: 'into the row above', icon: IndentIncrease, run: rowActions.indent, enabled: can.indent },
      { id: 'outdent', label: 'Outdent', hint: 'out of its section', icon: IndentDecrease, run: rowActions.outdent, enabled: can.outdent },
    ],
    [
      { id: 'move-up', label: 'Move up', icon: ArrowUp, run: rowActions.moveUp, enabled: can.up },
      { id: 'move-down', label: 'Move down', icon: ArrowDown, run: rowActions.moveDown, enabled: can.down },
    ],
  ];

  // Groups drop from the end when the panel is narrow, whole, so a verb never
  // shows without its partner; what drops goes into "More". The fold stays.
  const fits = width >= ROWBAR_FULL_W;
  let room = width - PAD * 2 - BTN - SEP - (fits ? 0 : BTN + GAP);
  const shown: Verb[][] = [];
  for (const g of groups) {
    const need = g.length * BTN + (g.length - 1) * GAP + (shown.length ? SEP : 0);
    if (fits ? false : need > room) break;
    room -= need;
    shown.push(g);
  }
  const hidden = groups.slice(shown.length).flat();

  return (
    <div className="rowbar" style={{ width, height }} role="toolbar" aria-label="Row panel" data-testid="row-panel-toolbar">
      <div className="rowbar__verbs">
        {shown.map((g, gi) => (
          <div className="rowbar__group" key={gi}>
            {g.map((v) => {
              const Icon = v.icon;
              const title = v.hint ? `${v.label} (${v.hint})` : v.label;
              return (
                <button
                  key={v.id}
                  type="button"
                  className="rowbar__btn"
                  data-testid={`row-panel-${v.id}`}
                  onClick={v.run}
                  disabled={!v.enabled}
                  title={title}
                  aria-label={v.label}
                >
                  <Icon size={15} strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
        ))}
        {hidden.length > 0 && (
          <div className="rowbar__more" ref={moreRef}>
            <button
              type="button"
              className="rowbar__btn"
              data-testid="row-panel-more"
              onClick={() => setMoreOpen((o) => !o)}
              title="More row actions"
              aria-label="More row actions"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
            >
              <MoreHorizontal size={15} strokeWidth={1.75} />
            </button>
            {moreOpen && (
              <div className="rowbar__menu" role="menu">
                {hidden.map((v) => {
                  const Icon = v.icon;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="menuitem"
                      className="rowbar__menuitem"
                      disabled={!v.enabled}
                      onClick={() => { setMoreOpen(false); v.run(); }}
                    >
                      <Icon size={14} strokeWidth={1.75} />
                      {v.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      {fold}
    </div>
  );
}
