"""King of Casuals: validate and merge reviewed numerical gem/item batches.

No scraping or guessing: source extraction and completeness require review.
Usage: python tools/poe2_gems.py --check
       python tools/poe2_gems.py --merge reviewed-batch.json
       python tools/poe2_gems.py --review-digest reviewed-batch.json stable-id
Complete profiles require review of the entire current official source.
Set coverage_review scope=all-current-source-properties-no-inference,
source_ids (the reviewed full-properties sources), and reviewed_on (ISO date).
After independent review, put the printed digest in coverage_review.snapshot_sha256.
Computing a digest does not check the source, mark it reviewed or write files.
For new 1.0 full-properties evidence, independently confirm the exact GGG card
and stats before adding identity_review[stable-id] to the batch. Set card_title,
source_urls and reviewed_on, then record the output of --identity-digest BATCH ID
in identity_review[stable-id].snapshot_sha256. This is separate from a complete-
coverage review and does not automatically verify GGG's site.
The batch is a schema_version=1 envelope with version and records. Revision
and history are maintained by this tool. Unknown values must be JSON null.
Only existing ledger IDs are accepted; unmatched catalogue entries must be
reconciled separately, never manufactured as balance changes.
"""
import argparse
import copy
import datetime as dt
import hashlib
import json
import math
import re
from pathlib import Path
from urllib.parse import urlsplit

from coverage_compare import CATEGORIES as LAUNCH_GEM_CATEGORIES, risk as launch_gem_risk
from render_guide import escape_json, render, render_source_files

ROOT = Path(__file__).resolve().parents[1] / "docs/poe2"
CATEGORIES = {"Skills", "Support Gems", "Unique Items", "Weapons", "Uniques & Items"}
STATES = {"changed", "unchanged", "newly_disclosed", "removed", "reworked"}
COVERAGE = {"partial", "complete"}
VERSION = re.compile(r"^(\d+)\.(\d+)\.(\d+)(?:([a-z]+)(\d+)?)?$", re.I)
LEDGER = re.compile(r"(?m)^const DATA = (\{.*\});$")
MANIFEST = re.compile(r"(?m)^const NUMERIC_DETAILS = (\{.*\});$")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_object(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj, f"Duplicate JSON key: {key}")
        obj[key] = value
    return obj


def parse(text):
    return json.loads(text, object_pairs_hook=unique_object,
                      parse_constant=lambda s: (_ for _ in ()).throw(ValueError("Non-finite value: " + s)))


def text(value):
    return isinstance(value, str) and bool(value.strip())


def day(value, optional=False):
    if optional and value is None:
        return True
    try:
        return isinstance(value, str) and dt.date.fromisoformat(value).isoformat() == value
    except (ValueError, TypeError):
        return False


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def numeric(value):
    return value is None or number(value) or (
        isinstance(value, list) and len(value) == 2 and all(number(x) for x in value) and value[0] <= value[1])


def level(value):
    return value is None or (type(value) is int and value >= 0)


def version_key(value):
    major, minor, patch, suffix, serial = VERSION.fullmatch(value).groups()
    return (
        int(major), int(minor), int(patch),
        (suffix or "").casefold(),
        int(serial) if serial is not None else -1,
    )


def safe_source(source, ver):
    require(isinstance(source, dict), "Source must be an object")
    for k in ("id", "section", "passage", "url"):
        require(text(source.get(k)), "Missing source " + k)
    require(source.get("kind") in {"official", "mirror"}, "Unverified sources cannot be published")
    require(source.get("scope") in {"patch-delta", "full-properties", "historical-profile"}, "Unknown source scope")
    url = urlsplit(source["url"])
    require(url.scheme == "https" and url.hostname and not url.username and not url.password, "Source must be HTTPS")
    if source["kind"] == "official":
        require(url.hostname in {"pathofexile2.com", "www.pathofexile2.com", "pathofexile.com", "www.pathofexile.com", "web.poecdn.com"}, "Official source host not recognized")
    require(day(source.get("observed")), "Missing observation date")
    require(day(source.get("publication_date"), True), "Invalid publication date")
    require(isinstance(source.get("version"), str) and VERSION.fullmatch(source["version"]), "Missing source version")
    if source["scope"] != "historical-profile":
        require(source["version"] == ver, "Do not import stale data as current patch")
    return source["id"]


COVERAGE_REVIEW_SCOPE = "all-current-source-properties-no-inference"
REVIEW_FIELDS = {"scope", "source_ids", "reviewed_on", "snapshot_sha256"}
STAT_FIELDS = {"key", "label", "unit", "modifier", "previous", "current",
               "level", "quality", "condition", "component", "state", "source", "previous_source"}
