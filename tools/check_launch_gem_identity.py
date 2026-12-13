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
# This editorial patch clause is not a gem identity and is never eligible for import.
fan_id = "p100-sup-12-fan-the-flames"
fan = partials.pop(fan_id)
assert fan["entity"] == entries[fan_id]["entity"] == "Fan the Flames — cooldown charges"
assert len(fan["sources"]) == 1
fan_source = fan["sources"][0]
assert (fan_source["kind"], fan_source["scope"], fan_source["version"], fan_source["url"]) == (
    "official", "patch-delta", "1.0.0",
    "https://pathofexile2.com/community/post/683/comment/1831#:~:text=Fan%20the%20Flames%3A%20Now%20has%2010%20cooldown%20charges")
assert [(s["key"], s["unit"], s["previous"], s["current"], s["level"], s["quality"], s["source"]) for s in fan["stats"]] == [
    ("stored-cooldown-charges", "number", 5, 10, None, None, fan_source["id"]),
    ("time-to-regain-one-charge", "seconds", .5, .2, None, None, fan_source["id"]),
]
assert not {"p100-sup-sys1-fan-the-flames-i", "p100-sup-sys1-fan-the-flames-ii"} & partials.keys()
try:
    m.check_launch_identity(dict(version="1.0.0", records={fan_id: fan}), entries)
except ValueError as error:
    assert str(error) == f"Reconcile held launch gem before import: {fan_id} (family_or_amendment_review)"
else:
    raise AssertionError("Authored family note unexpectedly became an eligible gem import")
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
