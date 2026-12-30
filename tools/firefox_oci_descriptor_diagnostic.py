#!/usr/bin/env python3
"""Metadata-only identity discovery for the exact official Firefox image tag."""
import hashlib
import json
import re
import sys
import time
import urllib.request

ORIGIN = "https://mcr.microsoft.com"
ROOT = "/v2/playwright/manifests/"
TAG = "v1.62.1-noble"
INDEX_TYPES = ("application/vnd.oci.image.index.v1+json",
               "application/vnd.docker.distribution.manifest.list.v2+json")
MANIFEST_TYPES = ("application/vnd.oci.image.manifest.v1+json",
                  "application/vnd.docker.distribution.manifest.v2+json")
CONFIG_TYPES = ("application/vnd.oci.image.config.v1+json",
                "application/vnd.docker.container.image.v1+json")
DIGEST = re.compile(r"sha256:[a-f0-9]{64}\Z")
LIMIT = 2 * 1024 * 1024
TIMEOUT = 20

class Hold(Exception):
    pass

def require(ok, reason):
    if not ok:
        raise Hold(reason)

def digest(raw):
    return "sha256:" + hashlib.sha256(raw).hexdigest()

def sha(value):
    return isinstance(value, str) and DIGEST.fullmatch(value) is not None

def obj_pairs(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "duplicate-json-key")
        result[key] = value
    return result

def manifest(raw, expected_type):
    try:
        data = json.loads(raw.decode("utf-8"), object_pairs_hook=obj_pairs,
                          parse_constant=lambda _: (_ for _ in ()).throw(Hold("invalid-json-number")))
    except (ValueError, UnicodeError, RecursionError):
        raise Hold("invalid-json") from None
    require(type(data) is dict and type(data.get("schemaVersion")) is int
            and data["schemaVersion"] == 2 and data.get("mediaType") == expected_type,
            "invalid-manifest")
    return data

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise Hold("redirect-refused")

def one_header(response, name, optional=False):
    values = response.headers.get_all(name, [])
    if optional and not values:
        return None
    require(len(values) == 1, "header-missing-or-duplicate")
    return values[0]

def fetch(ref, types):
    require(ref == TAG or sha(ref), "invalid-reference")
    url = ORIGIN + ROOT + ref
    request = urllib.request.Request(url, method="GET", headers={
        "Accept": ", ".join(types), "Accept-Encoding": "identity",
        "User-Agent": "KOC-OCI-metadata-diagnostic/1", "Connection": "close",
    })
    start = time.monotonic_ns()
    # Standard environment/TLS policy, no alternate endpoint or auth handler.
    opener = urllib.request.build_opener(NoRedirect())
    with opener.open(request, timeout=TIMEOUT) as response:
        require(response.status == 200 and response.geturl() == url, "wrong-response")
        content_type = one_header(response, "Content-Type")
        declared = one_header(response, "Content-Length")
        claimed = one_header(response, "Docker-Content-Digest")
        encoding = one_header(response, "Content-Encoding", optional=True)
        require(content_type in types and encoding in (None, "identity"), "wrong-content-type")
        require(re.fullmatch(r"[1-9][0-9]{0,6}", declared or "") is not None
                and int(declared) <= LIMIT, "size-bound")
        require(sha(claimed), "missing-digest")
        raw = response.read(LIMIT + 1)
        require(len(raw) == int(declared) and 0 < len(raw) <= LIMIT,
                "size-mismatch")
        require(digest(raw) == claimed, "digest-mismatch")
        if sha(ref):
            require(ref == claimed, "immutable-digest-mismatch")
    elapsed_ms = (time.monotonic_ns() - start) // 1_000_000
    return raw, content_type, claimed, elapsed_ms

def check_response(value, types, ref):
    raw, media_type, claimed, elapsed = value
    require(type(raw) is bytes and 0 < len(raw) <= LIMIT and media_type in types
            and sha(claimed) and digest(raw) == claimed, "invalid-response")
    require(type(elapsed) is int and 0 <= elapsed <= 75000, "invalid-elapsed")
    if sha(ref):
        require(ref == claimed, "immutable-digest-mismatch")
    return manifest(raw, media_type), {
        "digest": claimed, "mediaType": media_type,
        "bytes": len(raw), "elapsedMs": elapsed}

def descriptor(value, types):
    require(type(value) is dict and value.get("mediaType") in types
            and sha(value.get("digest")) and type(value.get("size")) is int
            and 0 < value["size"] <= LIMIT, "invalid-descriptor")
    require("urls" not in value and "data" not in value, "external-or-inline-descriptor")
    return {key: value[key] for key in ("digest", "mediaType", "size")}

def discover(read=fetch):
    tag_raw = read(TAG, INDEX_TYPES)
    _, tag = check_response(tag_raw, INDEX_TYPES, TAG)
    pinned = read(tag["digest"], INDEX_TYPES)
    data, index = check_response(pinned, INDEX_TYPES, tag["digest"])
    require(pinned[:3] == tag_raw[:3], "tag-index-mismatch")
    entries = data.get("manifests")
    require(type(entries) is list and 1 <= len(entries) <= 64
            and all(type(row) is dict for row in entries), "invalid-index")
    match = [row for row in entries
             if type(row.get("platform")) is dict
             and row["platform"].get("os") == "linux"
             and row["platform"].get("architecture") == "amd64"]
    require(len(match) == 1 and match[0]["platform"].get("variant") in (None, ""),
            "ambiguous-platform")
    child = descriptor(match[0], MANIFEST_TYPES)
    child_raw = read(child["digest"], MANIFEST_TYPES)
    data, child_proof = check_response(child_raw, MANIFEST_TYPES, child["digest"])
    require(child_proof["bytes"] == child["size"]
            and child_proof["mediaType"] == child["mediaType"], "child-descriptor-mismatch")
    config = descriptor(data.get("config"), CONFIG_TYPES)
    # Config is a descriptor only. No config or layer blob request.
    return {
        "status": "metadata-only", "repository": "mcr.microsoft.com/playwright",
        "tag": TAG, "platform": "linux/amd64", "platformMatches": len(match),
        "tagRead": tag, "indexRead": index, "childRead": child_proof,
        "configDescriptor": config, "configFetched": False, "layersFetched": False,
        "imagePulled": False, "browserExecuted": False,
    }

def main():
    try:
        result = discover()
    except Hold as error:
        print("FIREFOX_OCI_HOLD " + json.dumps({"reason": str(error)}), flush=True)
        return 2
    except Exception:
        print('FIREFOX_OCI_HOLD {"reason":"metadata-unavailable"}', flush=True)
        return 2
    print("FIREFOX_OCI_METADATA " + json.dumps(result, sort_keys=True, separators=(",", ":")), flush=True)
    return 0

if __name__ == "__main__":
    sys.exit(main())
