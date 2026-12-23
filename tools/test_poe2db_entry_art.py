"""Run: python -B tools/test_poe2db_entry_art.py"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from build_item_catalogue import exact_nonunique_art
from guide_assets import POE2DB_ICON_ONLY_SKILLS

from guide_assets import (POE2DB_CAUTIONED_SUPPORT_ART, POE2DB_MODERN_SKILL_ART, POE2DB_SUPPORT_CARD_TITLE,
                          entry_art_files, entry_art_sizes, validate_art_provenance,
                          validated_art_records, validated_published_art)


HOST = "https://cdn.poe2db.tw/image/"
CARD = "https://poe2db.tw/us/"
KEY = "p100-test-entry"


def metadata(card="Chain_I", patch="1.0.0"):
    return {"source": "poe2db", "card": CARD + card, "patch": patch}


def ledger(category="Support Gems", name="Chain I", card="Chain_I", kind="verified", patch="1.0.0"):
    return {"entries": [{"id": KEY, "cat": category, "entity": name, "ver": patch,
                         "references": [{"kind": kind, "url": CARD + card, "name": name}]}]}


SUPPORT_IMAGE = HOST + "Art/2DItems/Gems/New/NewSupport/ChainSupportGem.webp"
SKILL_IMAGE = HOST + "art/2dart/skillicons/4k/bruteheavystrike.webp"
ITEM_IMAGE = HOST + "Art/2DItems/Belts/Uniques/Keelhaul.webp"
AMULET_IMAGE = HOST + "Art/2DItems/Amulets/Uniques/TheSerpentsEgg.webp"
SHIELD_IMAGE = HOST + "Art/2DItems/Offhand/Shields/Shield07.webp"
QUIVER_IMAGE = HOST + "Art/2DItems/Quivers/Basetypes/QuiverSerrated.webp"
TEMPLATE = Path(__file__).resolve().parents[1] / "docs/poe2/entry-art.mjs"


class ReviewedArtwork(unittest.TestCase):
    def test_bloodvial_announcement_requires_exact_art(self):
        data = Path(__file__).resolve().parents[1] / "docs/poe2/data"
        doc = json.loads((data / "item-catalogue-1.0.0.json").read_text(encoding="utf-8"))
        art = json.loads((data / "item-catalogue-nonunique-art.json").read_text(encoding="utf-8"))
        for name in ("eldra", "komaki", "rithva"):
            key = f"currency:bloodvial-of-{name}:regular"
            with self.subTest(key=key):
                original = exact_nonunique_art(doc, {key: art[key]})[key]
                self.assertEqual(original["edition"], "announcement")
                self.assertNotIn("announcement_source", original)
                other = {**art[key], "image": HOST + "Art/2DItems/Currency/Substitute.webp"}
                self.assertNotIn("edition", exact_nonunique_art(doc, {key: other})[key])


    def stage(self, root, entry, data):
        source = root / "source"
        source.mkdir(exist_ok=True)
        (source / TEMPLATE.name).write_bytes(TEMPLATE.read_bytes())
        (source / "entry-art.json").write_text(json.dumps({KEY: entry}), encoding="utf-8")
        result = entry_art_files(source, data)
        for path, payload in result[2].items():
            asset = root / path
            asset.parent.mkdir(exist_ok=True)
            asset.write_bytes(payload)
        return result

    def test_vetted_namespaces_and_reservations(self):
        for image, cat, name, slug in [
            (SUPPORT_IMAGE, "Support Gems", "Chain I", "Chain_I"),
            (SKILL_IMAGE, "Skills", "Armour Breaker", "Armour_Breaker"),
            (ITEM_IMAGE, "Unique Items", "Keelhaul", "Keelhaul"),
            (AMULET_IMAGE, "Unique Items", "Serpent's Egg", "Serpents_Egg"),
            (SHIELD_IMAGE, "Weapons", "Stratified Targe", "Stratified_Targe"),
            (QUIVER_IMAGE, "Weapons", "Serrated Quiver", "Serrated_Quiver"),
        ]:
            with self.subTest(image=image), TemporaryDirectory() as tmp:
                root = Path(tmp)
                data = ledger(cat, name, slug)
                groups, ids, files = self.stage(root, [image, 94, 47, metadata(slug)], data)
                self.assertEqual(validated_published_art(root, groups, data), (ids, set(files)))
                self.assertEqual(entry_art_sizes(files.values()), f'const GUIDE_ENTRY_ART_SIZES={{"{KEY}":[94,47]}};')

    def test_twenty_one_exact_modern_skill_seeds_only(self):
        self.assertEqual(len(POE2DB_MODERN_SKILL_ART), 21)
        for key, (name, image, card) in POE2DB_MODERN_SKILL_ART.items():
            with self.subTest(key=key):
                slug = card.rsplit("/", 1)[1]
                good = [image, 64, 64, metadata(slug)]
                self.assertEqual(validated_art_records({key: good}), {key: good})
                icon_only = key in POE2DB_ICON_ONLY_SKILLS
                kind = "catalog" if icon_only else "verified"
                row = {**ledger("Skills", name, slug, kind=kind)["entries"][0], "id": key}
                validate_art_provenance(key, good, row)
                for wrong in (ledger("Skills", name, slug, kind="verified" if icon_only else "catalog"),
                              ledger("Skills", name + " renamed", slug, kind=kind),
                              ledger("Support Gems", name, slug, kind=kind),
                              ledger("Skills", name, "Wrong_Card", kind=kind),
                              ledger("Skills", name, slug, kind=kind, patch="0.5.5")):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, good, {**wrong["entries"][0], "id": key})
                for wrong_key, wrong in ((KEY, good), (key, [image + "?v=1", *good[1:]]),
                                         (key, [image.replace("poe2db.tw", "example.com"), *good[1:]]),
                                         (key, [HOST + "1.0.0/Unreviewed.webp", *good[1:]]),
                                         (key, [HOST + "Art/2DArt/SkillIcons/ViperStrike.webp", *good[1:]]),
                                         (key, [image, 65, 64, good[3]]),
                                         (key, [image, 64, 64, metadata("Wrong_Card")]),
                                         (key, [image, 64, 64, metadata(slug, "0.5.5")])):
                    with self.assertRaises(ValueError):
                        validated_art_records({wrong_key: wrong})

    def test_exact_cautioned_supports_keep_the_ledger_warning(self):
        self.assertTrue(POE2DB_CAUTIONED_SUPPORT_ART, "expected exact reviewed support mappings")
        guide = Path(__file__).resolve().parents[1] / "docs/poe2"
        reviewed = json.loads((guide / "entry-art.json").read_text(encoding="utf-8"))
        actual = {row["id"]: row for row in json.loads((guide / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        for required in ("p100-sup-4-practised-combo", "p100-sup-10-eonyr-s-thunder",
                         "p100-sup-1", "p100-support-review-arcane-surge-support"):
            self.assertIn(required, POE2DB_CAUTIONED_SUPPORT_ART)
        for key, (name, image, card) in POE2DB_CAUTIONED_SUPPORT_ART.items():
            with self.subTest(key=key):
                provenance = {"source": "poe2db", "card": card, "patch": "1.0.0"}
                good = [image, 108, 108, provenance]
                card_title = POE2DB_SUPPORT_CARD_TITLE.get(key, name)
                ref = {"kind": "verified", "url": card, "name": card_title + " (card may predate 1.0)"}
                row = {"id": key, "cat": "Support Gems", "entity": name, "ver": "1.0.0", "references": [ref]}
                self.assertEqual(validated_art_records({key: good}), {key: good})
                self.assertEqual(reviewed[key], good)
                validate_art_provenance(key, good, actual[key])
                validate_art_provenance(key, good, row)
                for wrong_row in (
                    {**row, "id": KEY}, {**row, "entity": name + " II"},
                    {**row, "cat": "Skills"}, {**row, "ver": "0.5.5"},
                    {**row, "references": []},
                    {**row, "references": [{**ref, "kind": "patch"}]},
                    {**row, "references": [{**ref, "name": card_title}]},
                    {**row, "references": [{**ref, "name": "Wrong gem tier (card may predate 1.0)"}]},
                    {**row, "references": [{**ref, "url": CARD + "Wrong_Tier"}]},
                ):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, good, wrong_row)
                for wrong in (
                    [image + "?x=1", 108, 108, provenance],
                    [image.replace("cdn.poe2db.tw", "example.com"), 108, 108, provenance],
                    [SUPPORT_IMAGE, 108, 108, provenance],
                    [image, 107, 108, provenance],
                    [image, 108, 108, {**provenance, "patch": "0.5.5"}],
                    [image, 108, 108, {**provenance, "card": CARD + "Wrong_Tier"}],
                    ["https://web.poecdn.com/gen/image/sample.webp", 108, 108],
                ):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, wrong, row)
                with self.assertRaises(ValueError):
                    validate_art_provenance(KEY, good, {**row, "id": KEY})

    def test_exact_inventory_skill_art_is_not_a_namespace_allowlist(self):
        from guide_assets import POE2DB_PINNED_SKILL_GEM_ART
        root = Path(__file__).resolve().parents[1] / "docs/poe2"
        art = json.loads((root / "entry-art.json").read_text(encoding="utf-8"))
        entries = {row["id"]: row for row in json.loads((root / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        self.assertTrue(POE2DB_PINNED_SKILL_GEM_ART)
        for key, expected in POE2DB_PINNED_SKILL_GEM_ART.items():
            with self.subTest(key=key):
                self.assertEqual(art[key], expected)
                self.assertEqual(validated_art_records({key: expected}), {key: expected})
                validate_art_provenance(key, expected, entries[key])
                with self.assertRaises(ValueError):
                    validated_art_records({KEY: expected})
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, expected, {**entries[key], "cat": "Support Gems"})
                with self.assertRaises(ValueError):
                    validated_art_records({key: [expected[0], 88, 88, expected[3]]})

    def test_voltfang_exact_offhand_folder_exception(self):
        key = "p100-gear-weapon-voltfang-talisman"
        art = json.loads((Path(__file__).resolve().parents[1] / "docs/poe2/entry-art.json").read_text())[key]
        row = {"id": key, "entity": "Voltfang Talisman", "cat": "Weapons", "ver": "1.0.0",
               "references": [{"name": "Voltfang Talisman", "url": art[3]["card"], "kind": "verified"}]}
        self.assertEqual(validated_art_records({key: art}), {key: art})
        validate_art_provenance(key, art, row)
        for wrong_key, wrong in ((KEY, art), (key, [art[0].replace("Voltfang", "Another"), *art[1:]]),
                                 (key, [art[0], 108, 212, art[3]]), (key, [*art[:3], metadata("Wrong_Talisman")])):
            with self.assertRaises(ValueError):
                validated_art_records({wrong_key: wrong})
        with self.assertRaises(ValueError):
            validate_art_provenance(key, art, {**row, "cat": "Support Gems"})

    def test_new_explicit_item_and_first_tier_aliases_are_strict(self):
        paths = Path(__file__).resolve().parents[1] / "docs/poe2"
        art = json.loads((paths / "entry-art.json").read_text(encoding="utf-8"))
        rows = {r["id"]: r for r in json.loads((paths / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        fixtures = [['p100-gear-unique-strugglescream', 'Strugglescream', 'Strugglescream', 'Strugglescream', 'Amulets/Uniques/DeliriumAmulet.webp', 108, 108], ['p100-gear-unique-splinter-of-lorrata', 'The Splinter of Lorrata', 'Splinter of Lorrata', 'Splinter_of_Lorrata', 'Weapons/OneHandWeapons/OneHandSpears/Uniques/SplinterOfLorrata.webp', 108, 420], ['p100-gear-unique-pandemonius', 'Pandemonius', 'The Pandemonius', 'The_Pandemonius', 'Amulets/Uniques/ThePandemonius.webp', 108, 108], ['p100-sup-sys1', 'Accelerated Growth I', 'Accelerated Growth', 'Accelerated_Growth', 'Gems/New/NewSupport/ExplosiveGrowthSupportGem.webp', 108, 108], ['p100-sup-sys1-fan-the-flames-i', 'Fan the Flames I', 'Fan the Flames I', 'Fan_The_Flames_I', 'Gems/New/NewSupport/FantheFlamesSupportGem.webp', 108, 108], ['p100-sup-sys1-living-lightning-i', 'Living Lightning I', 'Living Lightning I', 'Living_Lightning_I', 'Gems/New/NewSupport/LivingLightningSupportGem.webp', 108, 108]]
        for key, entity, exact_title, slug, path, w, h in fixtures:
            with self.subTest(key=key):
                card = "https://poe2db.tw/us/" + slug
                expected = ["https://cdn.poe2db.tw/image/Art/2DItems/" + path, w, h,
                            {"source": "poe2db", "card": card, "patch": "1.0.0"}]
                row = rows[key]
                self.assertEqual(row["entity"], entity)
                self.assertEqual(art[key], expected)
                validate_art_provenance(key, expected, row)
                for mutation in ({"entity": entity + " II"}, {"id": "wrong"}, {"ver": "0.5.5"},
                                 {"cat": "Skills"}, {"references": []}):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, expected, {**row, **mutation})
                if slug.endswith("_I"):
                    obsolete = card[:-2]
                    forged = [{"name": exact_title + " (card may predate 1.0)",
                               "url": obsolete, "kind": "verified"}]
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, [*expected[:3], {**expected[3], "card": obsolete}],
                                                {**row, "references": forged})
                wrong_card = card + ("I" if slug.endswith("_I") else "_II")
                forged = [{ "name": exact_title + (" (card may predate 1.0)" if "sup-" in key else ""),
                            "url": wrong_card, "kind": "verified"}]
                for bad in ([expected[0], w + 1, h, expected[3]],
                            [expected[0].rsplit("/", 1)[0] + "/Wrong.webp", w, h, expected[3]],
                            [*expected[:3], {**expected[3], "card": wrong_card}]):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, bad, {**row, "references": forged} if bad[3]["card"] == wrong_card else row)

    def test_pin_special_unique_to_own_card_category_and_patch(self):
        from guide_assets import POE2DB_PINNED_UNIQUE_ART
        guide = Path(__file__).resolve().parents[1] / "docs/poe2"
        art = json.loads((guide / "entry-art.json").read_text(encoding="utf-8"))
        rows = {r["id"]: r for r in json.loads((guide / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        for key, value in POE2DB_PINNED_UNIQUE_ART.items():
            with self.subTest(key=key):
                self.assertEqual(art[key], value)
                self.assertEqual(validated_art_records({key: value}), {key: value})
                validate_art_provenance(key, value, rows[key])
                for wrong in ({**rows[key], "cat": "Support Gems"},
                              {**rows[key], "ver": "0.5.5"},
                              {**rows[key], "references": []}):
                    with self.assertRaises(ValueError):
                        validate_art_provenance(key, value, wrong)
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, [*value[:3], metadata("Wrong_Unique")], rows[key])

    def test_old_official_records_still_work(self):
        old = ["https://web.poecdn.com/protected/image/poe2/announcements/thing.png?key=public", 64, 64]
        self.assertEqual(validated_art_records({KEY: old}), {KEY: old})

    def test_reject_non_witnessed_urls(self):
        for bad in [SUPPORT_IMAGE.replace("https:", "http:"), SUPPORT_IMAGE.replace("cdn.", "other."),
                    SUPPORT_IMAGE.replace("https://", "https://user@"), SUPPORT_IMAGE + "?variant=2",
                    SUPPORT_IMAGE + "#frag", SUPPORT_IMAGE.replace("/NewSupport/", "/../../"),
                    SUPPORT_IMAGE.replace("ChainSupportGem", "%43hainSupportGem"),
                    SUPPORT_IMAGE.replace(".webp", ".svg"), HOST + "Art/Promotional/banner.webp",
                    " " + SUPPORT_IMAGE, SUPPORT_IMAGE.replace(".tw/", ".tw:443/")]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validated_art_records({KEY: [bad, 108, 108, metadata()]})
        with self.assertRaises(ValueError):
            validated_art_records({KEY: [SUPPORT_IMAGE, 108, 108]})
        for why in [{}, metadata("Version_1.0.0"), metadata("Chain_I?foo"), metadata("Chain_I#tier"), metadata(patch="unknown")]:
            with self.subTest(why=why), self.assertRaises(ValueError):
                validated_art_records({KEY: [SUPPORT_IMAGE, 108, 108, why]})

    def test_inventory_expansion_rejects_adjacent_unwitnessed_prefixes_and_wrong_families(self):
        for image in (
            AMULET_IMAGE.replace("/Uniques/", "/Basetypes/"),
            AMULET_IMAGE.replace("/Amulets/", "/amulets/"),
            AMULET_IMAGE.replace("/Uniques/", "/Uniques/Unreviewed/"),
            SHIELD_IMAGE.replace("/Shields/", "/Focuses/"),
            SHIELD_IMAGE.replace("/Offhand/", "/OffHand/"),
            QUIVER_IMAGE.replace("/Basetypes/", "/Uniques/"),
            QUIVER_IMAGE.replace("/Basetypes/", "/BaseTypes/"),
        ):
            with self.subTest(image=image), self.assertRaises(ValueError):
                validated_art_records({KEY: [image, 94, 94, metadata()]})
        for image, owner, wrong, name, slug in (
            (AMULET_IMAGE, "Unique Items", "Weapons", "Serpent's Egg", "Serpents_Egg"),
            (SHIELD_IMAGE, "Weapons", "Unique Items", "Stratified Targe", "Stratified_Targe"),
            (QUIVER_IMAGE, "Weapons", "Unique Items", "Serrated Quiver", "Serrated_Quiver"),
        ):
            with self.subTest(image=image), TemporaryDirectory() as tmp:
                root = Path(tmp)
                entry = [image, 94, 94, metadata(slug)]
                groups, _, _ = self.stage(root, entry, ledger(owner, name, slug))
                for wrong_row in (ledger(wrong, name, slug), ledger(owner, name, slug, kind="catalog"),
                                  ledger(owner, name, slug, patch="0.5.5")):
                    with self.assertRaisesRegex(ValueError, r"not verified"):
                        self.stage(root, entry, wrong_row)
                    with self.assertRaisesRegex(ValueError, r"not verified|misgrouped"):
                        validated_published_art(root, groups, wrong_row)

    def test_preview_edition_requires_exact_pinned_row_identity(self):
        docs = Path(__file__).resolve().parents[1] / "docs" / "poe2"
        records = json.loads((docs / "entry-art.json").read_text(encoding="utf-8"))
        rows = {row["id"]: row for row in json.loads((docs / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        cohort = {key: record for key, record in records.items()
                  if len(record) == 4 and record[3].get("edition") in ("preview", "source-linked")}
        self.assertGreaterEqual(sum(r[3]["edition"] == "preview" for r in cohort.values()), 10)
        self.assertGreaterEqual(sum(r[3]["edition"] == "source-linked" for r in cohort.values()), 8)
        for key, record in cohort.items():
            with self.subTest(key=key):
                validated_art_records({key: record})
                validate_art_provenance(key, record, rows[key])
                for wrong in [record[:3] + [{**record[3], "patch": "0.5.5"}],
                              record[:3] + [{**record[3], "card": CARD + "Wrong"}],
                              [record[0] + "?unknown=1", *record[1:]]]:
                    with self.assertRaises(ValueError):
                        validated_art_records({key: wrong})
                with self.assertRaises(ValueError):
                    validated_art_records({KEY: record})
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, record, {**rows[key], "ver": "0.5.5"})
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, record, {**rows[key], "references": []})

    def test_new_exact_skill_card_art_does_not_authorize_preview_or_other_card(self):
        docs = Path(__file__).resolve().parents[1] / "docs" / "poe2"
        records = json.loads((docs / "entry-art.json").read_text(encoding="utf-8"))
        rows = {row["id"]: row for row in json.loads((docs / "ledger.json").read_text(encoding="utf-8"))["entries"]}
        keys = ("p100-sk-glacial-lance", "p100-sk-rake", "p100-sk-falling-thunder")
        for key in keys:
            with self.subTest(key=key):
                record, row = records[key], rows[key]
                validate_art_provenance(key, record, row)
                with self.assertRaises(ValueError):
                    validated_art_records({key: record[:3] + [{**record[3], "edition": "preview"}]})
                other = next(k for k in keys if k != key)
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, record, {**row, "references": rows[other]["references"]})
                with self.assertRaises(ValueError):
                    validate_art_provenance(key, record, {**row, "entity": rows[other]["entity"]})

    def test_reject_unverified_catalog_wrong_tier_version_and_family_at_both_gates(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            valid = [SUPPORT_IMAGE, 108, 108, metadata()]
            groups, _, _ = self.stage(root, valid, ledger())
            bad_rows = [ledger(kind="catalog"), ledger(card="Chain_II", name="Chain II"),
                        ledger(patch="0.5.5"), ledger(category="Skills"),
                        ledger(card="Version_1.0.0"), ledger(card="Support_Gems")]
            for wrong in bad_rows:
                with self.subTest(wrong=wrong):
                    with self.assertRaisesRegex(ValueError, r"not verified|misgrouped"):
                        validated_published_art(root, groups, wrong)
                    with self.assertRaisesRegex(ValueError, r"not verified"):
                        self.stage(root, valid, wrong)


if __name__ == "__main__":
    unittest.main()