PROPERTY_FIELDS = {"text", "source"}


def coverage_review_digest(snapshot, ver, entry_id):
    """Fingerprint the exact reviewed snapshot; this is not evidence or a signature."""
    review = snapshot["coverage_review"]
    payload = {
        "entry_id": entry_id, "version": ver,
        "review": {k: review[k] for k in REVIEW_FIELDS - {"snapshot_sha256"}},
        "profile": {k: snapshot[k] for k in (
            "entity", "category", "coverage", "coverage_note", "sources", "stats", "properties")},
    }
    serialized = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def check_complete_review(snapshot, ver, entry_id, source_map):
    review = snapshot.get("coverage_review")
    require(isinstance(review, dict) and review.keys() == REVIEW_FIELDS,
            "Complete requires explicit coverage_review metadata")
    require(review["scope"] == COVERAGE_REVIEW_SCOPE, "Complete requires an all-properties, no-inference review")
    require(day(review["reviewed_on"]) and all(review["reviewed_on"] >= s["observed"] for s in source_map.values()),
            "Coverage review cannot predate its sources")
    ids = review["source_ids"]
    require(isinstance(ids, list) and ids and all(text(x) for x in ids) and len(ids) == len(set(ids)),
            "Invalid coverage review source IDs")
    stats, props = snapshot["stats"], snapshot["properties"]
    full = {s["id"] for s in source_map.values() if s["scope"] == "full-properties"}
    used = {s["source"] for s in stats if s["current"] is not None}
    used.update(p["source"] for p in props)
    require(any(source_map[key]["kind"] == "official" for key in full & used),
            "Complete requires used current full-properties evidence from GGG")
    require(set(ids) == full and full <= used, "Complete must review and use every cited full-properties source")
    require(all(s.keys() <= STAT_FIELDS and (
        s["current"] is not None or (s["state"] == "removed" and source_map[s["source"]]["scope"] == "patch-delta"))
        for s in stats) and all(p.keys() == PROPERTY_FIELDS for p in props),
        "Complete cannot include assumed fields or unknown current values")
    digest = review["snapshot_sha256"]
    require(text(entry_id) and isinstance(digest, str) and re.fullmatch(r"[a-f0-9]{64}", digest)
            and digest == coverage_review_digest(snapshot, ver, entry_id),
            "Coverage review does not match this exact record")


def validate_snapshot(snapshot, ver, entry_id=None):
    require(snapshot.get("coverage") in COVERAGE, "Invalid coverage")
    require(text(snapshot.get("coverage_note")), "Explain coverage scope")
    sources = snapshot.get("sources")
    require(isinstance(sources, list) and sources, "Missing sources")
    source_ids = [safe_source(s, ver) for s in sources]
    require(len(source_ids) == len(set(source_ids)), "Duplicate source ID")
    source_map = {s["id"]: s for s in sources}
    stats = snapshot.get("stats")
    props = snapshot.get("properties")
    require(isinstance(stats, list) and isinstance(props, list) and bool(stats or props), "No properties to publish")
    keys = set()
    for s in stats:
        require(isinstance(s, dict), "Stat must be an object")
        for k in ("key", "label", "unit", "modifier", "component", "source"):
            require(text(s.get(k)), "Missing stat " + k)
        require(isinstance(s.get("condition"), str), "Missing condition (use empty string if none)")
        require("level" in s and "quality" in s and level(s["level"]) and level(s["quality"]), "Invalid gem level / quality")
        require(s.get("state") in STATES, "Invalid stat state")
        require("previous" in s and "current" in s and numeric(s["previous"]) and numeric(s["current"]), "Use finite numbers, ordered ranges or null")
        require(s["source"] in source_map and source_map[s["source"]]["version"] == ver
                and source_map[s["source"]]["scope"] != "historical-profile",
                "Current stat requires a matching current source")
        if "previous_source" in s:
            baseline = source_map.get(s["previous_source"])
            require(
                baseline is not None
                and baseline["scope"] == "historical-profile"
                and version_key(baseline["version"]) < version_key(ver)
                and s["previous"] is not None,
                "Previous source must be an earlier historical version",
            )
        else:
            require(s["previous"] is None or source_map[s["source"]]["scope"] == "patch-delta",
                    "Prior values need explicit patch-delta evidence or a separately cited baseline")
        old, new, state = s["previous"], s["current"], s["state"]
        if state == "changed":
            require(old is not None and new is not None and old != new, "Changed requires distinct known values")
        elif state == "unchanged":
            require(old is not None and old == new, "Unchanged requires equal known values")
        elif state == "newly_disclosed":
            require(old is None and new is not None, "New disclosure is not a balance change")
        elif state == "removed":
            require(old is not None and new is None, "Removed requires prior value and explicit removal")
        else:
            require(old is not None or new is not None, "Empty rework")
        key = tuple(s[k] for k in ("key", "component", "level", "quality", "condition", "unit", "modifier"))
        require(key not in keys, "Duplicate stat identity: " + str(key))
        keys.add(key)
    for p in props:
        require(isinstance(p, dict) and text(p.get("text")) and p.get("source") in source_map
                and source_map[p["source"]]["version"] == ver
                and source_map[p["source"]]["scope"] != "historical-profile",
                "Property missing current-version source")

    if snapshot["coverage"] == "complete":
        check_complete_review(snapshot, ver, entry_id, source_map)


