# Deployment ledger

**Observed** state of every PowerRoadmap deployment surface. Update it from what
you actually saw — a query, a fetch, a page you opened — never from what a
workflow's exit text implied or from what you expect to be true. The runbook is
[`RELEASING.md`](RELEASING.md).

Repository: `CynaCons/powerroadmap` — renamed from `CynaCons/powerplanner` on
2026-10-28. Observations recorded before that date name the old repository and
are left as they were observed; the old name still resolves.

## Current state — observed 2026-11-02

| Surface | State | Observed |
|---|---|---|
| GitHub release (latest) | `v2.35.0`, non-draft, not prerelease, published 2026-11-02T11:43:13Z from `main` | `gh release view v2.35.0 --json` |
| Release assets | `PowerRoadmap.html` alone — 427,603 bytes | `gh release view --json assets` |
| Asset integrity | `b5f61ae9240de043c7b45a14f393ecdd837201133aba259e2f430e983adfb440`, and **four independent reads agree**: the digest GitHub reports, the downloaded asset, the committed git blob at the tag, and the on-disk template | `gh release download`, `git cat-file blob v2.35.0:dist-template/index.html`, `sha256sum` |
| Published app runs | the downloaded asset opened **straight off the filesystem, no server**, passed all 14 release checks: version 2.35.0 in the bytes, a finger drags a bar 122.6px, the chart is a named tab stop that arrow keys drive, Enter presses a focused button, F2 renames a clicked bar, ctrl-click adds and removes, handles 16×24 / 24×24, 0 of 134 text runs under AA in both themes, today ≠ deadline, the crowded grid held at 0.329 opacity, and a modal keeps focus through 10 Tabs | `scratchpad/verify-v2350.mjs` against the downloaded file |
| Build & Release workflow | `completed/success` for tag `v2.35.0`, 1m39s, run `41438818946` | `gh run list` |
| Web CI | `completed/success` on `main`, 1m49s, run `41438803664` | same |
| GitHub Pages | HTTP 200 at https://cynacons.github.io/powerroadmap/ | `curl` |
| Pages deploy | **none for this release, correctly** — `site/` is untouched by both commits, and `deploy-site.yml` only runs on a push that touches it. Last deploy 2026-10-28. | `git diff --name-only -- site/`, `gh run list --workflow deploy-site.yml` |
| `src/version.ts` | `2.35.0` | repo |
| `package.json` | `2.35.0` — matches | repo |
| `dist-template/index.html` | tracked and rebuilt at the tag; blob and on-disk digests agree and `git status` is clean | repo |
| npm | not a surface — nothing published | DECISIONS.md D5 |
| MCP Registry | `io.github.CynaCons/powerroadmap@2.44.4`, latest, titled "PowerRoadmap: Gantt charts you build with your AI agents", published 2027-01-01. It points at `powerroadmap.mcpb` on release `v2.44.4` (36,377 bytes, `c16bf4e2fd02dbc51413e3605db2720e27ef65f125ff5138280f6c541fe1f122`). Never replace that file: the entry holds its hash | registry API and release API, 2027-01-01 |

### The update routes, re-measured at v2.35.0

| Route | Answer |
|---|---|
| `api.github.com/repos/CynaCons/powerroadmap/releases/latest` | HTTP 200, `v2.35.0` |
| `api.github.com/repos/CynaCons/powerplanner/releases/latest` | HTTP 301 to the above, resolving to `v2.35.0` — the redirect every build before v2.20.0 depends on, still alive |


The bar count moved from 99 at v2.28.0 to 33 here. That is a counting change,
not a regression: 99 was three SVG rects per bar, and 33 agrees with what the
status bar itself reports — `33 tasks`.

### The update routes, re-measured at v2.34.1

All four fetched 2026-10-30 after the release, not inferred:

| Route | Observed |
|---|---|
| `raw…/CynaCons/powerroadmap/main/package.json` | `2.34.1` |
| `api.github.com/repos/CynaCons/powerroadmap/releases/latest` | `v2.34.1` |
| `api.github.com/repos/CynaCons/powerplanner/releases/latest` — the **old** name, which every build before v2.20.0 asks for | `v2.34.1`, through a `301` to `/repositories/1250571066/releases/latest` |
| `raw…/CynaCons/powerroadmap/v2.34.1/dist-template/index.html` | `200`, 419,816 bytes, digest `94356d66…` — identical to the published asset |

