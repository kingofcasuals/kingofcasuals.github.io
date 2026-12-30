#!/usr/bin/env python3
"""Isolated #599 six-WK timing pilot helpers. Not a release verifier.
No network, installs, workflow triggers, cache, artifact upload, or production edits.
"""
import hashlib, json, re
from pathlib import Path
PIN={
 "guide_cross_manifest.py":"d496cb0e5f7cc8aea43653307c99f6c88d99d78c631b21ab9db8542e6f6760e9",
 "guide_cross_runner.py":"d6ebb84de471c78a10abf462168b7eb771864001b07c79f4bd62c27351221093",
 "guide_webkit_qualification.py":"0345e54c320a2cf101e0e123c1eb17fe07d5e77fd4af5ec2504c326696e89ebb",
 "guide_cross_browser_commands.json":"136deb448fa4941748bd70ebe5f1fae2aa5ee598a6bac122e09a4ee83c566590",
 "check_class_bookmark_planner_back_browser.cjs":"0d0b3b5deb0f4ec9f2c5cc7769e384c983c166c21494896f72f54f9f95ae87bf",
}
MANIFEST="f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134"
CUTS=(164,211,302,354,408)
COUNTS=(91,47,91,50,54,27)
CHECKOUT="efd836763ba66adfc9612c134bc9f181ffe72cc6"
TREE="1b4c921dcaee2281a233cb34073fb144f403d869"
PRODUCT="c3606ab01ba580e38e4ec5ffca89b3758f59a208c88b519c1f97f3b8739c4814"
PREFIX="KOC_WK_PILOT_FRAME "
# Conservative caps derived from authenticated #599 raw receipt measurements.
CAPS=(2*1024*1024,3*1024*1024,8000,1024)
MAX_FRAME_BYTES=4*1024*1024
PRIVACY_PATTERNS={
 "GitHubToken":r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})\b",
 "AuthorizationBearer":r"(?i)\bauthorization\s*[:=]\s*(?:bearer|basic)\s+[A-Za-z0-9+/_.=-]{8,}",
 "TokenAssignment":r"(?i)\b(?:GITHUB_TOKEN|ACTIONS_RUNTIME_TOKEN|ACTIONS_ID_TOKEN_REQUEST_TOKEN|AWS_SECRET_ACCESS_KEY|AZURE_CLIENT_SECRET|API_TOKEN|ACCESS_TOKEN|PASSWORD)\s*[:=]\s*[\"']?[A-Za-z0-9_./+=-]{12,}",
 "PrivateKey":r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
 "SignedTransfer":r"(?i)(?:[?&](?:sig|X-Amz-Signature|X-Goog-Signature)=)[A-Za-z0-9%+/_=-]{15,}",
 "Redacted":r"\*\*\*",
 "ProviderOwnerField":r"(?i)[\"'](?:accountName|ownerName|ownerAccount|playerName)[\"']\s*:\s*[\"'][^\"']+[\"']",
 "Email":r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b",
}
def privacy_screen(files):
 """Conservative pattern screen, not proof no possible secret exists."""
 for name,b in files.items():
  s=b.decode("utf-8",errors="strict")
  for category,pattern in PRIVACY_PATTERNS.items():
   need(re.search(pattern,s) is None,"Receipt privacy screen failed: "+category)
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def changed(s,old,new,n=1):
 need(s.count(old)==n,"Unexpected pinned harness occurrence")
 return s.replace(old,new)
def plan_tools(src):
 """Pure exact-byte adaptation; caller writes ONLY into separate temp directory."""
 data={n:(Path(src)/"tools"/n).read_bytes() for n in PIN}
 need(all(sha(data[n])==h for n,h in PIN.items()),"Source helper/fixture mismatch")
 rows=json.loads(data["guide_cross_browser_commands.json"])
 need(len(rows)==360 and sha(json.dumps(rows,separators=(",",":"),ensure_ascii=False).encode())==MANIFEST,"Manifest mismatch")
 ids=[r[0] for r in rows]
 need(len(set(ids))==360 and ids==sorted(ids),"Manifest order")
 bounds=[0,*[ids.index(n)+1 for n in CUTS],360]
 chunks=[rows[a:b] for a,b in zip(bounds,bounds[1:])]
 need(tuple(map(len,chunks))==COUNTS and [r for c in chunks for r in c]==rows and 410 in [r[0] for r in chunks[5]],"Six-way partition mismatch")
 m=data["guide_cross_manifest.py"].decode()
 m=changed(m,"SHARD_COUNT=4","SHARD_COUNT=6")
 m=changed(m,"'webkit':(189,305,385)","'webkit':(164,211,302,354,408)")
 # Only WebKit is executable under this temporary adaptation.
 m=changed(m,"def assigned(rows,engine):\n    assert engine in ENGINES","def assigned(rows,engine):\n    assert engine == 'webkit'")
 q=data["guide_webkit_qualification.py"].decode()
 q=changed(q,"assigned(rows,'webkit')[3]","assigned(rows,'webkit')[5]")
 q=changed(q,"'shard':3","'shard':5",3)
 out={"guide_cross_manifest.py":m.encode(),"guide_cross_runner.py":data["guide_cross_runner.py"],"guide_webkit_qualification.py":q.encode(),"guide_cross_browser_commands.json":data["guide_cross_browser_commands.json"]}
 for n,b in out.items():
  if n.endswith(".py"):compile(b,n,"exec")
 return chunks,out