def validate_bundle(bundle, ver, entries):
    require(bundle.get("schema_version") == 1 and bundle.get("version") == ver, "Invalid schema or patch version")
    require(type(bundle.get("revision")) is int and bundle["revision"] >= 1, "Invalid revision")
    records = bundle.get("records")
    require(isinstance(records, dict), "Records must be keyed by stable ledger ID")
    for entry_id, record in records.items():
        e = entries.get(entry_id)
        require(e is not None and e["ver"] == ver, "Unmatched ID (reconcile before import): " + entry_id)
        require(e["cat"] in CATEGORIES and record.get("category") == e["cat"] and record.get("entity") == e["entity"],
                "Entity/category mismatch: " + entry_id)
        validate_snapshot(record, ver, entry_id)
        history = record.get("history", [])
        require(isinstance(history, list), "Invalid history")
        for snapshot in history:
            validate_snapshot(snapshot, ver, entry_id)
            require(type(snapshot.get("superseded_in_revision")) is int and 1 < snapshot["superseded_in_revision"] <= bundle["revision"],
                    "Invalid history revision")


def ledger_and_manifest(html):
    dm, mm = LEDGER.search(html), MANIFEST.search(html)
    require(dm is not None and mm is not None, "Ledger or manifest missing")
    data, manifest = parse(dm[1]), parse(mm[1])
    entries = {e["id"]: e for e in data["entries"]}
    require(len(entries) == len(data["entries"]), "Duplicate ledger IDs")
    require(all(e["ver"] in {p["ver"] for p in data["patches"]} for e in entries.values()), "Orphan ledger patch")
    return data, entries, manifest, mm


def check_all(html, override=None):
    data, entries, manifest, _ = ledger_and_manifest(html)
    versions = {p["ver"] for p in data["patches"]}
    paths = set()
    total = 0
    for ver, spec in manifest.items():
        require(ver in versions and VERSION.fullmatch(ver), "Manifest version is not indexed")
        require(spec.get("file") == f"data/gem-details-{ver}.json", "Unexpected path in manifest")
        paths.add(spec["file"])
        bundle = override[ver] if override and ver in override else parse((ROOT / spec["file"]).read_text(encoding="utf-8"))
        validate_bundle(bundle, ver, entries)
        require(spec["revision"] == bundle["revision"], "Manifest/bundle revision mismatch")
        require(spec["records"] == {k: r["coverage"] for k, r in bundle["records"].items()}, "Manifest coverage mismatch")
        total += len(bundle["records"])
    on_disk = {p.relative_to(ROOT).as_posix() for p in (ROOT / "data").glob("gem-details-*.json")}
    require(on_disk <= paths, "Unindexed numerical data file")
    print(f"PASS: {len(entries)} stable ledger IDs; {total} linked numerical profiles; {len(manifest)} versioned bundles")
    return data, entries, manifest


LAUNCH_RENAMES = {
    "p100-sk-4": "Shockburst Shards",
    "p100-sup-3-brutality-iii-brute-force": "Pure Brutality",
    "p100-checked-nova-projectiles-ii-burst-nova": "Burst Nova",
}
LAUNCH_SYSTEM_ROWS = {"p100-sk-sys1", "p100-sk-sys2", "p100-sk-sys4", "p100-sk-sys5", "p100-sk-sys6"}


