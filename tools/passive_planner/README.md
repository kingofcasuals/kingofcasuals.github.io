# Passive planner release assets

Edit the unbundled planner sources in this directory. Do not hand-edit the digest-named assets under `docs/poe2/passive-map`. Regenerate from repo root:

    python -B tools/build_passive_planner.py --write
    python -B tools/build_passive_planner.py
    node tools/check_passive_allocation.cjs

The normal command builds JS, CSS, the shell and the digest-addressed modules against the pinned checked-in graph. To independently reconstruct that graph, save the exact [GGG preview data.json](https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json) and run:

    python -B tools/build_passive_planner.py --raw /path/to/data.json

That command verifies both the original export digest and the generated graph digest; it does not update to a different GGG data revision. Run `--raw` with `--write` if regenerating the authored output locally. The existing visual-map tree JSON and atlas are separate pins. Check `git status` after generation and commit only the current HTML references and matching immutable assets. Old immutable files are never deleted by the builder.

After building the site with `tools/build_gaming.py`, serve the output on localhost and run:

    GUIDE_BROWSER=chromium node tools/check_passive_planner_browser.cjs http://127.0.0.1:8765/

The test loads the actual built route, and on Chromium uses Playwright touch emulation; that is not a native-device claim. `PLAYWRIGHT_MODULE` and `GUIDE_BROWSER_EXECUTABLE` may point at a locally installed Playwright package and browser executable. CI supplies Playwright. The preview verifies no real client cap or unsupported client-specific allocation rules.