The third row is the one that matters: builds in the wild compiled the old
repository name in and cannot be corrected remotely. They still find this
release.

The digest trap below did not spring this time, and the reason is the one the
section gives: `dist-template/index.html` had been written by
`npm run build:template`, so it was LF on disk and matched its own blob. Hashing
the working copy happened to be safe here. It is still the wrong habit — hash
the blob.

### A digest trap on Windows

`core.autocrlf=true` and no `.gitattributes`, so `dist-template/index.html` is
*checked out* with CRLF: at v2.20.0, 378,167 bytes on disk against a
377,854-byte blob. The blob is what the Linux runner checks out and publishes,
so hashing the local working copy gives a different digest and looks like a
failed release. Hash `git cat-file blob HEAD:dist-template/index.html`, not the
file on disk.

It depends on how the file got there, which is why it does not bite every time.
A file written by `npm run build:template` is LF and matches the blob — at
v2.21.0 both were 388,308 bytes and `git status` stayed clean after the rebuild.
A file restored by `git checkout --` is CRLF and does not. So the trap springs
after a checkout, not after a build. A `.gitattributes` pinning the template to
LF would remove the distinction; it is in the backlog.

## Asset names — one file, from v2.22.0

Releases up to and including v2.21.0 carried the single-file app three times,
as `PowerRoadmap.html`, `PowerGantt.html` and `PowerPlanner.html`, on the
reasoning that an installed build looks for the asset name it shipped with and
would be stranded without its own.

That reasoning was wrong, and checking it is what retired the aliases. The
updater does not read the release asset at all: `fetchBuild()` in
`src/utils/updateChecker.ts` fetches
`raw.githubusercontent.com/<repo>/<tag>/dist-template/index.html` and falls back
to the asset only in case the CORS situation ever changes — which it has not,
because release-asset downloads carry no `access-control-allow-origin` header
and a page therefore cannot read one. Every build back to v2.17.0 takes the raw
route. Dropping the aliases strands nothing.

Owner report 2026-10-29, on opening the v2.21.0 release page: three HTML files
that are the same file, and no way to tell which to download. From v2.22.0 the
release publishes `PowerRoadmap.html` only.

`RELEASE_ASSET_NAMES` still lists all three names, newest first, and should
stay that way: the matcher runs in an old build reading a *new* release, and
has to recognise at least one name it knows.

What cannot be dropped is the **old repository name**. `api.github.com/repos/
CynaCons/powerplanner/releases/latest` is still what every build before v2.20.0
asks for, and it resolves only because GitHub redirects a renamed repository.
That redirect is the single point of failure for those builds; re-measure it at
every release. At v2.28.0 it returned `v2.28.0`; at v2.34.1 it returned
`v2.34.1`, as a `301` to `/repositories/1250571066/releases/latest`.

GitHub also attaches a source zip and tarball to every release automatically.
They cannot be removed, and they are not ours.

## The rename — done 2026-10-28

`CynaCons/powerplanner` → `CynaCons/powerroadmap`, on the owner's approval. It
had been held back because the updater ships inside every saved file and cannot
be fixed retroactively, so a rename that broke either route would strand every
build in the wild.

The prediction, measured 2026-10-27 against `facebook/jest` as a proxy, and the
outcome, measured against this repository within minutes of renaming it:

| Route, asked under the OLD name | Predicted | Observed 2026-10-28 |
|---|---|---|
| `api.github.com/repos/<old>/releases/latest` | 301 with CORS on the redirect | **301** to `/repositories/1250571066/releases/latest`, `access-control-allow-origin: *` on the 301 **and** on the followed 200 |
| `raw.githubusercontent.com/<old>/main/package.json` | 200, no redirect | **200**, `access-control-allow-origin: *`, no redirect |
| `github.com/<old>/releases/latest/download/PowerRoadmap.html` | not measured | **200** after redirects, resolves to `release-assets.githubusercontent.com` |

So every build in the wild keeps updating through the old name, and the site's
download buttons keep working from old links. `GITHUB_REPO` in
`src/utils/updateChecker.ts` moved to the new name for builds from v2.20.0 on.

