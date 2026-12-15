import type { GanttDocument, Row, Task, Milestone, Dependency } from '../types/document';
import { addDays, startOfMonth, todayISO } from './dates';
import { initialTheme } from './theme';

/**
 * The default document — the first and often the only thing anyone sees.
 *
 * It is a real programme, not a toy: the 2.0 launch of Pulse, a hosted uptime
 * monitor, with the workstreams such a project actually carries. The owner
 * asked for this (2026-10-23) because a four-row sample hides every problem
 * that only shows up at density — label collisions, lane packing, whether the
 * row gutter reads as a hierarchy or as a list.
 *
 * Two rules it has to keep:
 *
 * 1. **Anchored to today**, never to a hardcoded quarter, so it always opens on
 *    a live plan with the today line in view.
 * 2. **Colour is a stream tag.** One hue per discipline, from the stream
 *    palette in global.css. Alerts are never a stream colour.
 */

/** Keep in sync with --stream-N in src/styles/global.css. */
const STREAM = {
  prussian: '#1F4E79',
  teal: '#17736B',
  moss: '#4F7A2A',
  rust: '#A8452B',
  plum: '#6B3F7A',
  amber: '#C07A14',
  steel: '#6E8299',
} as const;

interface Pkg {
  id: string;
  label: string;
  /** Offsets in days from the plan anchor. */
  start: number;
  end: number;
  percentComplete: number;
  /**
   * Share a row with the other packages that name it, instead of taking one
   * of your own. The first package to name a row creates it.
   *
   * Several bars on one band is the shape a planner actually draws — and it
   * is what the engine has always supported and the default document never
   * showed, so the capability read as missing.
   */
  row?: { id: string; label: string };
}

interface Group {
  id: string;
  label: string;
  color: string;
  packages: Pkg[];
}

const GROUPS: Group[] = [
  {
    id: 'req',
    label: 'Requirements & architecture',
    color: STREAM.prussian,
    packages: [
      { id: 'stkreq', label: 'Stakeholder requirements', start: 0, end: 80, percentComplete: 100 },
      { id: 'sysarch', label: 'System architecture', start: 55, end: 165, percentComplete: 100 },
      { id: 'apispec', label: 'API contract', start: 110, end: 165, percentComplete: 100 },
      { id: 'svcdesign', label: 'Service design, data model', start: 140, end: 250, percentComplete: 90 },
    ],
  },
  {
    id: 'plat',
    label: 'Platform — API and data',
    color: STREAM.teal,
    packages: [
      { id: 'dbmig', label: 'Database migration', start: 165, end: 250, percentComplete: 85 },
      { id: 'ingest', label: 'Ingest pipeline, queues', start: 195, end: 335, percentComplete: 70 },
      { id: 'notify', label: 'Notifications, webhooks', start: 220, end: 330, percentComplete: 65 },
      { id: 'metrics', label: 'Metrics and dashboards', start: 250, end: 390, percentComplete: 40 },
      { id: 'storage', label: 'Storage and retention', start: 280, end: 360, percentComplete: 30 },
      { id: 'infra', label: 'Infra as code', start: 220, end: 275, percentComplete: 80 },
      { id: 'apigw', label: 'API gateway', start: 305, end: 390, percentComplete: 20 },
    ],
  },
  {
    id: 'feat',
    label: 'Product features',
    color: STREAM.moss,
    packages: [
      { id: 'checks', label: 'Uptime check engine', start: 250, end: 360, percentComplete: 55 },
      { id: 'alerts', label: 'Alerting rules engine', start: 280, end: 445, percentComplete: 35 },
      { id: 'statuspg', label: 'Status pages', start: 305, end: 415, percentComplete: 25 },
      { id: 'teams', label: 'Team management', start: 335, end: 415, percentComplete: 10 },
    ],
  },
  {
    id: 'sre',
    label: 'Reliability engineering',
    color: STREAM.rust,
    packages: [
      { id: 'slo', label: 'SLOs and error budgets', start: 0, end: 80, percentComplete: 100 },
      { id: 'resil', label: 'Resilience design', start: 80, end: 195, percentComplete: 100 },
      { id: 'oncall', label: 'On-call and runbooks', start: 140, end: 250, percentComplete: 85 },
      { id: 'failover', label: 'Failover, retries and circuit breakers', start: 250, end: 390, percentComplete: 45 },
      { id: 'chaos', label: 'Chaos experiments', start: 305, end: 415, percentComplete: 20 },
      { id: 'readiness', label: 'Production readiness review', start: 390, end: 500, percentComplete: 0 },
    ],
  },
  {
    id: 'sec',
    label: 'Security and privacy',
    color: STREAM.plum,
    packages: [
      { id: 'threat', label: 'Threat model', start: 25, end: 110, percentComplete: 100 },
      { id: 'sso', label: 'SSO and key management', start: 220, end: 330, percentComplete: 50 },
      { id: 'crypto', label: 'Encryption, KMS', start: 250, end: 360, percentComplete: 40 },
      { id: 'audit', label: 'Audit logging', start: 280, end: 360, percentComplete: 30 },
      { id: 'pentest', label: 'Penetration test', start: 415, end: 500, percentComplete: 0 },
    ],
  },
  {
    id: 'qa',
    label: 'Testing and quality',
    color: STREAM.amber,
    packages: [
      { id: 'unit', label: 'Unit tests, coverage', start: 280, end: 445, percentComplete: 35 },
      { id: 'e2e', label: 'End-to-end tests', start: 335, end: 445, percentComplete: 15 },
      { id: 'perf', label: 'Load and performance tests', start: 335, end: 415, percentComplete: 10 },
      { id: 'beta', label: 'Beta program', start: 360, end: 500, percentComplete: 5 },
      { id: 'fault', label: 'Fault injection', start: 415, end: 500, percentComplete: 0 },
    ],
  },
  {
    id: 'rel',
    label: 'Release',
    color: STREAM.steel,
    packages: [
      // Two builds, one band: they are consecutive and they are the same
      // piece of work seen twice, which is exactly when a row carries more
      // than one bar.
      { id: 'betabuild', label: 'Beta build', start: 335, end: 390, percentComplete: 10, row: { id: 'builds', label: 'Release builds' } },
      { id: 'rc', label: 'Release candidate', start: 415, end: 470, percentComplete: 0, row: { id: 'builds', label: 'Release builds' } },
    ],
  },
];

