from pathlib import Path
import shutil
import sys
import subprocess
from poe2_gems import emit_public_profiles
from item_base_observations import PATH as BASE_OBSERVATIONS
from item_range_observations import PATH as RANGE_OBSERVATIONS
from item_consumable_charge_observations import PATH as CHARGE_OBSERVATIONS
from item_before_comparisons import PATH as BEFORE_COMPARISONS
from item_patch_101 import load_patch_101
from item_named_upgrade_101 import load_named_upgrades
from build_item_catalogue import load_current_accessory_base13, load_current_named_amulet_keywords4, load_current_ring_copies2, load_current_named_belt_variants3, load_current_named_closeout6, load_named_flasks4, load_named_jewels_belts9, load_item_launch_status11223, load_named_ranged_equip3, load_named_held_armour_equip3, load_named_talisman_shyaba_equip3, load_named_focus_equip4, load_named_armour_equip42, load_named_body_equip20, load_amulet_native17, load_current_armour_variants, load_named_ring_socket3, load_named_ring_full4, load_named_jewel_examples2, load_serpent_hatch, load_named_amulet_full3, load_ring_native21, load_accessory_observations, load_weapon_tooltips, load_weapon_families, load_canonical_slot_confirmations, load_projected_named_profiles, decode as decode_item_catalogue, emit as emit_item_catalogue
from check_gaming_artifact import check as check_gaming_artifact, backdrop_files, ascendancy_tree_files, ascendancy_picture_files, ascendancy_reveal_files, media_preview_files, item_filter_files, campaign_clip_files, release_promo_files, passive_map_files, home_event_art_files, currency_guide_art_files
from render_guide import render
from campaign_rewards_page import OUTPUT as CAMPAIGN_REWARDS_OUTPUT, render_campaign_rewards
from crafting_basics_page import OUTPUT as CRAFTING_BASICS_OUTPUT, render_crafting_basics
from war_atlas_static import payloads as war_atlas_payloads
from guide_assets import externalize

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'docs'/'poe2'
PUBLIC=("emp1241-channel.webp","emp1241-face.webp", "poe2-launch-countdown.webp", "gem-reshaping-emp1241.webp","data/README.md","robots.txt","sitemap.xml")
BASE="https://kingofcasuals.github.io/"
LEGACY='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>King of Casuals</title><link rel="canonical" href="'+BASE+'"><script>location.replace("'+BASE+'"+location.search+location.hash);</script><p><a href="'+BASE+'">Open King of Casuals</a>.</p></html>\n'

