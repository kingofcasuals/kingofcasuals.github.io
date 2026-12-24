#!/usr/bin/env python3
import copy
from pathlib import Path
import tempfile
import unittest
from check_faction_war_cache import RAW, changed
from faction_war_static_cache import collect, load, snapshot_name, summary
from faction_war_cache import normalize

class StaticCacheTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
    def tearDown(self):self.tmp.cleanup()
    def files(self):return {p.relative_to(self.root).as_posix():p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
    def test_update_duplicate_and_prune(self):
        first=normalize(RAW); second=changed(first); third=changed(first,2)
        self.assertTrue(collect(self.root,second,seed=first,limit=2))
        self.assertEqual(load(self.root),[first,second])
        before=self.files()
        self.assertFalse(collect(self.root,second,limit=2))
        self.assertEqual(before,self.files())
        self.assertTrue(collect(self.root,third,limit=2))
        self.assertEqual(load(self.root),[second,third])
        self.assertFalse((self.root/"snapshots"/snapshot_name(first["meta"]["last_update"])).exists())
        self.assertEqual(summary(third)["total"],len(third["data"]))
    def test_failure_preserves_last_good_and_no_accounts(self):
        first=copy.deepcopy(RAW);first["data"][0]["account"]="private"
        collect(self.root,first)
        before=self.files()
        self.assertNotIn(b"private",b"".join(before.values()))
        for bad in [changed(RAW,-1),copy.deepcopy(RAW),changed(RAW)]:
            bad["data"][0]["commanders"]=-1 if bad["meta"]["last_update"]!=RAW["meta"]["last_update"] else 1
            with self.assertRaises(ValueError):collect(self.root,bad)
            self.assertEqual(before,self.files())
        # Wrong or incomplete archive must never be silently replaced.
        (self.root/"history.json").write_text("[]")
        before=self.files()
        with self.assertRaises(ValueError):collect(self.root,changed(RAW))
        self.assertEqual(self.files(),before)
    def test_refuse_non_data_checkout(self):
        (self.root/"index.html").write_text("website")
        with self.assertRaises(ValueError):collect(self.root,RAW)

if __name__=="__main__":unittest.main(verbosity=2)