def launch_review_digest(key, version, entry, record, review):
    body = {
        "entry_id": key, "version": version,
        "row": {k: entry.get(k) for k in ("entity", "cat", "verdict", "source_status")},
        "review": {k: v for k, v in review.items() if k != "snapshot_sha256"},
        "profile": {k: v for k, v in record.items() if k != "history"},
    }
    encoded = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def check_launch_identity(batch, entries):
    if batch["version"] != "1.0.0":
        return
    reviews = batch.get("identity_review", {})
    require(isinstance(reviews, dict), "Invalid launch identity review")
    required = set()
    for key, record in batch["records"].items():
        require(isinstance(record, dict), "Invalid launch profile: " + key)
        # Apply the same holds to direct stable-ID uploads as to preflight name matching.
        entry = entries.get(key, {})
        if entry.get("ver") == "1.0.0" and entry.get("cat") in LAUNCH_GEM_CATEGORIES:
            disposition = launch_gem_risk(entry)
            require(disposition == "eligible_identity",
                    f"Reconcile held launch gem before import: {key} ({disposition})")
        candidates = record.get("sources", [])
        require(isinstance(candidates, list) and all(isinstance(x, dict) for x in candidates),
                "Invalid launch sources: " + key)
        sources = [x for x in candidates if x.get("scope") == "full-properties"]
        if not sources:
            continue
        required.add(key)
        review = reviews.get(key, {})
        title = entry.get("entity", "")
        if " → " in title:
            title = LAUNCH_RENAMES.get(key) if LAUNCH_RENAMES.get(key) == title.rsplit(" → ", 1)[-1] else None
        require(title and " — " not in title and key not in LAUNCH_SYSTEM_ROWS
                and entry.get("cat") in {"Skills", "Support Gems"} and entry.get("ver") == "1.0.0"
                and entry.get("verdict") not in {"DRAFT", "REMOVED"}
                and entry.get("source_status", "").startswith(("Checked against ", "Confirmed")),
                "Reconcile unresolved, retired, or non-card row first: " + key)
        require(isinstance(review, dict) and set(review) == {
                    "card_title", "source_urls", "reviewed_on", "snapshot_sha256"}
                and review["card_title"] == title and day(review["reviewed_on"])
                and review["reviewed_on"] <= dt.datetime.now(dt.timezone.utc).date().isoformat(),
                "Missing or incorrect reviewed official card title or review date: " + key)
        require(all(x.get("kind") == "official" and x.get("version") == "1.0.0"
                    and day(x.get("observed")) and x["observed"] <= review["reviewed_on"] for x in sources),
                "Full profile requires original, current GGG evidence: " + key)
        urls = review["source_urls"]
        require(isinstance(urls, list) and all(text(u) for u in urls)
                and len(set(urls)) == len(urls) and set(urls) == {x.get("url") for x in sources},
                "Reviewed source URLs do not match this exact card: " + key)
        require(review["snapshot_sha256"] == launch_review_digest(key, batch["version"], entry, record, review),
                "Reviewed launch profile changed: " + key)
    require(set(reviews) == required, "Review keys must match launch full-profile batch")


def merge(path, *, test_only=False):
    html = render(ROOT)
    _, entries, manifest = check_all(html)
    _, _, _, match = ledger_and_manifest(html)
    batch = parse(Path(path).read_text(encoding="utf-8"))
    ver = batch.get("version")
    require(batch.get("schema_version") == 1 and isinstance(ver, str) and VERSION.fullmatch(ver), "Invalid batch header")
    require(isinstance(batch.get("records"), dict) and batch["records"], "Empty batch")
    if not test_only:
        check_launch_identity(batch, entries)
    rel = f"data/gem-details-{ver}.json"
    prior = parse((ROOT / rel).read_text(encoding="utf-8")) if ver in manifest else {"schema_version": 1, "version": ver, "revision": 0, "records": {}}
    candidate = dict(prior, records=prior["records"].copy())
    candidate["revision"] += 1
    changed = 0
    for key, value in batch["records"].items():
        require(isinstance(value, dict) and not value.get("history"), "Batch must not replace history")
        record = copy.deepcopy(value)
        record.pop("history", None)
        old = prior["records"].get(key)
        if old:
            old_current = {k: v for k, v in old.items() if k != "history"}
            if old_current == record:
                continue
            require(not (old["coverage"] == "complete" and record.get("coverage") == "partial"),
                    "Coverage downgrade requires separate reviewed correction")
            record["history"] = old.get("history", []) + [dict(old_current, superseded_in_revision=candidate["revision"])]
        else:
            record["history"] = []
        candidate["records"][key] = record
        changed += 1
    if not changed:
        print("No numerical changes; no files written")
        return
    validate_bundle(candidate, ver, entries)
    manifest[ver] = {"file": rel, "revision": candidate["revision"], "records": {k: v["coverage"] for k, v in candidate["records"].items()}}
    new_html = html[:match.start(1)] + escape_json(manifest) + html[match.end(1):]
    check_all(new_html, {ver: candidate})
    target = ROOT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(candidate, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "numeric-manifest.json").write_text(escape_json(manifest) + "\n", encoding="utf-8", newline="\n")
    print(f"Staged {changed} reviewed profiles for {ver}; existing ledger rows and IDs unchanged. Run publication gates before committing.")


