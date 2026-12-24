#!/usr/bin/env python3
import copy
from datetime import datetime, timezone, timedelta
import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from faction_war_cache import Cache, normalize, handler_factory, BoundedHTTPServer

ROOT=Path(__file__).resolve().parents[1]
RAW=json.loads((ROOT/"docs/poe2/faction-war/snapshot.json").read_bytes())
def changed(base,seconds=1):
    v=copy.deepcopy(base)
    v["meta"]["last_update"]=(datetime.fromisoformat(base["meta"]["last_update"].replace("Z","+00:00"))+timedelta(seconds=seconds)).isoformat().replace("+00:00","Z")
    v["data"][0]["faction"]="Karui" if v["data"][0]["faction"]!="Karui" else "Ezomyte"
    return v
class TestCache(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.file=Path(self.tmp.name)/"cache.json"
        self.cache=Cache(self.file,limit=2);self.assertTrue(self.cache.accept(RAW))
    def tearDown(self):self.tmp.cleanup()
    def test_invalid(self):
        for key,val in [("index",-1),("block_x",True),("faction","bogus"),("relative_strength",float("nan")),("commanders",-1),("adjacent_castle_indices",[999999]),("flags",{"HasWeapon":"yes"}),("weapon_ready_at","bad")]:
            v=copy.deepcopy(RAW);v["data"][0][key]=val
            with self.assertRaises(ValueError):normalize(v)
        self.assertEqual(self.cache.latest(),normalize(RAW))
        v=copy.deepcopy(RAW);v["data"][0]["account"]="must not leak"
        self.assertNotIn("account",normalize(v)["data"][0])
    def test_monotonic_atomic_history(self):
        self.assertFalse(self.cache.accept(RAW));self.assertTrue(self.cache.accept(changed(RAW)))
        baseline=self.file.read_bytes()
        with self.assertRaises(ValueError):self.cache.accept(RAW)
        self.assertEqual(self.file.read_bytes(),baseline)
        conflict=changed(RAW);conflict["data"][0]["commanders"]+=1
        with self.assertRaises(ValueError):self.cache.accept(conflict)
        self.assertTrue(self.cache.accept(changed(RAW,2)))
        restored=Cache(self.file,limit=2)
        self.assertEqual(len(restored.index()),2);self.assertEqual(restored.latest(),self.cache.latest())
        self.assertIsNone(restored.get(RAW["meta"]["last_update"]));self.assertEqual(sum(restored.index()[0]["counts"].values()),100)
    def test_http_cache_cors(self):
        server=BoundedHTTPServer(("127.0.0.1",0),handler_factory(self.cache,{"https://kingofcasuals.github.io"}))
        t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        u="http://127.0.0.1:"+str(server.server_port)
        try:
            with urlopen(Request(u+"/api/latest",headers={"Origin":"https://kingofcasuals.github.io"})) as res:
                self.assertEqual(res.headers["Access-Control-Allow-Origin"],"https://kingofcasuals.github.io")
                self.assertEqual(json.load(res),normalize(RAW))
            with urlopen(Request(u+"/api/history",headers={"Origin":"https://untrusted.invalid"})) as res:
                self.assertIsNone(res.headers.get("Access-Control-Allow-Origin"));self.assertEqual(len(json.load(res)),1)
            with urlopen(u+"/api/snapshot?at="+RAW["meta"]["last_update"]) as res:self.assertEqual(json.load(res),normalize(RAW))
            for path,code in [("/api/latest?url=https://example.com",404),("/api/snapshot?at=no",400),("/api/snapshot?at=2020-01-01T00:00:00Z",404)]:
                with self.assertRaises(HTTPError) as e:urlopen(u+path)
                self.assertEqual(e.exception.code,code)
        finally:server.shutdown();server.server_close();t.join(timeout=2)
if __name__=="__main__":unittest.main(verbosity=2)
