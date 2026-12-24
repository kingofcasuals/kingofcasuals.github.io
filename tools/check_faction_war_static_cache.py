#!/usr/bin/env python3
import copy
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from check_faction_war_cache import RAW, changed
from faction_war_static_cache import collect, collect_once, load, load_retry, snapshot_name, summary
from faction_war_cache import normalize, CollectionIdentityUnavailable, UpstreamDeferred, retry_not_before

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
    def test_destroyed_not_in_active_counts(self):
        first=normalize(RAW);collect(self.root,first)
        second=changed(first);second["data"][0]["flags"]["Destroyed"]=True
        self.assertTrue(collect(self.root,second))
        self.assertEqual(summary(second)["total"],len(second["data"])-1)
        self.assertEqual(sum(summary(second)["counts"].values()),len(second["data"])-1)
        self.assertTrue(load(self.root)[-1]["data"][0]["flags"]["Destroyed"])
        third=changed(first,2)
        for row in third["data"]:row["flags"]["Destroyed"]=True
        self.assertTrue(collect(self.root,third))
        self.assertEqual(summary(third)["total"],0)
        self.assertEqual(sum(summary(third)["counts"].values()),0)
        self.assertEqual(load(self.root)[0],first)
    def test_collection_identity_and_persistent_cooldown(self):
        first=normalize(RAW);collect(self.root,first)
        before=self.files()
        with patch.dict("os.environ",{"FACTION_WAR_USER_AGENT":""}),patch("faction_war_cache.urlopen") as request:
            with self.assertRaises(CollectionIdentityUnavailable):collect_once(self.root,now=1000)
            request.assert_not_called()
        self.assertEqual(self.files(),before)
        self.assertEqual(retry_not_before({"Retry-After":"1800"},1000),2800)
        self.assertEqual(retry_not_before({"Retry-After":"Thu, 01 Jan 1970 00:46:40 GMT"},1000),2800)
        self.assertEqual(retry_not_before({"Retry-After":"invalid"},1000),2800)
        self.assertEqual(retry_not_before({"Retry-After":"20","X-Rate-Limit-Rules":"client","X-Rate-Limit-client-State":"1:5:3600"},1000),4600)
        # Explicit fake identity is restricted to an offline mock; never contact GGG.
        def deferred():raise UpstreamDeferred(2800)
        with patch.dict("os.environ",{"FACTION_WAR_USER_AGENT":"OAuth fixture/1 (contact: offline.fixture.test)"}):
            self.assertEqual(collect_once(self.root,now=1000,reader=deferred),"deferred")
            self.assertEqual(load_retry(self.root),2800)
            self.assertEqual({k:v for k,v in self.files().items() if k!="retry.json"},before)
            def unexpected():raise AssertionError("Early upstream read")
            for now in range(1300,2800,300):
                self.assertEqual(collect_once(self.root,now=now,reader=unexpected),"deferred")
            self.assertEqual(collect_once(self.root,now=2800,reader=lambda:changed(first)),"updated")
            self.assertIsNone(load_retry(self.root))
            self.assertEqual(load(self.root)[0],first)
    def test_refuse_non_data_checkout(self):
        (self.root/"index.html").write_text("website")
        with self.assertRaises(ValueError):collect(self.root,RAW)

if __name__=="__main__":unittest.main(verbosity=2)