### What the rename did break: the old Pages URL

| URL | Observed 2026-10-28 |
|---|---|
| https://cynacons.github.io/powerplanner/ | **404**, with no `Location` — GitHub issues no Pages redirect for a renamed project site |
| https://cynacons.github.io/powerroadmap/ | 200 |

Anyone holding a link to the old landing page gets a 404. Nothing in the app
depends on it — the updater never touches Pages — so no build is stranded, but
the link is dead and only a placeholder repository at the old name, serving a
redirect page, would revive it. Not done; it is a new public surface and the
owner's call.

## Which releases can update themselves

| Release | Carries the updater | Note |
|---|---|---|
| v2.17.0 | **yes** | first build that can update itself |
| v2.16.0 | no | tagged at `b900c6f`, before the updater landed in `842ee92` |
| v2.11.0 and earlier | no | no assets at all |

Verified against the published build, not the repo: fetching
`v2.17.0/dist-template/index.html` returns 363,694 bytes containing
`Check for updates`, `raw.githubusercontent` and `powerplanner-update-check`;
the same fetch at `v2.16.0` contains none of them.

A build without an updater has to be replaced by hand — the updater ships
inside each saved file, so it cannot be delivered retroactively.

### Observed: a real v2.19.0 build finding v2.20.0 across the rename

The point of the gate (PLAN.md v2.17.1) was to see an installed build update
itself rather than argue that it could. Done 2026-10-28, and made harder on
purpose by running it *after* the rename.

`PowerRoadmap.html` was downloaded from the published **v2.19.0** release — a
build with `GITHUB_REPO = 'CynaCons/powerplanner'`, the OLD name, compiled in
and unchangeable. Served over `http://localhost:5181` so the page had a real
origin, with the 6-hour check cache cleared first. Pressing **Check for
updates** produced:

```json
{"available":true,"latestVersion":"2.20.0",
 "downloadUrl":"https://github.com/CynaCons/powerroadmap/releases/download/v2.20.0/PowerRoadmap.html",
 "releaseUrl":"https://github.com/CynaCons/powerroadmap/releases/tag/v2.20.0",
 "tag":"v2.20.0"}
```

and the dialog offered "Update to 2.20.0". Note what the old build resolved:
it asked under the old name and GitHub handed back URLs carrying the **new**
one, so it follows the rename without knowing the name changed.

The fetch the update would then perform was run in that same page, against the
old name, and returned 200 with `<div id="root">` present — `fetchBuild`'s own
acceptance guard — carrying `2.20.0`.

**Not exercised:** the final write. Served over http there is no file handle,
so `performUpdate` takes the download branch, and that was left for the owner
to click. Everything up to the write is observed; the write itself is browser
plumbing and independent of the rename.

### Observed: a real v2.28.0 build finding v2.34.1

Done 2026-10-30, immediately after publishing v2.34.1, and it goes further than
the v2.19.0 run above: this time the bytes the updater would install were
hashed inside the page.

The published **v2.28.0** asset was served over `http://localhost:5198`. Not a
simulation — no module stubbed, no checker logic re-implemented. The gear button
in that build's own header, then **Check for updates** inside its Settings
dialog, which is where the control lives in a build that predates the side
panel. The dialog then read `Version 2.34.1 is available.` with a primary button
labelled `Update to 2.34.1`.

| What | Observed |
|---|---|
| The build's own version | `2.28.0`, from its Settings dialog and its status bar |
| `UpdateInfo` the UI call produced | `available: true`, `latestVersion: 2.34.1`, `tag: v2.34.1`, and both URLs carrying the **new** repository name |
| Which build asked | the cache entry it wrote has `forVersion: "2.28.0"` |
| The release API from the page | `200`, `tag_name: v2.34.1`, asset `PowerRoadmap.html` 419,816 bytes |
| The route `fetchBuild` takes | `200`, `text/plain`, 419,816 bytes |
| `looksRight()`, the guard it applies | `<div id="root">` present |
| **The bytes it would install** | in-page SHA-256 `94356d66…` — **identical to the published asset** |
| CORS | nothing blocked; both cross-origin bodies were readable, which is the proof |

`access-control-allow-origin` read back as `null` on both responses. That is not
a missing header: ACAO is not a CORS-safelisted response header, so page JS
cannot read it by design. The evidence is that the bodies were readable at all —
a wrong ACAO throws `TypeError: Failed to fetch` instead.

