# King of Casuals source by EMP1241

This branch is the authoring source. GitHub Pages serves the **built** gaming files on `main`. No framework, Node package installation, backend, or academic portfolio files are needed.

- `docs/poe2/index.html`: common HTML shell. `views/*.html`: seven separate page templates, assembled to preserve the existing hash links and instant navigation.
- `docs/poe2/guide.css`: shared styles. `guide.js`: the browser UI and behavior. `ledger.json`: patch catalog; each entry gets a separate source line.
- `docs/poe2/numeric-manifest.json` and `data/gem-details-*.json`: reviewed numerical profiles. Update these via `python -B tools/poe2_gems.py --merge BATCH.json`.

Validate with `python -B tools/poe2_gems.py --check`, `node tools/check_poe2.cjs` and `node tools/check_poe2_reviewed_amendments.cjs`. Build with `python -B tools/build_gaming.py OUTPUT` into a fresh external path. Serve that folder over HTTP to preview.

The built HTML links to separate stylesheet, ledger, and app files with hashed filenames and browser integrity checks. Publish the HTML and all referenced assets together; keep previous immutable assets for old tabs. To roll back, restore the previous built index and its referenced assets without deleting the newer immutable files. Do not edit the built HTML to change patch data.
