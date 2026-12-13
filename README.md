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
