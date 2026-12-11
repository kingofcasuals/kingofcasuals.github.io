"""Exercise the launch identity gate without writing source or public files."""
import copy
import datetime as dt
import poe2_gems as m

_, entries, _, _ = m.ledger_and_manifest(m.render(m.ROOT))
key = "p100-sup-12-feeding-frenzy-ii"
entry = entries[key]
bundle = m.parse((m.ROOT / "data/gem-details-1.0.0.json").read_text(encoding="utf-8"))
record = copy.deepcopy(bundle["records"][key])
record.pop("history", None)
record["sources"] = [next(x for x in record["sources"] if x["kind"] == "official" and x["version"] == "1.0.0")]
record["sources"][0]["scope"] = "full-properties"
today = dt.datetime.now(dt.timezone.utc).date().isoformat()
review = dict(card_title=entry["entity"], source_urls=[record["sources"][0]["url"]], reviewed_on=today)
review["snapshot_sha256"] = m.launch_review_digest(key, "1.0.0", entry, record, review)
proof = dict(version="1.0.0", records={key: record}, identity_review={key: review})
m.check_launch_identity(proof, entries)

def reject(change):
    batch = copy.deepcopy(proof)
    change(batch)
    try:
        m.check_launch_identity(batch, entries)
    except ValueError:
        return
    raise AssertionError("Accepted wrong or unreviewed launch identity")

reject(lambda a: a["identity_review"].clear())
reject(lambda a: a["identity_review"][key].update(card_title="Feeding Frenzy I"))
reject(lambda a: a["records"][key]["stats"][0].update(current=999))
reject(lambda a: a["records"][key]["stats"][0].update(condition="wrong condition"))
reject(lambda a: a["records"][key]["sources"][0].update(passage="wrong matching passage"))
reject(lambda a: a["records"][key]["sources"][0].update(version="0.5.5"))
reject(lambda a: a["records"][key]["sources"][0].update(kind="mirror"))
for target in ("p100-sup-rem-rapid-attacks-iii", "p100-sup-rem-bleeding-iii",
               "p100-sup-12-fan-the-flames", "p100-sk-sys2"):
    def move(a):
        a["records"][target] = a["records"].pop(key)
        a["identity_review"][target] = a["identity_review"].pop(key)
        a["identity_review"][target]["card_title"] = entries[target]["entity"]
        a["identity_review"][target]["snapshot_sha256"] = m.launch_review_digest(
            target, "1.0.0", entries[target], a["records"][target], a["identity_review"][target])
    reject(move)
partials = {k: {name: value for name, value in r.items() if name != "history"}
            for k, r in bundle["records"].items()}
assert {"p100-checked-arc", "p100-sup-12-feeding-frenzy-ii"} <= partials.keys()
assert all(r["coverage"] == "partial" for r in partials.values())
m.check_launch_identity(dict(version="1.0.0", records=partials), entries)
held = (
    ("p100-sup-rem-rapid-attacks-iii", "Rapid Attacks III", "draft_review"),
    ("p100-sup-rem-rapid-attacks-iii", "Frantic Rapid Attacks", "draft_review"),
    ("p100-sup-11-long-fuse", "Long Fuse", "family_or_amendment_review"),
    ("p100-sup-12-fan-the-flames", "Fan the Flames", "family_or_amendment_review"),
)
for target, title, reason in held:
    for scope in ("patch-delta", "full-properties"):
        staged = copy.deepcopy(record)
        staged["entity"] = entries[target]["entity"]
        staged["sources"][0]["scope"] = scope
        staged_review = dict(card_title=title, source_urls=[staged["sources"][0]["url"]], reviewed_on=today)
        staged_review["snapshot_sha256"] = m.launch_review_digest(target, "1.0.0", entries[target], staged, staged_review)
        attempt = dict(version="1.0.0", records={target: staged},
                       identity_review={target: staged_review} if scope == "full-properties" else {})
        try:
            m.check_launch_identity(attempt, entries)
        except ValueError as error:
            assert str(error) == f"Reconcile held launch gem before import: {target} ({reason})"
        else:
            raise AssertionError(f"Accepted directly keyed {scope}: {title}")
print("PASS: launch gem identity, 19 independent rejection checks and all real launch partials")
