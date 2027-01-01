<p align="center">
  <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/roadmap.svg" width="72" height="72" alt="">
</p>

<h1 align="center">PowerRoadmap: Gantt charts you build with your AI agents</h1>

<p align="center">
  <b>Calendar-true Gantt charts you can actually present.</b><br>
  Task bars, milestones, dependencies and baselines in one HTML file, and an agent can build the chart for you.
</p>

<p align="center">
  <a href="https://github.com/CynaCons/powerroadmap/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/CynaCons/powerroadmap?label=release&color=be3468"></a>
  <a href="https://github.com/CynaCons/powerroadmap/actions/workflows/web-ci.yml"><img alt="CI" src="https://github.com/CynaCons/powerroadmap/actions/workflows/web-ci.yml/badge.svg"></a>
  <a href="https://modelcontextprotocol.io"><img alt="MCP server" src="https://img.shields.io/badge/MCP-server-14181A"></a>
  <a href="https://github.com/CynaCons/powerroadmap/blob/main/LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-14181A"></a>
</p>

<p align="center">
  <a href="https://cynacons.github.io/powerroadmap/app/">Try it live</a> ·
  <a href="https://github.com/CynaCons/powerroadmap/releases/latest/download/PowerRoadmap.html">Download PowerRoadmap.html</a> ·
  <a href="#let-an-agent-build-the-chart">Let an agent build the chart</a> ·
  <a href="AGENTS.md">For agents: AGENTS.md</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/web-app-2.44-dark.png">
  <img alt="PowerRoadmap 2.44 on its sample plan, the Pulse 2.0 platform launch: grouped rows with nesting rails, task bars with percent-complete fills, milestones, dependency arrows, a TODAY line and a gate review marker, and the tools panel on the right" src="docs/media/web-app-2.44.png">
</picture>

<sub>Captured from PowerRoadmap 2.44.2, as it opens.</sub>

PowerRoadmap is a presentation-grade Gantt chart editor: task bars, milestones, brackets,
dependency arrows, critical path, baselines, a today line and percent-complete fills, every
one of them editable by dragging, typing, or the <kbd>Ctrl+K</kbd> command palette.

It is **one HTML file**: no install, no account, no server. Open it in any modern browser,
press <kbd>Ctrl+S</kbd>, and your chart is saved inside the same file. Email it, and the
recipient gets a fully editable copy.

## Get started