def self_test():
    html = render(ROOT)
    _, entries, manifest, _ = ledger_and_manifest(html)
    for ver, spec in manifest.items():
        bundle = parse((ROOT / spec["file"]).read_text(encoding="utf-8"))
        if not bundle["records"]:
            continue
        key = next(iter(bundle["records"]))
        def reject(change):
            test = copy.deepcopy(bundle)
            change(test)
            try:
                validate_bundle(test, ver, entries)
            except ValueError:
                return
            raise AssertionError("Invalid batch passed validation")
        reject(lambda b: b["records"].update({"nonexistent-id": b["records"][key]}))
        reject(lambda b: b["records"][key].update(entity="Wrong entity"))
        if bundle["records"][key]["coverage"] == "partial" and not any(s["scope"] == "full-properties" for s in bundle["records"][key]["sources"]):
            reject(lambda b: b["records"][key].update(coverage="complete"))
        if bundle["records"][key]["stats"]:
            reject(lambda b: b["records"][key]["stats"].append(copy.deepcopy(b["records"][key]["stats"][0])))
            reject(lambda b: b["records"][key]["stats"][0].update(current="invented"))
        break
    print("PASS: reject unmatched IDs, wrong entity, unsupported completeness, duplicate and invalid stats")


PROFILE_FLAG = "const NUMERIC_PROFILE_ASSETS = false;"
PROFILE_ASSET_DIRECTORY = Path("data/gem-profile-assets")
SAFE_PROFILE_ID = re.compile(r"[a-z0-9][a-z0-9-]*", re.ASCII)


def emit_public_profiles(root):
    """Build independently fetchable profiles in the disposable Pages artifact."""
    root = Path(root)
    index = root / "index.html"
    html = index.read_text(encoding="utf-8")
    require(html.count(PROFILE_FLAG) == 1, "Missing or repeated profile asset marker")
    _, entries, manifest, manifest_match = ledger_and_manifest(html)
    dest = root / PROFILE_ASSET_DIRECTORY
    require(not dest.exists(), "Profile assets must be generated, not source files")
    count = 0
    for ver, spec in manifest.items():
        require(VERSION.fullmatch(ver) and spec["file"] == f"data/gem-details-{ver}.json",
                "Unexpected numerical bundle path")
        bundle = parse((root / spec["file"]).read_text(encoding="utf-8"))
        validate_bundle(bundle, ver, entries)
        require(bundle["revision"] == spec["revision"]
                and spec["records"] == {k: r["coverage"] for k, r in bundle["records"].items()},
                "Cannot publish a mismatched profile manifest")
        folder = dest / ver / f"r{bundle['revision']}"
        folder.mkdir(parents=True)
        spec['assets'] = {}
        for entry_id, record in bundle["records"].items():
            require(SAFE_PROFILE_ID.fullmatch(entry_id), "Not a safe profile filename")
            data = {"schema_version": 1, "version": ver, "revision": bundle["revision"],
                    "id": entry_id, "record": record}
            payload = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
            digest = hashlib.sha256(payload).hexdigest()
            (folder / f"{entry_id}.{digest}.json").write_bytes(payload)
            spec["assets"][entry_id] = digest
            count += 1
    html = (html[:manifest_match.start(1)]
            + json.dumps(manifest, ensure_ascii=False, separators=(",", ":"))
            + html[manifest_match.end(1):])
    index.write_text(html.replace(PROFILE_FLAG, PROFILE_FLAG.replace("false", "true"), 1),
                     encoding="utf-8")
    print(f"PASS: {count} independently fetchable game profiles generated")