def member_names(chunks,shard,kind):
 need(type(shard) is int and 0<=shard<6,"wrong shard")
 if kind=="native":
  return {"receipt.json","http.log",*(str(r[0])+".log" for r in chunks[shard])}
 need(kind=="mapped" and shard==5,"wrong mapped lane")
 return {"receipt.json","http.log","probe.log",*(str(i)+".log" for i in range(1,6))}
def read_members(directory,expected,max_file,max_total):
 """Read only exact existing approved receipt members, no symlinks or extras."""
 d=Path(directory)
 need(d.is_dir() and not d.is_symlink(),"bad receipt directory")
 need({p.name for p in d.iterdir()}==expected,"receipt member set mismatch")
 out={};size=0
 for name in sorted(expected):
  p=d/name
  need(p.is_file() and not p.is_symlink(),"nonregular receipt member")
  n=p.stat().st_size;need(n<=max_file and size+n<=max_total,"receipt transport cap")
  b=p.read_bytes();need(len(b)==n,"changed receipt size");b.decode("utf-8",errors="strict")
  out[name]=b;size+=n
 return out
def frame(files,context,max_file,max_total,max_lines,max_line):
 """Returns plain JSON frames; strict UTF-8 only. No hidden byte encoding.
 Caller must review actual public receipt scope before emission.
 Limits are required inputs from independently established actual capacity.
 """
 need((max_file,max_total,max_lines,max_line)==CAPS,"unverified transport caps")
 privacy_screen(files)
 need(set(context)=={"run","attempt","shard","kind","checkout","product"},"context fields")
 need(all(isinstance(context[k],str) and context[k].isdigit() for k in ("run","attempt")) and type(context["shard"]) is int and context["kind"] in ("native","mapped") and context["checkout"]==CHECKOUT and context["product"]==PRODUCT,"context identity")
 need(sum(map(len,files.values()))<=max_total,"receipt transport cap")
 def encode(x):return PREFIX+json.dumps(x,ensure_ascii=False,separators=(",",":"),sort_keys=True)
 records=[]
 for name,b in sorted(files.items()):
  need(len(b)<=max_file,"file transport cap")
  s=b.decode("utf-8",errors="strict")
  # 384 code points worst-case 2304 JSON escaped bytes; still measure actual line.
  parts=[s[i:i+384] for i in range(0,len(s),384)] or [""]
  records.append({"type":"file","name":name,"bytes":len(b),"sha":sha(b),"parts":len(parts)})
  for i,part in enumerate(parts):
   records.append({"type":"part","name":name,"i":i,"sha":sha(part.encode()),"text":part})
 lines=[encode({"type":"begin","context":context,"files":len(files),"bytes":sum(map(len,files.values()))}),*(encode(r) for r in records)]
 lines.append(encode({"type":"end","context":context,"records":len(records),"sha":sha(("\n".join(lines)+"\n").encode())}))
 need(len(lines)<=max_lines and all(len(l.encode())<=max_line for l in lines) and sum(len(l.encode())+1 for l in lines)<=MAX_FRAME_BYTES,"frame transport cap")
 return lines
def unframe(lines,expected,context,max_file,max_total,max_lines,max_line):
 """Exact ordered transport verification. Caller strips only authenticated GitHub prefix.
 Does not accept missing/extra/duplicate/reordered/altered records.
 """
 need((max_file,max_total,max_lines,max_line)==CAPS and len(lines)<=max_lines and all(len(l.encode())<=max_line and l.startswith(PREFIX) for l in lines) and sum(len(l.encode())+1 for l in lines)<=MAX_FRAME_BYTES,"frame envelope cap/format")
 values=[json.loads(l[len(PREFIX):]) for l in lines]
 need(len(values)>=2,"missing envelope")
 h,t=values[0],values[-1]
 need(h=={"type":"begin","context":context,"files":len(expected),"bytes":h.get("bytes")} and type(h["bytes"]) is int and 0<=h["bytes"]<=max_total,"header mismatch")
 need(t=={"type":"end","context":context,"records":len(values)-2,"sha":sha(("\n".join(lines[:-1])+"\n").encode())},"trailer mismatch")
 out={};i=1
 for name in sorted(expected):
  need(i<len(values)-1,"missing file")
  f=values[i];i+=1
  need(set(f)=={"type","name","bytes","sha","parts"} and f["type"]=="file" and f["name"]==name and type(f["bytes"]) is int and 0<=f["bytes"]<=max_file and type(f["parts"]) is int and 1<=f["parts"]<=max_lines,"file framing")
  pieces=[]
  for j in range(f["parts"]):
   need(i<len(values)-1,"missing part")
   r=values[i];i+=1
   need(set(r)=={"type","name","i","sha","text"} and r["type"]=="part" and r["name"]==name and type(r["i"]) is int and r["i"]==j and isinstance(r["text"],str),"part framing")
   b=r["text"].encode("utf-8",errors="strict");need(sha(b)==r["sha"],"part digest");pieces.append(b)
  b=b"".join(pieces);need(len(b)==f["bytes"] and sha(b)==f["sha"],"raw file digest");out[name]=b
 need(i==len(values)-1 and sum(map(len,out.values()))==h["bytes"],"extra records or byte mismatch")
 # Canonical exact framing rejects silent JSON normalization, duplicates and extra object keys.
 need(frame(out,context,max_file,max_total,max_lines,max_line)==lines,"noncanonical transport")
 return out
