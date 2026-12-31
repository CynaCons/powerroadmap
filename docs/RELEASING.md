# Releasing PowerRoadmap

The canonical runbook for the PowerRoadmap web application and its GitHub Pages
site. Read it before changing a version, creating a tag, or diagnosing a
deployment. After a deployment, update [`DEPLOYMENTS.md`](DEPLOYMENTS.md) from
**observed** production state, never from what you expect to be true.

The format mirrors PowerScroll's, by owner directive — see
[`../DECISIONS.md`](../DECISIONS.md) D5.

## Release surfaces

| Change | GitHub app release | GitHub Pages |
|---|---:|---:|
| Application code in `src/` | Yes | Yes, from `main` |
| Single-file build config (`vite.export.config.ts`) | Yes | Yes |
| Landing site content in `site/` | No | Yes, from `main` |
| Root-only dev or build dependency | Usually no | Yes, after push |
| Documentation only | No | Only if the site text changes |
| Anything under `native/` | No | No — parked, DECISIONS.md D1 |

Do not release merely because a version-looking file changed. First work out
which deployed surface consumes it.

**Not surfaces yet.** PowerRoadmap publishes nothing to npm and nothing to the
MCP Registry. If the `powerplanner-web` agent bridge ever ships as an
installable package, this runbook gains those two surfaces and their ordering
rules — see PowerScroll's runbook for the shape.

**The bridge ships inside the app.** Since v2.36.0 the agent bridge travels with
every build, the portable single file included (SRS-ABR-052, superseding
SRS-ABR-050). It is inert until the planner ticks Settings → Agent bridge, that
answer is kept per browser and never in the plan, and the socket is loopback
only. Two things follow for a release. The build-output gate now asserts that
the bridge IS present rather than absent, so a build that drops it fails
`tests/unit/bridgeShipped.test.ts`. And the MCP server in `mcp/agent-bridge/` is
no longer dev scaffolding: changing its tool surface changes what every
installed copy can be driven to do, so it is a release-worthy change in its own
right and belongs in the notes.

## Invariants

- **One version source.** `src/version.ts` holds `APP_VERSION`; `package.json`
  mirrors it. `tests/unit/version.test.ts` fails on drift, and `release.yml`
  runs the unit suite before building, so a mismatched version cannot reach a
  published asset.
- **`dist-template/` is rebuilt and committed at every release tag.** The
  committed template is what the tag describes; a stale one makes the release
  unattributable. It was stale from 2026-08-10 to 2026-10-23 and this is why.
- **Never move a tag that published.** Correct forward: ship `+1`.
- **Never release from an open iteration.** Close it first — the release notes
  *are* the closed iterations.
- **Never release with an owner report awaiting its tick.** The owner ticks
  those boxes, not you.
- **Check `gh run list` before dispatching a workflow.** A tag pushed from the
  owner's credentials has already started the build; a second run races it.
- **Never publish bytes that have not been reviewed, tested and committed.**
  Never amend a release commit.
- An instruction to *prepare* a release is not authorization to push a tag.
  Ask.

## Preflight

1. Confirm the surface and the version with the owner.
2. Read `PLAN.md`, the relevant `spec/srs*` rows, `AGENTS.md` and this file.
   Close or explicitly carry every scoped item.
3. `git status --short` — preserve unrelated local changes.
4. Compare local state against [`DEPLOYMENTS.md`](DEPLOYMENTS.md) *and* the live
   services. Do not assume the ledger is current.
5. Review the diff and the dependency delta.

## Application release

1. Finish the iteration: implementation, SRS traceability, tests, and the
   required showcase artifact (`AGENTS.md`).
2. Set `APP_VERSION` in `src/version.ts`, then mirror it:

   ```bash
   npm version <version> --no-git-tag-version
   ```

3. Run the gates and record honest totals — failures, flakes and all:

   ```bash
   npm run lint
   npm test
   npm run test:e2e
   npm run build:template
   ```

4. Smoke-test **both** the dev app and the built template: the chart renders and
   the browser console is clean. Open `dist-template/PowerRoadmap.html` directly
   from the filesystem — the portable build has to work with no server, and that
   is a different code path from `npm run dev`.
5. Verify a round-trip on the built template: save a chart, reopen the saved
   file, confirm the content and the version survive. Persistence covers
   `.html`, `.json` and `.yaml`.
6. Commit the reviewed source together with `dist-template/`, the version
   metadata, `PLAN.md` closures, SRS updates and this ledger. Push only when
   the owner asks.
7. Create and push the annotated tag only when the owner asks.
   `.github/workflows/release.yml` builds and attaches `PowerRoadmap.html`.
8. Verify rather than trusting the workflow's exit text: the release is
   non-draft, `PowerRoadmap.html` is attached with a digest, the asset opens in
   a browser, and Pages completed from the expected commit.
9. Update [`DEPLOYMENTS.md`](DEPLOYMENTS.md) from what you observed.

## Release from main (since 2026-12-03)

Owner, 2026-12-03: "We need a way to make releases. Surface is off." Cloud
agent sessions cannot push tags, so a release that waited for a tag waited for
a particular machine to be on. `release.yml` now creates the tag itself, on
GitHub's side:

- **A merge to `main` is the release** when `src/version.ts` names a version
  with no tag yet. The workflow builds, runs the unit suite, creates
  `v<version>` on the merged commit and attaches `PowerRoadmap.html`. A merge
  whose version is already tagged builds nothing.
- **Backfill** a version that merged but was never tagged with *Run workflow*
  (`workflow_dispatch`): `ref` is the commit whose `src/version.ts` names it;
  set `make_latest` to false when it is older than the current Latest.
- **A hand-pushed `v*` tag** still publishes, and must match `APP_VERSION`.

So the steps under *Application release* stop at step 6 (commit, merge); step 7
happens on its own. Verifying the published bytes (step 8) and the ledger
(step 9) are unchanged and still yours.

## GitHub Pages

`deploy-site.yml` publishes `site/` on any push to `main` that touches it, or
`dist-template/`. The landing page is static HTML on the shared Power tools site
system (`site/family/`, identical in all nine Power tools repos); the workflow
adds the committed single-file build as the live app at `/app/`.

## When a publish fails

Do not overwrite, retag, or guess. Record which surfaces succeeded, correct
forward with a new version where required, and resume from the first incomplete
surface. Record the new failure mode here and as a memory in
`docs/agents/memories/`.

## MCP Registry

`.github/workflows/mcp-registry.yml` runs after every release. It packs the MCP server as `powerroadmap.mcpb`
(`mcpb/`), starts it from the bundle to check that it answers, attaches it to the GitHub Release and
lists that version on the [MCP Registry](https://registry.modelcontextprotocol.io) as
`io.github.CynaCons/powerroadmap`. No npm or PyPI account is involved. `server.json` holds the name, title and
description; the workflow fills in the version, the bundle's URL and its SHA-256.

For a release that exists already, run the workflow by hand with its tag. `publish=false` only builds
and tests. A registry version can't be changed once published: fix a mistake with a new version.
`mcpb/bundle.mjs` is the same file in every Power tools repository.