def source_regression_test():
    fixture_id = "synthetic-gem"

    def reject(snapshot, version, expected, entry_id=fixture_id):
        try:
            validate_snapshot(snapshot, version, entry_id)
        except ValueError as error:
            if str(error) == expected:
                return
            raise AssertionError(f"Expected {expected!r}, got {str(error)!r}") from error
        raise AssertionError(f"Expected rejection: {expected}")

    ver = "1.0.0a2"
    full = {
        "id": "full", "kind": "official", "scope": "full-properties",
        "version": ver, "observed": "2026-12-08", "publication_date": None,
        "url": "https://pathofexile2.com/test-only-not-a-real-gem-card", "section": "Synthetic gem card",
        "passage": "Test-only level and quality properties.",
    }
    delta = dict(full, id="delta", scope="patch-delta")
    prior = dict(full, id="prior", scope="historical-profile", version="1.0.0a")
    stat = {
        "key": "additional-projectiles", "label": "Additional projectiles",
        "unit": "number", "modifier": "flat", "component": "main", "condition": "",
        "level": 20, "quality": 0, "source": "delta",
        "previous": None, "current": 0, "state": "newly_disclosed",
    }
    partial = {
        "entity": "Synthetic gem", "category": "Skills",
        "coverage": "partial", "coverage_note": "Synthetic fixture only",
        "sources": [full, delta, prior], "stats": [stat], "properties": [],
    }
    complete = dict(partial, coverage="complete")
    def reviewed(snapshot, **overrides):
        snapshot = copy.deepcopy(snapshot)
        snapshot["coverage_review"] = dict({
            "scope": COVERAGE_REVIEW_SCOPE, "source_ids": ["full"],
            "reviewed_on": "2026-12-08",
        }, **overrides)
        snapshot["coverage_review"]["snapshot_sha256"] = coverage_review_digest(snapshot, ver, fixture_id)
        return snapshot

    validate_snapshot(partial, ver)
    reject(dict(complete, stats=[dict(stat, source="full")]), ver,
           "Complete requires explicit coverage_review metadata")
    reject(reviewed(complete), ver, "Complete requires used current full-properties evidence from GGG")
    numeric_complete = dict(complete, stats=[dict(stat, source="full")])
    good = reviewed(numeric_complete)
    validate_snapshot(good, ver, fixture_id)
    validate_snapshot(reviewed(dict(complete, stats=[], properties=[
        {"text": "Requires a bow.", "source": "full"},
    ])), ver, fixture_id)
    reject(reviewed(numeric_complete, source_ids=["delta"]), ver,
           "Complete must review and use every cited full-properties source")
    reject(reviewed(numeric_complete, reviewed_on="2026-12-07"), ver,
           "Coverage review cannot predate its sources")
    mirror = dict(full, kind="mirror", url="https://example.invalid/test-only")
    reject(reviewed(dict(numeric_complete, sources=[mirror, delta, prior])), ver,
           "Complete requires used current full-properties evidence from GGG")
    bad = copy.deepcopy(good)
    bad["stats"][0]["current"] = 1
    reject(bad, ver, "Coverage review does not match this exact record")
    reject(good, ver, "Coverage review does not match this exact record", entry_id="other-gem")
    reject(reviewed(dict(numeric_complete, stats=[dict(numeric_complete["stats"][0], assumed=True)])),
           ver, "Complete cannot include assumed fields or unknown current values")
    removed = dict(stat, key="old-property", previous=1, current=None, state="removed")
    validate_snapshot(reviewed(dict(numeric_complete, stats=numeric_complete["stats"] + [removed])), ver, fixture_id)

    changed = dict(stat, previous=1, previous_source="prior", state="changed")
    cases = [
        ("0.5.10", "0.5.9", True),
        ("0.5.9", "0.5.10", False),
        ("1.10.0", "1.9.0", True),
        ("1.0.0a", "1.0.0", True),
        ("1.0.0", "1.0.0a", False),
        ("1.0.0b", "1.0.0a10", True),
        ("1.0.0a10", "1.0.0a2", True),
        ("1.0.0a2", "1.0.0a10", False),
        ("1.0.0a2", "1.0.0A2", False),
    ]
    for current_version, prior_version, allowed in cases:
        snapshot = dict(partial, stats=[changed], sources=[
            dict(delta, version=current_version), dict(prior, version=prior_version),
        ])
        if allowed:
            validate_snapshot(snapshot, current_version)
        else:
            reject(snapshot, current_version, "Previous source must be an earlier historical version")