**Still not exercised:** the write. `performUpdate` was never called and the
button was never clicked. Served over http there is no file handle, so it would
take the download branch anyway. The read side is now proven to the byte; the
write remains the owner's click.

## Update route — the one the in-app updater uses

Verified live on 2026-10-26, not inferred:

```
curl -I https://raw.githubusercontent.com/CynaCons/powerplanner/v2.16.0/dist-template/index.html
  → HTTP 200, 355,051 bytes
  → access-control-allow-origin: *
```

That header is why this route exists. Release-asset downloads do not carry it,
so a page cannot fetch them (DECISIONS.md D9). If this route ever stops
serving, updating breaks for every build already in the wild.

## What this ledger made visible

**Fixed 2026-10-26.** Every tag from v1.0.0 to v2.11.0 had zero assets, so the
single-file HTML the product *is* had never been published. `v2.16.0` is the
first release to carry one.

Its first run failed, on its own tag: the SRS-ABR-050 portable-build gate read
`dist-template/PowerRoadmap.html`, which the same change had made an untracked
artifact, and `npm test` ran before `npm run build:template`. Nothing had
published — no release object, no assets — so the tag was recut rather than
burning a version. The gate now reads the committed `index.html` and the
workflow builds before testing.

**The published app is three iterations behind the code.** Tag `v2.11.0` predates
the v2.12 legibility work and the v2.13 command-bar work (C0 and C1, committed
2026-08-07 and 2026-08-10). `dist-template/` was last built 2026-08-10 and does
not include anything since.

**CI history is misleading.** The only workflow that ran on code pushes was
`native-pure`, and it failed on all five of its last runs — `ilammy/msvc-dev-cmd`
cannot find vcvars on the current `windows-latest` image. The web app had no CI
at all. As of 2026-10-23 `native-pure` is manual-dispatch only while native is
parked, and `web-ci.yml` covers lint, unit, build and the single-file build.

## History