def build(output):
    out=Path(output).resolve()
    if out.exists() or out.is_relative_to(ROOT):
        raise ValueError("Use a fresh output directory outside the source checkout.")
    listed=list(PUBLIC)+sorted(backdrop_files(SOURCE) | ascendancy_tree_files(SOURCE) | ascendancy_picture_files(SOURCE) | ascendancy_reveal_files(SOURCE) | media_preview_files(SOURCE) | item_filter_files(SOURCE) | campaign_clip_files(SOURCE) | release_promo_files(SOURCE) | home_event_art_files(SOURCE) | currency_guide_art_files(SOURCE))+[p.relative_to(SOURCE).as_posix() for p in (SOURCE/'data').glob('gem-details-*.json')]
    listed += [p.relative_to(SOURCE).as_posix() for p in sorted((SOURCE/'data').glob('ascendancy-preview-1.0-*.json'))]
    listed += [p.relative_to(SOURCE).as_posix() for p in sorted((SOURCE/'data').glob('passive-tree-1.0.0.*.json'))]
    listed += [p.relative_to(SOURCE).as_posix() for pattern in ('ascendancy-preview-1.0.1-*.json','passive-tree-1.0.1.*.json') for p in sorted((SOURCE/'data').glob(pattern))]
    listed += [p.relative_to(SOURCE).as_posix() for p in sorted((SOURCE/'assets').glob('passive-icons-*.webp'))]
    listed += sorted(passive_map_files(SOURCE))
    for rel in listed:
        src=SOURCE/rel
        if src.is_symlink() or not src.is_file():
            raise ValueError("Missing or unexpected link: "+rel)
        dst=out/rel
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,dst)
    for rel,payload in war_atlas_payloads(SOURCE).items():
        dst=out/rel
        dst.parent.mkdir(parents=True,exist_ok=True)
        with dst.open('xb') as f:f.write(payload)
    rewards=out/CAMPAIGN_REWARDS_OUTPUT
    rewards.parent.mkdir(parents=True,exist_ok=True)
    with rewards.open('xb') as f:f.write(render_campaign_rewards(SOURCE))
    crafting=out/CRAFTING_BASICS_OUTPUT
    crafting.parent.mkdir(parents=True,exist_ok=True)
    with crafting.open('xb') as f:f.write(render_crafting_basics(SOURCE))
    html=out/'index.html'
    page=render(SOURCE)
    html.write_text(page, encoding='utf-8', newline='\n')
    if BASE not in page or 'https://emp1241.github.io/docs/poe2/' in page:
        raise ValueError("The source must use the current gaming canonical URL")
    emit_public_profiles(out)
    catalogue = SOURCE / "data/item-catalogue-1.0.0.json"
    if catalogue.is_file():
        if catalogue.is_symlink():
            raise ValueError("Linked authored item catalogue")
        artwork_source=SOURCE / "entry-art.json"
        unique_art_source=SOURCE / "data/item-catalogue-unique-art.json"
        if unique_art_source.is_symlink():
            raise ValueError("Linked Unique catalogue artwork")
        nonunique_art_source=SOURCE / "data/item-catalogue-nonunique-art.json"
        if nonunique_art_source.is_symlink():
            raise ValueError("Linked non-Unique catalogue artwork")
        observations_source=SOURCE / BASE_OBSERVATIONS
        if observations_source.is_symlink():
            raise ValueError("Linked client base observations")
        range_source=SOURCE / RANGE_OBSERVATIONS
        if range_source.is_symlink():
            raise ValueError("Linked item range observations")
        before_source=SOURCE / BEFORE_COMPARISONS
        if before_source.is_symlink():
            raise ValueError("Linked Before 1.0 comparisons")
        charge_source=SOURCE / CHARGE_OBSERVATIONS
        if charge_source.is_symlink() or not charge_source.is_file():
            raise ValueError("Missing or linked current flask and charm charge observations")
        prop_source=SOURCE / "data/item-properties-1.0.json"
        if prop_source.is_symlink() or not prop_source.is_file():
            raise ValueError("Missing or linked item properties")
        unique_profiles_source=SOURCE / "data/item-current-unique-profiles.json"
        if unique_profiles_source.is_symlink() or not unique_profiles_source.is_file():
            raise ValueError("Missing or linked current Unique profiles")
        unique_facts_source=SOURCE / "data/item-current-unique-facts.json"
        if unique_facts_source.is_symlink() or not unique_facts_source.is_file():
            raise ValueError("Missing or linked verified current Unique facts")
        base_traits_source=SOURCE / "data/item-current-base-traits.json"
        if base_traits_source.is_symlink() or not base_traits_source.is_file():
            raise ValueError("Missing or linked verified current equipment traits")
        armour_source=SOURCE / "data/item-current-armour-profiles-v2.json"
        if armour_source.is_symlink() or not armour_source.is_file():
            raise ValueError("Missing or linked frozen armour profiles")
        armour_coexist_source=SOURCE / "data/item-current-armour-coexist-v2.json"
        if armour_coexist_source.is_symlink() or not armour_coexist_source.is_file():
            raise ValueError("Missing or linked frozen current armour coexistence")
        armour_bridge_source=SOURCE / "data/item-current-armour-bridges-v2.json"
        if armour_bridge_source.is_symlink() or not armour_bridge_source.is_file():
            raise ValueError("Missing or linked exact armour fact bridges")
        armour_recovered_source=SOURCE / "data/item-current-armour-reconstructed.json"
        if armour_recovered_source.is_symlink() or not armour_recovered_source.is_file():
            raise ValueError("Missing or linked reconstructed armour profiles")
        emit_item_catalogue(decode_item_catalogue(catalogue.read_text(encoding="utf-8")), out,
            entries=decode_item_catalogue((SOURCE / "ledger.json").read_text(encoding="utf-8"))["entries"],
            artwork=decode_item_catalogue(artwork_source.read_text(encoding="utf-8")) if artwork_source.is_file() else None,
            unique_artwork=decode_item_catalogue(unique_art_source.read_text(encoding="utf-8")) if unique_art_source.is_file() else None,
            nonunique_artwork=decode_item_catalogue(nonunique_art_source.read_text(encoding="utf-8")) if nonunique_art_source.is_file() else None,
            base_observations=decode_item_catalogue(observations_source.read_text(encoding="utf-8")) if observations_source.is_file() else None,
            range_observations=decode_item_catalogue(range_source.read_text(encoding="utf-8")) if range_source.is_file() else None,
            before_comparisons=decode_item_catalogue(before_source.read_text(encoding="utf-8")) if before_source.is_file() else None,
            charge_observations=decode_item_catalogue(charge_source.read_text(encoding="utf-8")),
            reviewed=decode_item_catalogue(prop_source.read_text(encoding="utf-8")),
            unique_profiles=decode_item_catalogue(unique_profiles_source.read_text(encoding="utf-8")),
            unique_facts=decode_item_catalogue(unique_facts_source.read_text(encoding="utf-8")),
            base_traits=decode_item_catalogue(base_traits_source.read_text(encoding="utf-8")),
            armour_profiles=decode_item_catalogue(armour_source.read_text(encoding="utf-8")),
            armour_coexist=decode_item_catalogue(armour_coexist_source.read_text(encoding="utf-8")),
            armour_bridges=decode_item_catalogue(armour_bridge_source.read_text(encoding="utf-8")),
            armour_recovered=decode_item_catalogue(armour_recovered_source.read_text(encoding="utf-8")),
            accessory_observations=load_accessory_observations(SOURCE),weapon_tooltips=load_weapon_tooltips(SOURCE),weapon_families=load_weapon_families(SOURCE),canonical_slot_confirmations=load_canonical_slot_confirmations(SOURCE),projected_named_profiles=load_projected_named_profiles(SOURCE),ring_native21=load_ring_native21(SOURCE),named_amulet_full3=load_named_amulet_full3(SOURCE),named_jewel_examples2=load_named_jewel_examples2(SOURCE),serpent_hatch=load_serpent_hatch(SOURCE),named_ring_full4=load_named_ring_full4(SOURCE),named_ring_socket3=load_named_ring_socket3(SOURCE),current_armour_variants=load_current_armour_variants(SOURCE),amulet_native17=load_amulet_native17(SOURCE),named_body_equip20=load_named_body_equip20(SOURCE),named_armour_equip42=load_named_armour_equip42(SOURCE),named_ranged_equip3=load_named_ranged_equip3(SOURCE),named_held_armour_equip3=load_named_held_armour_equip3(SOURCE),named_talisman_shyaba_equip3=load_named_talisman_shyaba_equip3(SOURCE),named_focus_equip4=load_named_focus_equip4(SOURCE),item_launch_status11223=load_item_launch_status11223(SOURCE),named_jewels_belts9=load_named_jewels_belts9(SOURCE),named_flasks4=load_named_flasks4(SOURCE),named_closeout6=load_current_named_closeout6(SOURCE),named_belt_variants3=load_current_named_belt_variants3(SOURCE),ring_copies2=load_current_ring_copies2(SOURCE),amulet_keywords4=load_current_named_amulet_keywords4(SOURCE),accessory_base13=load_current_accessory_base13(SOURCE),patch_101=load_patch_101(SOURCE),exact_recovery_witnesses=True,named_upgrades=load_named_upgrades(SOURCE))
    externalize(out, SOURCE)
    (out/'.nojekyll').write_text('',encoding='utf-8')
    alias=out/'docs'/'poe2'/'index.html'
    alias.parent.mkdir(parents=True)
    alias.write_text(LEGACY,encoding='utf-8',newline='\n')
    check_gaming_artifact(out, SOURCE)
    # Fail before native qualification if an exact old-generation dependency
    # is missing from the test-only fixture or the emitted shared closure.
    subprocess.run(["node", str(ROOT / "tools/root_view_native_acceptance.cjs"),
                    "--preflight", str(out.resolve())], check=True)
    print("Generated gaming-only Pages artifact.")

if __name__=='__main__':
    build(sys.argv[1])
