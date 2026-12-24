# King of Casuals source by EMP1241

This branch is the authoring source. GitHub Pages serves the **built** gaming files on `main`. No framework, Node package installation, backend, or academic portfolio files are needed.

- `docs/poe2/index.html`: common HTML shell. `views/*.html`: seven separate HTML view files, published separately and fetched on first visit. The shared shell preserves existing hash links.
- `docs/poe2/guide.css`: shared styles. `guide.js`: the browser UI and behavior. `ledger.json`: patch catalog; each entry gets a separate source line.
- `docs/poe2/numeric-manifest.json` and `data/gem-details-*.json`: reviewed numerical profiles. Update these via `python -B tools/poe2_gems.py --merge BATCH.json`.

Validate with `python -B tools/poe2_gems.py --check`, `node tools/check_poe2.cjs` and `node tools/check_poe2_reviewed_amendments.cjs`. Build with `python -B tools/build_gaming.py OUTPUT` into a fresh external path. Serve that folder over HTTP to preview.

The built HTML links to a separate stylesheet, ledger, and app; the app links to seven external HTML views with hashed filenames and browser integrity checks. Publish the HTML and all referenced assets and views together; keep previous immutable assets for old tabs. To roll back, restore the previous built index and its referenced assets without deleting the newer immutable files. Do not edit the built HTML to change patch data.

For the linked-view browser checks, serve the fresh build at an HTTP localhost or HTTPS preview root, then run `node tools/check_guide_views_browser.cjs http://127.0.0.1:8769/` with Playwright/Chromium available. Optional `PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE` may point to an existing installation. These checks are separate from the dependency-free build.

For guide changes to Home copy, official source links, or current gem search identities, run these existing Chromium checks against the **same fresh candidate build** before opening the PR. Use the Playwright version pinned by Guide validation; use the same preview root you used for the linked-view check:

```bash
(
  set -e
  export GUIDE_BROWSER=chromium
  preview=http://127.0.0.1:8769/
  for check in check_home_landing_browser check_ggg_umbrella_reference_links_browser check_steam_skill_properties_browser; do
    node "tools/$check.cjs" "$preview"
  done
)
```

## 1.0 gem identity preflight

Run `python -B tools/coverage_compare.py` for the current census, or pass an identity-only JSON file:

```json
{"version":"1.0.0","rows":[{"entity":"Chain II","category":"Support Gems"},{"entity":"Essence Drain","category":"Skills"}]}
```

Run `python -B tools/coverage_compare.py IDENTITIES.json`. Each row can include its own `version` and, for Support Gems only, `variant_rank` 1–4 corresponding to the name’s Roman suffix, not an acquisition tier. Output associates each status with a zero-based input index. Review aliases and held rows manually; do not use this as evidence of source version, numbers, completeness or permission to publish. The preflight reads no external sources and writes no files. Run its regression checks with `python -B tools/check_coverage_compare.py`.

## Faction War (separate Pages route)

Source: `docs/poe2/faction-war/`. The Home event panel and Media reference section link to the standalone map, not a new ledger view. The build copies only its six explicitly allowlisted files and validates the normalized bundled official snapshot. Account identifiers are not retained or published.

- **P0:** Official GGG castle coordinates, deduplicated adjacency, faction and weapon/attack flags, countdown, details, automatic five-minute cache refresh, source timestamps, rejection of malformed/older/conflicting observations, stale/error and last-good state.
- **P1:** Responsive layout, pan/zoom, click and keyboard-selectable castles, shape + color legend, fullscreen where supported, visible focus, mobile touch and reduced-motion behavior.
- **P2:** Observed castle-control shares, cross-faction edges, degree, optional commander density and bounded history playback. This is not a land-area estimate, live combat telemetry, player count or complete capture log.

The upstream endpoint returned HTTP 200 JSON and `Cache-Control: max-age=300` on Dec 24, 2026, but no `Access-Control-Allow-Origin` for the Pages origin. **Do not set the runtime endpoint to GGG's CDN or use third-party public CORS proxies.**

### GitHub-hosted scheduled cache (no new paid service)

The map uses `https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/faction-cache`, a dedicated data-only branch. GitHub Raw serves files cross-origin with a five-minute edge cache and may serve JSON as text/plain. The browser accepts that content type only for this reviewed location and still validates the entire response. This is not an always-on service or a guaranteed five-minute feed: the scheduled collection and GitHub's edge cache can both delay delivery, and GitHub may skip scheduled runs. Source time and stale/failed status remain visible.

The public repository's standard GitHub-hosted Ubuntu runners do not incur compute charges; the collector uses no Actions cache, uploaded artifacts, paid runner, external service or database. The workflow refuses to collect in a private repository. Raw delivery has no freshness or availability SLA. Keep the raw-data branch small: `latest.json`, `history.json`, and up to 576 source-timestamped normalized snapshots; retain only the last good on upstream errors and never fabricate an observation. No accounts are included.

**Release order:** verify the source PR on all browsers; seed the independent `faction-cache` branch with validated live data, verify exact HTTPS files and CORS; install the reviewed `.github/workflows/faction-cache.yml` on the repository's default branch (`main`) through its own reviewed change. GitHub schedules run only from the default branch. The scheduler checks out the reviewed `guide-source` collector, then commits exclusively to `faction-cache`; it never edits the Pages artifact. Do not enable the collector before the source implementation is reviewed and merged. Preserve this single operational workflow on subsequent generated-Pages publications (it is not a page artifact); verify scheduled execution and the data-only ref before releasing the map. Disable the workflow in Actions to stop polling; never delete the last good data branch as a recovery step. GitHub may disable scheduled public workflows after 60 days of inactivity.

`tools/faction_war_cache.py` still provides a standard-library local HTTP service for development or a separately approved host. Its API remains tested, but the website's reviewed transport is now the GitHub static cache.

### Acceptance / release gate

```bash
node tools/check_faction_war_model.mjs
python -B tools/check_faction_war_cache.py
python -B tools/check_faction_war_static_cache.py
python -B tools/build_gaming.py /tmp/koc-war-fresh-site
python -m http.server --bind 127.0.0.1 --directory /tmp/koc-war-fresh-site 8769
# In a second shell, with the pinned browser installed:
node tools/check_faction_war_browser.cjs http://127.0.0.1:8769/
```

The new browser fixture is in both native Chromium and cross-browser partitions. It covers live ownership/weapon flag movement using controlled data, timed auto-refresh, stale recovery, saved history, filters, keyboard access, direct entry and Home/Media navigation at 320/390/1440 px. Run the existing Home/Media/browser regressions, all required CI checks, and a real HTTPS-host/cache-origin smoke test before publishing. Do not claim simulated data, static partition validation, or API reachability establishes a successful browser deployment.