| Date | Surface | Version | Note |
|---|---|---|---|
| 2026-12-03 | GitHub release | v2.39.0 | Nested sections and a row panel that reads at a glance. **First release published without a tag push**: cloud agent sessions are refused tag pushes and the owner's machine was off (owner: "We need a way to make releases. Surface is off"), so `release.yml` now runs on push to `main` and creates `v<APP_VERSION>` itself when no such tag exists (PR #5). Merging PR #5 at `300c300` published it: Build & Release run 47226959127 success, tag `v2.39.0` on `300c300`, published 2026-12-03T23:24:55Z, marked Latest. Carries v2.38.0's nested sections (PR #3: sections inside sections to any depth, collapse/indent/summary/move/delete over the whole subtree, `update_row` refusing loops) and v2.39.0's panel work (PR #4: names on the first lane, a rail per open section, a hidden-row count on a collapsed one). Verified from the published bytes: PowerRoadmap.html, 476806 bytes, sha256 236bedcc7c94a4ca..., and three reads agree &mdash; GitHub's digest, the downloaded asset and the committed `dist-template/index.html` at `300c300`. The downloaded file opened from disk: footer v2.39.0, 7 section rails, Wrap in a new section put Database migration at depth 2, no console errors. Gates before merge: tsc -b clean, eslint 0 errors, 596 unit tests across 74 files; e2e on desktop Chromium 214 passed and 3 failed (two fail identically on main without the change in the cloud environment; one dark-contrast check failed under load and passes alone); tablet and mobile not run, no WebKit in the cloud container. **v2.38.0 was not published on its own.** A `workflow_dispatch` backfill at `22a2a4e` (run 47227144670) built and tested green but its Create GitHub Release step got HTTP 403 "Resource not accessible by integration", twice; the push-triggered run with the same token permissions succeeded, so the refusal is specific to a dispatch started from the agent's GitHub App. Its contents ship inside v2.39.0, as v2.29.0&ndash;v2.34.0 shipped inside v2.34.1. Pages not redeployed: nothing under `site/` changed. |
| 2026-12-09 | GitHub release | v2.40.0 | The row panel resizes freely, by mouse, pen or touch (PR #7, SRS-LAY-066). Owner report: "I can't resize freely the left side panel" &mdash; a drag stopped at 520px, a chart under 600px pinned a chosen width to 120px, and pen/touch never reached the divider. Merging PR #7 at `bb3199b` published it: Build & Release run 48226008555 success, tag `v2.40.0`, published 2026-12-09T04:08:59Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 477486 bytes, sha256 e64a94aedb541c65..., equal to GitHub's digest and to the committed `dist-template/index.html` at `bb3199b`. The downloaded file opened from disk: footer v2.40.0, divider dragged to 850px, no console errors. Gates before merge: tsc -b clean, eslint 0 errors, 600 unit tests; e2e desktop Chromium 217 passed, 2 failed (the same two that fail on main in the cloud environment); tablet and mobile not run, no WebKit in the cloud container. Pages not redeployed: nothing under `site/` changed. Showcase: https://claude.ai/artifact/JhcZNRw97akH7AiZq4ndbM |
| 2026-12-09 | GitHub release | v2.40.1 | A hovered row keeps its section's nesting rail (PR #9, SRS-LAY-069). Owner report: "the highlight hides the lines to show the nested levels" &mdash; the rails were drawn under the rows and the row hover fill is opaque. Merging PR #9 at `40eb8c1` published it: Build & Release run 48392749226 success, tag `v2.40.1`, published 2026-12-09T20:03:15Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 477627 bytes, sha256 7b10011d3ab77941..., equal to GitHub's digest and to the committed `dist-template/index.html` at `40eb8c1`; the bytes carry 2.40.1. Gates before merge: tsc -b clean, eslint 0 errors, 600 unit tests; e2e desktop Chromium 218 passed, 3 failed (the same three fail on main in the cloud environment); the new hover-rail test red on the old code, green now; tablet and mobile not run, no WebKit. Pages not redeployed: nothing under `site/` changed. Showcase: https://claude.ai/artifact/R31Fe5Nh71yK4Xus83Lygk |
| 2026-12-10 | GitHub release | v2.41.0 | Work package names read in every theme, at a size the planner picks (PR #11, SRS-LAY-070, SRS-THEME-010). Owner report: "the visibility is a bit low for the tasks item in the left ... it's very small ... maybe just the option to increase the police" &mdash; names were 11px in `--color-text-soft`. Now `--color-row-text` (contrast on the sheet light 5.8 &rarr; 11.6:1, dark 7.2 &rarr; 12.2:1, print 12.6 &rarr; 18.9:1) and a Row text size Small/Medium/Large (11/13/15px), default Medium, in the side panel and Settings, with a `set_row_text_size` operation. Merging PR #11 at `24cb5ce` published it: Build & Release run 48477372659 success, tag `v2.41.0`, published 2026-12-10T05:11:02Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 479307 bytes, sha256 b28e161fa852f53d..., equal to GitHub's digest and to the committed `dist-template/index.html` at `24cb5ce`; the bytes carry 2.41.0 and `--color-row-text`. Gates before merge: tsc -b clean, eslint 0 errors, 611 unit tests; e2e desktop Chromium 222 passed, 2 failed (the same two fail on main in the cloud environment); tablet and mobile not run, no WebKit. Pages not redeployed: nothing under `site/` changed. Showcase: https://claude.ai/artifact/1GAt9aK9Sp9Q5dnZFugZsH |
| 2026-12-14 | GitHub release | v2.42.0 | Everything a person does, an agent can do (PR #17, SRS-EDIT-092, SRS-LAY-071, SRS-ABR-080..086). Owner, 2026-12-14: "every interaction that can be done by the user should also be doable by MCP", buttons at the top of the left panel, the white gap under the header, and collapsible left and right panels. New ops `set_row_separator`, `add_row` index, `indent_row`, `outdent_row`, `add_section`; new tools `set_view_options`, `export_document`; `new_document` templates; a row panel toolbar in the header corner sending only DocOps; both panels fold to a 36px rail. Merging PR #17 at `416499e` published it: Build & Release run 49380139793 success, tag `v2.42.0`, published 2026-12-14T20:05:22Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 498147 bytes, sha256 0353f63fa353a3c3..., equal to GitHub's digest and to the committed `dist-template/index.html` at `416499e`; the bytes carry 2.42.0, `rowbar` and `export_document`. Gates before merge: tsc -b clean, eslint 0 errors, 631 unit tests; e2e desktop Chromium 230 passed, 2 failed (the same two fail on main in the cloud environment); tablet and mobile not run, no WebKit. Showcase: https://claude.ai/artifact/KVkRzrSME35rScuJL6R9Zf |
| 2026-12-14 | GitHub release | v2.43.0 | The app wears the family Roadmap mark (PR #18, SRS-LAY-072). Owner asked for logo and title proposals and picked B, "Milestone": the rose family tile with two stepped bars ending in a milestone diamond, Recursive Casual wordmark outlined to paths, "Roadmap" in rose; dark theme draws the light rose tile with an ink glyph. Favicon, add-in icons and `site/family/marks/roadmap.svg` + `power.js` carry the same mark; the six other family sites got the same glyph (PowerBoard #7, PowerChannel #8, PowerScroll #68, PowerSpawn #14, PowerConsensus #3, powerplan #8; site-only, no releases). Merging PR #18 at `c41e9df` published it: Build & Release run 49381834745 success, tag `v2.43.0`, published 2026-12-14T20:13:18Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 509449 bytes, sha256 1d32a51e18941b2a..., equal to GitHub's digest and to the committed `dist-template/index.html` at `c41e9df`; the bytes carry 2.43.0 and the milestone glyph, and no longer the old gradient stop `#7c83ff`. Gates before merge: tsc -b clean, eslint 0 errors, 635 unit tests; e2e desktop Chromium 230 passed, 2 failed (the same two fail on main in the cloud environment); tablet and mobile not run, no WebKit. Pages: the landing-site deploy for `c41e9df` first failed in deploy-pages ("No artifacts named github-pages", a GitHub-side fetch error); re-running the failed job succeeded. Showcase: https://claude.ai/artifact/7o8gytobZikutnmBFjGWQc#artboard-Shipped |
| 2026-12-14 | GitHub release | v2.44.0 | Update rewrites the open file and reloads, as PowerScroll's does (PR #21, SRS-PERS-042). Owner: "I don't see the reload option". With no HTML file bound (opened by double-click, or bound to .json), Update now asks for the file with the page's own name suggested, rewrites it and reloads; another file is written and named; cancel changes nothing and says so. Merging PR #21 at `7276154` published it: Build & Release run 49396941048 success, tag `v2.44.0`, published 2026-12-14T21:28:21Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 511151 bytes, sha256 a7334ba6eb226684..., equal to GitHub's digest and to the committed `dist-template/index.html` at `7276154`; raw @v2.44.0 carries 2.44.0 and the new picker note. Gates before merge: tsc clean, 641 unit tests; e2e desktop Chromium 229 passed, 3 failed (the same three fail on main in the cloud environment); real Chromium on a file:// plan with a stubbed picker wrote 524 KB and reloaded, light and dark. Merge needed the owner's tap on a card. |
| 2026-12-14 | GitHub release | v2.44.1 | The bridge lists only agents that are really there (PR #24, SRS-ABR-074..077). Owner: the bridge "always list[s] lots of agents that are not real". Causes: the hub's upgraded sockets are half-open, so a departed peer's FIN arrived as `end` and `close` never fired, keeping every peer that ever joined listed; bridge processes ignored stdin ending and outlived their agents (now exit on stdin end or a vanished parent); every session in the repo attaches via `.mcp.json`, so Settings now names only agents that called a tool in the last 10 minutes and counts the rest. Also: only the hub writes the token file and only its owner removes it. Merging PR #24 at `921d3b9` published it: Build & Release run 49417724322 success, tag `v2.44.1`, published 2026-12-14T23:18:34Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 512499 bytes, sha256 a94da85ef5a62a7f..., equal to GitHub's digest and to the committed `dist-template/index.html` at `921d3b9`; the bytes carry 2.44.1 and "not using this plan". Gates before merge: tsc -b clean, eslint 0 errors, 647 unit tests; e2e desktop Chromium 230 passed, 5 skipped, 0 failed; Web CI green. Merge needed the owner's tap on a card. Showcase: https://claude.ai/artifact/MYaPy3qTwkj5KD3EEo5nb8 |
| 2026-12-15 | GitHub release | v2.44.2 | A neutral sample plan (PR #27): the built-in sample, README hero and site screenshot now show the "Pulse 2.0 — platform launch" plan instead of the old domain-specific sample; same shape (7 streams, 33 packages, 7 milestones, shared row). Merging PR #27 at `d93d385` published it: Build & Release run 49615322765 success, tag `v2.44.2`, published 2026-12-15T18:30:09Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 512469 bytes, sha256 d01fb62ba3ab3e57..., equal to the committed `dist-template/index.html` at `d93d385`. Gates before merge: tsc -b clean, eslint 0 errors, 647 unit tests; e2e desktop Chromium 231 passed, 5 skipped, 1 failed (insert-tool armed chip, already failing on main in the cloud); Web CI green. |
| 2027-01-01 | GitHub release | v2.44.4 | The title says what the tool does (PR #41): "PowerRoadmap: Gantt charts you build with your AI agents" on the site, in the README and as the MCP Registry title, because the bare name drowns in gaming results. The app is v2.44.3 with a new version number. Merging PR #41 at `c9b12a9` published it: Build & Release run 53115222419 success, tag `v2.44.4`, published 2027-01-01T08:50:17Z. PowerRoadmap.html, 512469 bytes, sha256 cbee9af051b91789...: GitHub's digest equals the committed `dist-template/index.html`, which opens without page errors. 649 unit tests and Web CI green. Pages deploy run 53115222468 success; the live page shows the new title. |
| 2026-12-31 | GitHub release | v2.44.3 | No web page can join the bridge as an agent (PR #39, SRS-ABR-046). A sandboxed frame on any site sends `Origin: null` as a plan opened from disk does, and could announce itself as an agent; reproduced as a failing test first. Merging PR #39 at `0a9e7db` published it: Build & Release run 52956419014 success, tag `v2.44.3`, published 2026-12-31T11:30:11Z, marked Latest. Verified from the published bytes: PowerRoadmap.html, 512469 bytes, sha256 9e11bfdc1165e139..., equal to the committed template, opens without page errors; the downloaded bundle answered a foreign origin with 403, closed a `null` origin that said peer-hello, and let an agent process in. 649 unit and 231 desktop e2e tests passed; tablet and phone projects not run (no WebKit in the cloud session). |
| 2026-11-04 | GitHub release | v2.37.1 | The row separator made findable, a day after it shipped. Owner report: "where can I set it? I don't see where I can." It was in the Settings dialog alone while its four neighbours sat in the side panel's DOCUMENT section; an audit of both surfaces found those three controls were the only settings reachable from one and not the other. The panel carries it now, between Delimiters and Weekends; the command palette, which had no entry containing the word "separator" anywhere, has four that set it directly; and both surfaces read one option list (`app/lookChoices.ts`) instead of the hand-written pair per setting that let this happen. SRS-SET-015 holds them to one list of aria-labels, negative-controlled by renaming the panel's group and watching the guard fail. Separately: `npx tsc --noEmit` was found to check **zero files** &mdash; the root tsconfig is solution-style, `"files": []` with project references &mdash; and had been reported as "tsc clean" in earlier release notes. The real check, `tsc -b`, caught three real errors in this change at once and is now an `npm run typecheck` script. Verified from the published bytes: PowerRoadmap.html, 474287 bytes, sha256 993a9e76aeef2786..., and **four independent reads agree** &mdash; GitHub's reported digest, the downloaded asset, the committed blob at the tag, and the on-disk build. Downloaded, served and opened: v2.37.1, 33 bars, all five look controls present in the panel, dotted between every row drew 38 rules against 6 for sections only, no console errors. Gates: typecheck clean under `tsc -b`, eslint 0 errors, 580 unit tests across 73 files with 6 new, 34 e2e passed and 1 skipped across the 5 reachable specs; Build & Release run 41889321026 and Web CI both success. GitHub marked this Latest correctly without intervention. Pages not redeployed: nothing under `site/` changed. Not run: the tablet and mobile projects. |
| 2026-11-04 | GitHub release | v2.37.0 | Six owner asks over two days. A bar takes "no fill" as a colour &mdash; white paper framed by a dashed outline &mdash; alongside black and eight more vibrant hues, with the original eight kept first so existing plans keep their colours; a milestone can take a colour of its own. The rule between rows is configurable in style, width and scope, and travels with the plan. The row menu leads with Add row above/below and collapses one-entry-per-section into a single Move; rows reorder by dragging, pointer or finger, a section carrying its children. Four faults fixed in the marker band, including a CHROME_H of 52 reserving room for a command bar that is a grid column &mdash; measured after, the gap below the band is 0px, down from 52. One defect no test could catch: the first separator drew at 1.23:1 against the sheet, invisible to anyone who switched it on; a chosen rule now measures 2.74:1 light and 4.25:1 dark. Verified from the published bytes: PowerRoadmap.html, 472604 bytes, sha256 b9facc234ed0ec66..., identical to the committed template and the local build. Gates on the changed surface only, at the owner's request: tsc clean, eslint 0 errors and 18 warnings, 574 unit tests across 72 files with 21 new, 98 e2e across the 15 reachable specs, and the touch reorder proved on the phone project; Web CI green on the pushed commit. Not run: the tablet and mobile projects in full. |
| 2026-11-03 | GitHub release | v2.36.0 | Settings, the agent bridge and the MCP brought to PowerScroll's behaviour. Settings is now one scrolling page of five sections beside an index, and it narrows to a tab strip; the bridge ships in the portable build behind consent kept in localStorage and off by default; the MCP hosts a hub with a write lease, and an agent's edit now reaches the screen without a refresh. Verified from the published bytes: PowerRoadmap.html, 464908 bytes, sha256 c3b2abf7cadeaa9d..., byte-identical to the committed template and the local build; downloaded, served and opened &mdash; 33 bars, 40 rows, footer v2.36.0, settings opens with Agent bridge reading Off, no console errors. Gates: tsc clean, eslint 0 errors and 17 warnings, 553 unit tests across 68 files, e2e 358 passed and 241 skipped by project with 7 crashed WebKit targets that re-ran 69 passed and 0 failed once 129 leaked browser processes were killed; Web CI green on the pushed commit. GitHub first marked v2.35.1 Latest because its build finished 27 seconds later, so Latest was moved to v2.36.0 by hand. Pages was not redeployed: nothing under site/ changed. |
| 2026-11-03 | GitHub release | v2.35.1 | A plan survives being saved, opened and printed. Committed 2026-11-02 and then left unpushed for a day while the suite was being chased, so it reached users only now, alongside v2.36.0. PowerRoadmap.html, 429433 bytes, non-draft. |
| 2026-11-02 | GitHub release | v2.35.0 | An independent polish round plus the unreleased v2.34.2. Touch and the keyboard reach the chart; Enter presses focused buttons; modals keep focus; F2, ctrl-click, the selection counts and the right-click Delete all corrected; row deletion stops leaving dangling dependencies; the grid, the deadline colour, small-text contrast and empty bars all read. 93 defects found across six measured dimensions, 64 behaviours confirmed sound, 22 fixed; the rest are in the backlog. Full e2e before the tag: 543 reported, 303 passed, 239 skipped by project, 1 failed — a dark-theme contrast assertion that did not reproduce and that the published bytes disprove at 0 of 134 under AA. |
| 2026-10-30 | GitHub release | v2.34.1 | Six closed iterations since v2.28.0: the save round-trip repaired, the controls moved to a side panel, multi-row selection, mark placement, label editing and bar styling. Full e2e before the tag — 444 reported, 252 passed, 192 skipped by project, 0 failed — and it took three runs, the first two red on real defects. Nine commits; the last published tag had been v2.28.0, so v2.29.0–v2.34.0 were never tagged and ship inside this one. |
| 2026-10-29 | GitHub release | v2.28.0 | Six iterations from the owner's live walkthrough. First release to publish one asset instead of three. e2e not run before the tag, by the owner's instruction. |
| 2026-10-28 | GitHub release | v2.21.0 | Last release to carry the three byte-identical aliases. |
| 2026-08-07 | GitHub release | v2.11.0 | Web agent bridge. No assets attached. |
| 2026-05-27 | GitHub release | v2.3.0 | No assets attached. |
| 2026-05-27 | GitHub release | v2.0.0 | No assets attached. |
| 2026-05-27 | GitHub release | v1.0.1 | No assets attached. |
| 2026-05-27 | GitHub release | v1.0.0 | No assets attached. |