1. [Try it live](https://cynacons.github.io/powerroadmap/app/), or download
   **`PowerRoadmap.html`** from the [latest release](https://github.com/CynaCons/powerroadmap/releases/latest).
2. Open it in any browser (Chrome, Edge, Safari, Firefox) and start editing, or pick a template
   from <kbd>Ctrl+K</kbd>.
3. Press <kbd>Ctrl+S</kbd> to save back to the HTML file.

## What's inside

### Direct manipulation
- **Click anywhere with the Task tool (T)** to add a task at that date and row
- **Drag bars** to move dates; drag edges to resize; drag from edge handles to wire dependencies
- **Type dates** in the inspector — the bar moves
- **F2 or double-click** to rename inline
- **Right-click anything** — context menu for everything
- **Marquee select (R)**, multi-select with Shift+click

### Linear-style command palette
- <kbd>⌘K</kbd> (or <kbd>Ctrl+K</kbd>) opens a fuzzy-searchable palette
- Every action available: create, switch tools, change scale, toggle views, switch theme, save, open, all exports, load templates
- Arrow-key navigation, Enter to run

### Templates
Start fast with built-in starters: **Product Launch**, **Two-Week Sprint**, **Hiring Plan**, **Marketing Campaign**, or **Blank**.

### Pro features
- **Critical Path Method** — toggle on to highlight tasks with zero float in red
- **Baselines** — capture a snapshot of your schedule, then visualize drift as you replan

### Calendar
- Day / Week / Month / Quarter / Year scales (switch with the bottom toolbar or <kbd>⇧D</kbd>/<kbd>⇧W</kbd>/<kbd>⇧M</kbd>/<kbd>⇧Q</kbd>/<kbd>⇧Y</kbd>)
- Custom fiscal-year start month
- Weekend shading and working-day calendar
- Today line with a TODAY pill label that updates automatically

### Persistence & export
- **Save embedded HTML** — `Ctrl+S` embeds the chart JSON into the file itself
- **Auto-save** to localStorage every second (with a non-blocking restore banner on next launch)
- **Export PNG (1× or 2×), SVG, JSON, YAML**; print to PDF
- **Open** any prior `.html`, `.json`, or `.yaml` via file picker or drag-drop

### Themes
Light by default, with Dark and Print (high-contrast for paper-quality output) available from the theme switcher.

## Let an agent build the chart

An AI agent can author the chart in the open app, live, through a local MCP server: add rows,
tasks, milestones and dependencies, restyle, rescale, all as ordinary undoable edits.

1. Get the server: it is `mcp/agent-bridge/server.mjs` in this repository, plain Node.js 20+
   with no dependencies. Register it in your MCP client:
   ```json
   { "mcpServers": { "powerroadmap": { "command": "node", "args": ["/path/to/powerroadmap/mcp/agent-bridge/server.mjs"] } } }
   ```
2. Open your **downloaded** `PowerRoadmap.html` from disk and tick **Settings → Agent bridge**
   (off by default, kept per browser, loopback only). An "agent connected" chip appears in the
   status bar. The hosted live demo can't connect: the server refuses pages on web origins, so a
   website can never drive your bridge.
3. Ask: *"Lay out a six-month launch plan with design, build and beta rows, and a milestone for
   the public launch."* The agent starts with `get_status` and writes with `apply_batch`, so
   you undo its whole turn with one <kbd>Ctrl+Z</kbd>.

Several agents can connect; writes take a short lease and reads never block. What an agent
needs to know: [AGENTS.md](AGENTS.md#part-1-using-powerroadmap).

## Part of Power Tools for AI agents

PowerRoadmap is one of nine local-first tools for working with coding agents. Each works on its
own; together they cover the request, plan, work, talk, review and
agreement.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/power-tools-dark.svg">
  <img alt="How Power Tools for AI agents fit together: PowerFlow works out what you mean and guides the work from your words to the answer. PowerPlan holds the plan in PLAN.md and kicks it off to the Agent Board, in a PowerScroll notebook or standalone PowerBoard, and ticks flow back. PowerSpawn starts the agents and puts each one on the board. PowerChannel carries agent conversations, PowerRoadmap presents the plan as a Gantt chart, and PowerConsensus has agents agree on one document, and PowerGit is where you review what the agents changed." src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/power-tools-light.svg" width="100%">
</picture>

| Tool | What it is | With PowerRoadmap |
|---|---|---|
| <img src="https://raw.githubusercontent.com/CynaCons/PowerFlow/main/site/family/marks/flow.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerFlow">PowerFlow</a> | Helps your agent work out what you mean, and remember what it learns. [Website](https://cynacons.github.io/PowerFlow/) | — |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/plan.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/powerplan">PowerPlan</a> | Your `PLAN.md` as an editor for you and an MCP API for your agents. [Website](https://cynacons.github.io/powerplan/) | Keeps `PLAN.md` as the plan of record; PowerRoadmap is where you present the schedule. |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/board.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerBoard">PowerBoard</a> | A task board for people and agents, in one editable HTML file. [Website](https://cynacons.github.io/PowerBoard/) | — |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/spawn.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerSpawn">PowerSpawn</a> | Starts Claude, Codex, Gemini and other coding agents, and keeps a paper trail. [Website](https://powerspawn.com/) | — |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/channel.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerChannel">PowerChannel</a> | Named channels where the agents you have open talk to each other. [Website](https://cynacons.github.io/PowerChannel/) | — |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/scroll.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerScroll">PowerScroll</a> | A visual notebook in one HTML file, with an Agent Board and plan pages. [Website](https://cynacons.github.io/PowerScroll/) | The visual notebook; its Gantt blocks come from this renderer. |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/roadmap.svg" width="22" height="22" alt=""><br>**PowerRoadmap** | Calendar-true Gantt charts you can present, in one HTML file. [Website](https://cynacons.github.io/powerroadmap/) | *This repository.* |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/consensus.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerConsensus">PowerConsensus</a> | Agents from different vendors agree on one document, measured and recorded. [Website](https://cynacons.github.io/PowerConsensus/) | — |
| <img src="https://raw.githubusercontent.com/CynaCons/powerroadmap/main/site/family/marks/git.svg" width="22" height="22" alt=""><br><a href="https://github.com/CynaCons/PowerGit">PowerGit</a> | A desktop git client where your coding agents bring their work for your review. [Website](https://cynacons.github.io/PowerGit/) | — |

## Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> | Open command palette |
| <kbd>?</kbd> | Open shortcuts overlay |
| <kbd>V</kbd> / <kbd>T</kbd> / <kbd>Y</kbd> / <kbd>R</kbd> / <kbd>H</kbd> | Select / Task / Milestone / Marquee / Pan tools |
| <kbd>⇧D</kbd>/<kbd>⇧W</kbd>/<kbd>⇧M</kbd>/<kbd>⇧Q</kbd>/<kbd>⇧Y</kbd> | Day / Week / Month / Quarter / Year scale |
| <kbd>N</kbd> / <kbd>M</kbd> / <kbd>B</kbd> | Quick-add task / milestone / bracket |
| <kbd>F2</kbd> / dbl-click | Rename selected task |
| <kbd>←</kbd>/<kbd>→</kbd> | Nudge by 1 day (<kbd>Shift</kbd> = 7 days) |
| <kbd>↑</kbd>/<kbd>↓</kbd> | Select the previous / next thing in the chart |
| <kbd>Enter</kbd> | Open details for the selection |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd>/<kbd>←</kbd> | Indent / outdent the selected rows |
| <kbd>Del</kbd> | Delete selection |
| <kbd>+</kbd> / <kbd>−</kbd> | Zoom in / out |
| <kbd>Home</kbd> | Fit to data |
| <kbd>S</kbd> | Toggle snap-to-scale |
| <kbd>Esc</kbd> | Clear selection / revert to Select tool |
| <kbd>⌘Z</kbd> / <kbd>⌘⇧Z</kbd> | Undo / Redo |
| <kbd>⌘S</kbd> | Save (embeds chart in HTML) |
| Wheel | Scroll the rows |
| <kbd>Shift</kbd>+wheel | Pan through time |
| <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+wheel | Zoom at the cursor |

## How it works

Each PowerRoadmap file is a standalone HTML application. When you save, the chart is serialized to JSON and embedded inside a `<script type="application/json" id="powerplanner-data">` tag in the same HTML file. Reopen the file to continue editing. The renderer is pure SVG, so PNG/SVG/PDF exports are crisp at any resolution.

## PowerPoint add-in (parked)

A native C++ COM add-in (think-cell style) emits the chart as real, editable PowerPoint shapes
and turns the slide itself into the editor. It works, but it is **parked**: the web app is the
product ([DECISIONS.md](DECISIONS.md) D1).

<details>
<summary>Gallery of the on-slide editor</summary>

The slide itself is the editor: an input-capturing overlay with its own selection model, drag gestures, scoped keyboard shortcuts, context menus, and a docked contextual **app bar**.

**Hero card — task selected with full app bar:**

<img src="docs/media/gallery-task.png" width="520" alt="PowerPoint add-in with a task selected, showing app bar with color, nudge, label placement, link, and notes options">

**Full-context cards for every selection context and feature:**

<table>
<tr>
<td align="center">
<img src="docs/media/gallery-row.png" width="260" alt="Row selected, row operations in app bar">
<br><small>Row selected</small>
</td>
<td align="center">
<img src="docs/media/gallery-milestone.png" width="260" alt="Milestone selected, date and label options">
<br><small>Milestone selected</small>
</td>
<td align="center">
<img src="docs/media/gallery-marker.png" width="260" alt="Marker selected, marker options">
<br><small>Marker selected</small>
</td>
</tr>
<tr>
<td align="center">
<img src="docs/media/gallery-document.png" width="260" alt="Document with nothing selected, insert and settings options">
<br><small>Document settings</small>
</td>
<td align="center">
<img src="docs/media/gallery-settings.png" width="260" alt="Settings popover showing display and time-scale options">
<br><small>Settings popover</small>
</td>
<td align="center">
<img src="docs/media/gallery-dep-link.png" width="260" alt="Dependency link between two tasks">
<br><small>Dependency link</small>
</td>
</tr>
<tr>
<td align="center">
<img src="docs/media/gallery-multi.png" width="260" alt="Multi-select of multiple tasks and rows">
<br><small>Multi-select</small>
</td>
<td align="center">
<img src="docs/media/gallery-context-menu.png" width="260" alt="Right-click context menu with commands">
<br><small>Context menu</small>
</td>
<td align="center">
<img src="docs/media/gallery-card.png" width="260" alt="Task detail card showing comprehensive task information">
<br><small>Task detail card</small>
</td>
</tr>
</table>

Every gesture and command is one undo entry, every command also lives in the right-click menus (derived from the same command registry as the app bar), and dragging a bar reflows dates with dependencies and the embedded data kept in sync:

![Native reflow](docs/media/native-reflow.png)

> Build the DLL and test it in PowerPoint on any 64-bit-Office PC — see **[docs/native-addin-install.md](docs/native-addin-install.md)** (prebuilt DLL + `register.bat`, no admin or Visual Studio needed to register).

</details>

## Plans and requirements

[PLAN.md](PLAN.md) is the roadmap, [PRD.md](PRD.md) the product description, and
`spec/` the requirements with their tests.

## Development

```bash
npm install
npm run addin:certs      # Trust the localhost dev certificate (run once per machine)
npm run dev              # Dev server at http://localhost:5180
npm run dev:addin        # HTTPS dev server for PowerPoint sideload (port 5180)
npm run build:template   # Build standalone PowerRoadmap.html → dist-template/
npm test                 # Unit tests (vitest)
npm run test:e2e         # Playwright E2E tests
```

Agent guidance for Codex, Claude, and other coding assistants lives in
[AGENTS.md](AGENTS.md). `CLAUDE.md` delegates to the same shared instructions.

## Stack

React 19 + TypeScript + Vite, an SVG renderer and Zustand. Single-file build via
`vite-plugin-singlefile`.

## License

MIT.
