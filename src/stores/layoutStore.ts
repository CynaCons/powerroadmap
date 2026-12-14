import { create } from 'zustand';

/**
 * Whether the two side panels are open (SRS-LAY-071).
 *
 * The row panel (names, on the left) and the side panel (tools and settings,
 * on the right) each fold to a narrow rail, so the chart can have the whole
 * window when the planner is presenting or reading. Owner, 2026-12-14: "we
 * should be able to collapse the left side panel and the right side panel."
 *
 * A preference of this browser, not of the plan: it persists in local storage
 * and is never written into the document, so folding a panel is not an edit
 * and makes no undo frame. The agent bridge reaches it through
 * `set_view_options` (SRS-ABR-084).
 */

export type PanelSide = 'rowPanel' | 'sidePanel';

const KEY = 'powerroadmap:panels:v1';

interface Saved {
  rowPanelCollapsed: boolean;
  sidePanelCollapsed: boolean;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Saved>) : {};
    return {
      rowPanelCollapsed: saved.rowPanelCollapsed === true,
      sidePanelCollapsed: saved.sidePanelCollapsed === true,
    };
  } catch {
    return { rowPanelCollapsed: false, sidePanelCollapsed: false };
  }
}

function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // A browser that refuses storage still folds the panel; it just forgets.
  }
}

interface LayoutState extends Saved {
  setCollapsed: (side: PanelSide, collapsed: boolean) => void;
  toggle: (side: PanelSide) => void;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  ...load(),
  setCollapsed: (side, collapsed) => {
    const key = side === 'rowPanel' ? 'rowPanelCollapsed' : 'sidePanelCollapsed';
    if (get()[key] === collapsed) return;
    set({ [key]: collapsed } as Partial<Saved>);
    const { rowPanelCollapsed, sidePanelCollapsed } = get();
    save({ rowPanelCollapsed, sidePanelCollapsed });
  },
  toggle: (side) => {
    const key = side === 'rowPanel' ? 'rowPanelCollapsed' : 'sidePanelCollapsed';
    get().setCollapsed(side, !get()[key]);
  },
}));

/** The width of a folded panel's rail, in px. */
export const RAIL_W = 36;