export function sampleDocument(): GanttDocument {
  // Start of last month: puts today inside the run of work rather than at an
  // edge, which is how a plan is read in a review.
  const anchor = addDays(startOfMonth(todayISO()), -200);
  const d = (offset: number) => addDays(anchor, offset);

  const rows: Row[] = [];
  const tasks: Task[] = [];

  for (const g of GROUPS) {
    rows.push({ id: `row-${g.id}`, label: g.label, groupId: null });
    for (const p of g.packages) {
      const rowId = p.row ? `row-${p.row.id}` : `row-${p.id}`;
      if (!rows.some((r) => r.id === rowId)) {
        rows.push({ id: rowId, label: p.row ? p.row.label : p.label, groupId: `row-${g.id}` });
      }
      tasks.push({
        id: `task-${p.id}`,
        rowId,
        label: p.label,
        start: d(p.start),
        end: d(p.end),
        percentComplete: p.percentComplete,
        color: g.color,
      });
    }
  }

  const milestones: Milestone[] = [
    { id: 'ms-designfreeze', rowId: 'row-svcdesign', label: 'Service design frozen', date: d(250) },
    { id: 'ms-platform', rowId: 'row-apigw', label: 'Platform integrated', date: d(390) },
    { id: 'ms-threat', rowId: 'row-threat', label: 'Threat model approved', date: d(110) },
    { id: 'ms-readiness', rowId: 'row-readiness', label: 'Readiness signed off', date: d(500) },
    { id: 'ms-betabuild', rowId: 'row-builds', label: 'Beta', date: d(390) },
    { id: 'ms-rc', rowId: 'row-builds', label: 'RC', date: d(470) },
    { id: 'ms-ga', rowId: 'row-rel', label: 'General availability', date: d(530) },
  ];

  const dependencies: Dependency[] = [
    { id: 'dep-arch-design', from: 'task-sysarch', to: 'task-svcdesign', type: 'finish-to-start' },
    { id: 'dep-design-gw', from: 'task-svcdesign', to: 'task-apigw', type: 'finish-to-start' },
    { id: 'dep-apigw-swcint', from: 'task-apigw', to: 'task-e2e', type: 'finish-to-start' },
    { id: 'dep-failover-case', from: 'task-failover', to: 'task-readiness', type: 'finish-to-start' },
    { id: 'dep-audit-pen', from: 'task-audit', to: 'task-pentest', type: 'finish-to-start' },
    { id: 'dep-beta-csample', from: 'task-beta', to: 'task-rc', type: 'finish-to-start' },
  ];

  return {
    schemaVersion: 1,
    title: 'Pulse 2.0 — platform launch',
    calendar: {
      scale: 'month',
      fiscalYearStart: 1,
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
    },
    rows,
    tasks,
    milestones,
    brackets: [],
    dependencies,
    markers: [{ id: 'mk-gate', type: 'deadline', label: 'Gate review', date: d(420) }],
    style: { theme: initialTheme(), preset: 'default' },
  };
}