def stress_test():
    """Exercise the real merge path on a disposable copy, never on live data."""
    import contextlib
    import io
    import tempfile
    from unittest.mock import patch

    html = render(ROOT)
    _, entries, _, _ = ledger_and_manifest(html)
    ver = "1.0.0"
    candidates = [e for e in entries.values()
                  if e["ver"] == ver and e["cat"] in {"Skills", "Support Gems"}]
    require(len(candidates) >= 100, "Too few rows to exercise release-sized intake")
    source = {"id": "fixture", "kind": "mirror", "scope": "full-properties",
              "version": ver, "observed": "2026-12-08", "publication_date": None,
              "url": "https://example.invalid/test-only",
              "section": "Synthetic test", "passage": "Never publish these fixture values."}
    records = {}
    for e in candidates:
        rows = [
            {"key": key, "label": key, "unit": "number",
             "modifier": "flat", "component": "base", "condition": "",
             "level": lev, "quality": qual, "previous": None,
             "current": lev + qual, "state": "newly_disclosed", "source": "fixture"}
            for lev in range(1, 21) for qual in (0, 20)
            for key in ("damage", "cost", "duration")
        ]
        records[e["id"]] = {"entity": e["entity"], "category": e["cat"],
                            "coverage": "partial", "coverage_note": "Synthetic test only",
                            "stats": rows, "properties": [], "sources": [source]}
    # The current overlay is pinned to six exact historical Mana endpoints.
    # Preserve those source rows in the disposable merge instead of relaxing
    # the renderer or replacing them with invented stress values.
    anchored = parse((ROOT / "data/gem-current-observations-1.0.1.json").read_text(encoding="utf-8"))["records"]
    original = parse((ROOT / "data" / f"gem-details-{ver}.json").read_text(encoding="utf-8"))["records"]
    seed_records = {}
    for key in anchored:
        old = [r for r in original[key]["stats"] if r["key"] == "mana-cost" and r["level"] == 20]
        refs = [r for r in original[key]["sources"] if r["id"] == "ggg-1211"]
        require(len(old) == len(refs) == 1 and key in records, "Missing pinned stress baseline: " + key)
        seed = copy.deepcopy(records[key])
        seed.update(stats=copy.deepcopy(old), sources=copy.deepcopy(refs), history=[])
        seed_records[key] = seed
        records[key]["stats"].extend(copy.deepcopy(old))
        records[key]["sources"].extend(copy.deepcopy(refs))
    sample = next(key for key in records if key not in seed_records)
    envelope = {"schema_version": 1, "version": ver, "records": records}

    def verify(ok, problem):
        if not ok:
            raise AssertionError(problem)

    with tempfile.TemporaryDirectory(prefix="poe2-gem-test-") as folder:
        root = Path(folder)
        import shutil
        for name in render_source_files(ROOT):
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, root / name)
        manifest_file = root / "numeric-manifest.json"
        target = root / "data" / f"gem-details-{ver}.json"
        seed_bundle = {"schema_version": 1, "version": ver, "revision": 1, "records": seed_records}
        target.write_text(json.dumps(seed_bundle, ensure_ascii=False) + "\n", encoding="utf-8")
        manifest_file.write_text(json.dumps({ver: {"file": f"data/{target.name}", "revision": 1,
                                                  "records": {k: "partial" for k in seed_records}}}) + "\n",
                                 encoding="utf-8")
        batch = root / "synthetic-batch.json"
        batch.write_text(json.dumps(envelope), encoding="utf-8")
        with patch.multiple(__name__, ROOT=root), contextlib.redirect_stdout(io.StringIO()):
            merge(batch, test_only=True)
            first = parse(target.read_text(encoding="utf-8"))
            stage = root / "staging"
            stage.mkdir()
            (stage / "index.html").write_bytes(render(root).encode("utf-8"))
            (stage / "data").mkdir()
            (stage / "data" / target.name).write_bytes(target.read_bytes())
            emit_public_profiles(stage)
            published_html = (stage / "index.html").read_text(encoding="utf-8")
            published = ledger_and_manifest(published_html)[2][ver]
            profile_dir = stage / PROFILE_ASSET_DIRECTORY / ver / f"r{first['revision']}"
            generated = list(profile_dir.glob("*.json"))
            verify(len(published["assets"]) == len(records) and all(
                hashlib.sha256(f.read_bytes()).hexdigest() == f.stem.rsplit(".", 1)[-1]
                for f in generated), "Published addresses must match content hashes")
            one = parse((profile_dir / f"{sample}.{published['assets'][sample]}.json").read_text(encoding="utf-8"))
            verify(len(generated) == len(records) and one["record"] == first["records"][sample]
                   and one["revision"] == first["revision"] and one["id"] == sample,
                   "Published profile assets do not match the canonical bundle")
            verify("const NUMERIC_PROFILE_ASSETS = true;" in (stage / "index.html").read_text(encoding="utf-8")
                   and PROFILE_FLAG in render(root),
                   "Profile serving must only be enabled in the published artifact")
            verify(len(first["records"]) == len(records), "Batch lost or duplicated profiles")
            for key, record in first["records"].items():
                synthetic = [r for r in record["stats"] if r["source"] == "fixture"]
                verify(len(synthetic) == 120, "Synthetic stress rows lost: " + key)
            for key, seed in seed_records.items():
                verify([r for r in first["records"][key]["stats"] if r["source"] == "ggg-1211"] == seed["stats"]
                       and [r for r in first["records"][key]["sources"] if r["id"] == "ggg-1211"] == seed["sources"],
                       "Pinned historical evidence changed in stress merge: " + key)
            verify(LEDGER.search(render(root))[1] == LEDGER.search(html)[1],
                   "Numerical batch edited the patch ledger")
            before = (manifest_file.read_bytes(), target.read_bytes())
            merge(batch, test_only=True)
            verify(before == (manifest_file.read_bytes(), target.read_bytes()), "Identical reimport changed files")

            revised = copy.deepcopy(records[sample])
            revised["stats"][0]["current"] += 1
            batch.write_text(json.dumps({**envelope, "records": {sample: revised}}), encoding="utf-8")
            merge(batch, test_only=True)
            after = parse(target.read_text(encoding="utf-8"))
            history = after["records"][sample]["history"]
            verify(after["revision"] == first["revision"] + 1
                   and len(history) == 1
                   and history[0]["stats"][0] == first["records"][sample]["stats"][0],
                   "Revision did not preserve the prior snapshot")
            before = (manifest_file.read_bytes(), target.read_bytes())

            for invalid_source, prior in [({**source, "version": "0.5.5"}, False),
                                          ({**source, "scope": "historical-profile"}, False),
                                          (source, True)]:
                invalid = copy.deepcopy(revised)
                invalid["sources"] = [invalid_source]
                if prior:
                    invalid["stats"][0].update(state="changed", previous=0, previous_source="fixture")
                batch.write_text(json.dumps({**envelope, "records": {sample: invalid}}), encoding="utf-8")
                try:
                    merge(batch, test_only=True)
                except ValueError:
                    pass
                else:
                    raise AssertionError("Invalid source or unsupported prior passed merge")
                verify(before == (manifest_file.read_bytes(), target.read_bytes()), "Rejected merge changed files")
            # A legitimate change before or after an unknown ID must not partly publish.
            mixed_valid = copy.deepcopy(revised)
            mixed_valid["stats"][0]["current"] += 1
            unknown = "unindexed-synthetic-gem"
            for pairs in (((sample, mixed_valid), (unknown, mixed_valid)),
                          ((unknown, mixed_valid), (sample, mixed_valid))):
                files = {f.relative_to(root): f.read_bytes() for f in root.rglob("*") if f.is_file() and f != batch}
                batch.write_text(json.dumps({**envelope, "records": dict(pairs)}), encoding="utf-8")
                try:
                    merge(batch, test_only=True)
                except ValueError as error:
                    verify("Unmatched ID" in str(error), "Mixed rejection must identify the unknown row")
                else:
                    raise AssertionError("Mixed batch passed despite an unindexed ID")
                verify(files == {f.relative_to(root): f.read_bytes() for f in root.rglob("*") if f.is_file() and f != batch},
                       "Rejected mixed batch changed the artifact inventory or bytes")
    print(f"PASS: {len(records)} synthetic profiles, {len(records) * 120:,} stat rows; "
          "ledger preserved, repeat import byte-stable, revision preserved, rejected batches wrote nothing")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--check", action="store_true")
    action.add_argument("--merge", type=Path)
    action.add_argument("--review-digest", nargs=2, metavar=("BATCH", "STABLE_ID"))
    action.add_argument("--identity-digest", nargs=2, metavar=("BATCH", "STABLE_ID"))
    args = parser.parse_args()
    if args.identity_digest:
        path, entry_id = args.identity_digest
        batch = parse(Path(path).read_text(encoding="utf-8"))
        require(batch.get("version") == "1.0.0", "Launch identity review only applies to 1.0.0")
        _, entries, _, _ = ledger_and_manifest(render(ROOT))
        print(launch_review_digest(entry_id, batch["version"], entries[entry_id],
                                   batch["records"][entry_id], batch["identity_review"][entry_id]))
    elif args.review_digest:
        path, entry_id = args.review_digest
        batch = parse(Path(path).read_text(encoding="utf-8"))
        ver, snapshot = batch["version"], batch["records"][entry_id]
        require(isinstance(ver, str) and VERSION.fullmatch(ver), "Missing release version")
        print(coverage_review_digest(snapshot, ver, entry_id))
    elif args.check:
        check_all(render(ROOT))
        self_test()
        source_regression_test()
        stress_test()
    else:
        merge(args.merge)
