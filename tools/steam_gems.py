"""Build-only joins for the reviewed Steam gem definitions. Never match a skill by title."""
import hashlib
import json
from pathlib import Path

# Canonical JSON of the frozen native projection, excluding only future reviewed bindings.
_SUPPORT_MANIFEST = "d066e09728c045fe752b6dc577d4aae1b4bb1cc8db4ff580f93f17f34d243dc5"
_MANIFEST = "8d8f785171b22be3183beab46e86d1662fc4f1a2a38ee4fdc4b4bbcbddbe004b"


def _digest(value):
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _distinct(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate key in Steam gem data or linked profile")
    return result


def _check_support_fields(row):
    keys = set()
    for field in row["fields"]:
        key = field["key"]
        if key in keys or not key.startswith(f"SG{row['skillGem']}.GE"):
            raise ValueError(f"Invalid Support field key {key}")
        keys.add(key)
        if field["layer"] == "secondary" and not field["trigger"]:
            raise ValueError(f"Missing Support trigger for {key}")
        points = field.get("series")
        if points is not None and [point["level"] for point in points] != list(range(1, 41)):
            raise ValueError(f"Invalid stored Support levels for {key}")
        for point in points or [field]:
            if (not point["text"] or not point["values"] or len(point["values"]) != len(point["units"])
                    or any(type(n) not in (int, float) for n in point["values"])):
                raise ValueError(f"Invalid Support values or units for {key}")
    return keys


def _check_fields(row):
    keys = set()
    for field in row["fields"]:
        key = field["key"]
        if key in keys:
            raise ValueError(f"Repeated Steam gem field {row['name']} {key}")
        keys.add(key)
        levels = field["axis"] == "levels"
        values = field["values"] if levels else [field["value"]]
        template = field.get("template", "")
        pair = "{1}" in template
        if (field["axis"] not in ("levels", "uniform", "constant")
                or len(values) != (20 if levels else 1)
                or not any(v is not None for v in values)
                or (template and template.count("{0}") != 1)
                or (not template and not (field["label"] and field["unit"]))):
            raise ValueError(f"Invalid Steam gem field {row['name']} {key}")
        for value in values:
            if levels and value is None:  # Original position is unavailable, never interpolate.
                continue
            numbers = value if pair else [value]
            if (not isinstance(numbers, list) or len(numbers) != (2 if pair else 1)
                    or any(type(n) not in (int, float) for n in numbers)):
                raise ValueError(f"Invalid Steam gem value {row['name']} {key}")
    return keys


def load_steam_gems(root, entries):
    """Return metadata-keyed rows. Explicit bindings reconcile later official coverage.

    Add bindings[metadata] = {ledgerId, title, reviewSha256, omit} after checking the
    exact linked 1.0 Skill or Support. List only overlapping field keys in omit, or [] after
    verifying no overlap. Pin the review hash of [metadata, ledger, official, prior, omit].
    """
    data = Path(root) / "data"

    def read(name):
        return json.loads((data / name).read_bytes(), object_pairs_hook=_distinct)

    doc = read("steam-gems-27351993.json")
    bindings = doc.pop("bindings")
    rows = doc["records"]
    supports = {k: v for k, v in rows.items() if v.get("kind") in ("Support", "Lineage")}
    original = {k: v for k, v in rows.items() if k not in supports}
    if _digest({**doc, "records": original}) != _MANIFEST or _digest(supports) != _SUPPORT_MANIFEST:
        raise ValueError("Steam 27351993 identity, condition, field or hold changed. Review the projection.")
    if not isinstance(bindings, dict) or bindings.keys() - rows.keys():
        raise ValueError("Unknown Steam gem binding")
    profiles = read("gem-details-1.0.0.json")["records"]
    prior = read("client-observations-1.0.0.2.json")
    skills = _distinct([(e["id"], e) for e in entries
                        if e["ver"] == "1.0.0" and e["cat"] in ("Skills", "Support Gems")])
    titles = {}
    for key, entry in skills.items():
        titles.setdefault((entry["cat"], entry["entity"].casefold()), set()).add(key)
    used = set()
    for metadata, row in rows.items():
        category = "Support Gems" if metadata in supports else "Skills"
        keys = _check_support_fields(row) if metadata in supports else _check_fields(row)
        ledger_id = row["ledgerId"]
        title = row.get("ledgerTitle", row["name"])
        review = row.get("reviewSha256")
        if metadata in bindings:
            binding = bindings[metadata]
            if (not isinstance(binding, dict) or set(binding) != {"ledgerId", "title", "reviewSha256", "omit"}
                    or not isinstance(binding["ledgerId"], str) or not binding["ledgerId"]
                    or (ledger_id and ledger_id != binding["ledgerId"])
                    or not isinstance(binding["title"], str)
                    or binding["title"].casefold() != title.casefold()):
                raise ValueError(f"Invalid explicit Steam gem binding for {metadata}")
            title = binding["title"]
            ledger_id = row["ledgerId"] = binding["ledgerId"]
            omit = binding["omit"]
            if (not isinstance(omit, list) or any(not isinstance(k, str) or k not in keys for k in omit)
                    or len(set(omit)) != len(omit)):
                raise ValueError(f"Invalid Steam gem omission for {metadata}")
            row["fields"] = [field for field in row["fields"] if field["key"] not in omit]
            review = binding["reviewSha256"]
        collision = titles.get((category, row["name"].casefold()), set()) - {ledger_id}
        if collision:
            raise ValueError(f"Review new {category} entry {collision} against {metadata}. Explicit binding required.")
        if not ledger_id:
            continue
        entry = skills.get(ledger_id)
        if not entry or entry["cat"] != category or ledger_id in used or entry["entity"] != title:
            raise ValueError(f"Steam gem ledger mismatch for {metadata} and {ledger_id}")
        used.add(ledger_id)
        if keys:
            source = [entry, profiles.get(ledger_id), prior.get(ledger_id)]
            expected = _digest([metadata, *source, omit] if metadata in bindings else source)
            if review != expected:
                raise ValueError(f"Review overlap for {metadata} and {ledger_id}. reviewSha256={expected}")
    return rows
