"""Future-only two-arm WebKit mirror pilot. Not a production release verifier."""
import hashlib, json, os, re, subprocess, sys
from pathlib import Path
from guide_cross_manifest import artifact, assigned, digest, extract
from guide_cross_runner import launches, COMMAND_TIMEOUT_S

BASE="900a4cf02f7f0cfc34e6394a04a9eac79db0a031"
PRODUCT="d7e931f3a214af582834f6e052c18495874afb7f9c68bb4bcd6d2c7ecee2b7fd"
MANIFEST="41e65a46d7f3457955660c31a514fc3de22fa8344ffd1d5e309a5f3490069b07"
POCKETS={"noble","noble-updates","noble-backports","noble-security"}
MIRROR=Path("/etc/apt/apt-mirrors.txt")
KEY=Path("/usr/share/keyrings/ubuntu-archive-keyring.gpg")
CLOUD={"http://azure.archive.ubuntu.com/ubuntu/","http://us-east-2.ec2.archive.ubuntu.com/ubuntu/"}

def sha(data): return hashlib.sha256(data).hexdigest()
def run(*args): return subprocess.check_output(args)
def dump(p,value): p.write_text(json.dumps(value,sort_keys=True,indent=2)+"\n")
def stock(data):
    rows=[line.split() for line in data.decode().splitlines() if line.strip()]
    assert len(rows)==3 and all(len(r)==2 for r in rows)
    assert rows[0][0] in CLOUD and rows[0][1]=="priority:1"
    assert rows[1]==["https://archive.ubuntu.com/ubuntu/","priority:2"]
    assert rows[2]==["https://security.ubuntu.com/ubuntu/","priority:3"]
    return rows
def alternative(data):
    rows=stock(data)
    rows[0][1],rows[1][1]="priority:2","priority:1"
    return "".join("\t".join(r)+"\n" for r in rows).encode()
def source_check():
    assert run("dpkg","--print-architecture").strip()==b"amd64"
    release=Path("/etc/os-release").read_text()
    assert re.search(r'^VERSION_ID="?24\.04"?$',release,re.M)
    assert re.search(r'^VERSION_CODENAME="?noble"?$',release,re.M)
    p=Path("/etc/apt/sources.list.d/ubuntu.sources")
    text=p.read_text()
    suites=set()
    for stanza in re.split(r"\n\s*\n",text.strip()):
        lines=[line for line in stanza.splitlines() if line.strip() and not line.lstrip().startswith("#")]
        fields=dict(line.split(":",1) for line in lines)
        assert len(fields)==len(lines)
        assert fields["Types"].split()==["deb"]
        assert fields["URIs"].split()==["mirror+file:/etc/apt/apt-mirrors.txt"]
        assert fields["Signed-By"].strip()==str(KEY)
        assert set(fields["Components"].split())=={"main","restricted","universe","multiverse"}
        assert not set(fields)&{"Trusted","Allow-Insecure","Allow-Weak","Allow-Downgrade-To-Insecure","Check-Valid-Until","Valid-Until-Min","Valid-Until-Max","Check-Date"}
        if "Architectures" in fields: assert "amd64" in fields["Architectures"].split()
        suites.update(fields["Suites"].split())
    assert suites==POCKETS
    other=[Path("/etc/apt/sources.list"),*Path("/etc/apt/sources.list.d").glob("*.list"),*Path("/etc/apt/sources.list.d").glob("*.sources")]
    return {str(x):sha(x.read_bytes()) for x in sorted(set([KEY,*other])) if x.is_file()}
def signed_pockets():
    found={}
    for p in sorted(Path("/var/lib/apt/lists").glob("*InRelease")):
        raw=p.read_bytes()
        if not re.search(rb"^Origin: Ubuntu\r?$",raw,re.M): continue
        suite=re.search(rb"^Suite: ([^\r\n]+)",raw,re.M)
        assert suite
        suite=suite.group(1).decode()
        if suite not in POCKETS: continue
        # APT performed its own signature validation; independently attest the same signed index.
        subprocess.run(["gpgv","--keyring",str(KEY),str(p)],check=True)
        dates={key:(m.group(1).decode() if (m:=re.search(rb"^"+key.encode()+rb": ([^\r\n]+)",raw,re.M)) else None) for key in ("Date","Valid-Until")}
        rec={"sha256":sha(raw),**dates}
        assert dates["Date"]
        assert suite not in found or found[suite]==rec
        found[suite]=rec
    assert set(found)==POCKETS,found
    return found
def snapshot(dest,phase):
    dest.mkdir(parents=True,exist_ok=True)
    assert phase in ("before","after")
    mirror=MIRROR.read_bytes(); stock(mirror)
    (dest/f"mirror-{phase}.txt").write_bytes(mirror)
    dpkg=run("dpkg-query","-W","-f=${binary:Package}\t${Version}\t${db:Status-Abbrev}\n")
    (dest/f"dpkg-{phase}.tsv").write_bytes(b"\n".join(sorted(dpkg.splitlines()))+b"\n")
    config=run("apt-config","dump")
    assert not re.search(rb'^Acquire::(?:AllowInsecureRepositories|AllowDowngradeToInsecureRepositories|AllowWeakRepositories) "(?:1|true)";',config,re.M|re.I)
    assert not re.search(rb'^APT::Get::AllowUnauthenticated "(?:1|true)";',config,re.M|re.I)
    assert not re.search(rb'^Acquire::(?:Check-Valid-Until|Check-Date) "(?:0|false)";',config,re.M|re.I)
    (dest/f"apt-config-{phase}.txt").write_bytes(config)
    dump(dest/f"sources-{phase}.json",source_check())
    if phase=="before":
        dump(dest/"runner-image.json",{"image_os":os.environ["ImageOS"],"image_version":os.environ["ImageVersion"],"runner_os":os.environ["RUNNER_OS"],"arch":run("dpkg","--print-architecture").decode().strip()})
        (dest/"mirror-alternative.txt").write_bytes(alternative(mirror))
    else:
        assert not run("dpkg","--audit").strip()
        dump(dest/"signed-pockets.json",signed_pockets())
        (dest/"apt-policy.txt").write_bytes(run("apt-cache","policy"))
        (dest/"apt-index-targets.txt").write_bytes(run("apt-get","indextargets"))
def compare(root):
    dirs=[root/"mirror-pilot-default",root/"mirror-pilot-archive-first"]
    assert {x.name for x in root.iterdir()}=={x.name for x in dirs}
    rows=extract(Path("tools/guide_cross_browser_commands.json")); assert digest(rows)==MANIFEST
    work=assigned(rows,"webkit")[2]; assert len(work)==87
    receipts=[]
    for d in dirs:
        assert (d/"mirror-before.txt").read_bytes()==(d/"mirror-after.txt").read_bytes()
        stock((d/"mirror-before.txt").read_bytes())
        assert (d/"sources-before.json").read_bytes()==(d/"sources-after.json").read_bytes()
        assert (d/"apt-config-before.txt").read_bytes()==(d/"apt-config-after.txt").read_bytes()
        mirror=(d/"mirror-effective.txt").read_bytes()
        expected=(d/"mirror-before.txt").read_bytes()
        if d.name.endswith("archive-first"): expected=alternative(expected)
        assert mirror==expected
        raw=(d/"install.log").read_text(errors="strict")
        assert not re.search(r"^(?:W:|E:|Err:)",raw,re.M)
        assert set(json.loads((d/"signed-pockets.json").read_text()))==POCKETS
        folder=d/"receipt"; rec=json.loads((folder/"receipt.json").read_text())
        assert set(x.name for x in folder.iterdir())=={"receipt.json","http.log",*(f"{n}.log" for n,_,_ in work)}
        assert rec["engine"]=="webkit" and rec["shard"]==2 and rec["manifest_sha"]==MANIFEST
        assert rec["artifact_sha"]==PRODUCT==rec["artifact_after"] and rec["source_clean_after"] is True
        assert rec["base_sha"]==BASE and rec["attempt"]=="1"
        assert rec["checkout"]==rec["authored_head"]==os.environ["GITHUB_SHA"]
        assert rec["run_id"]==os.environ["GITHUB_RUN_ID"]
        assert re.fullmatch(r"[a-f0-9]{40}",rec["tree"])
        assert re.fullmatch(r"[a-f0-9]{64}",rec["executable_sha256"])
        assert rec["executable"].endswith("/pw_run.sh")
        assert [(o["line"],o["command"]) for o in rec["commands"]]==[(n,c) for n,_,c in work]
        for o in rec["commands"]:
            assert o["exit_code"]==0 and o["launch_ok"] is True and o["cleanup_ok"] is True and o["timed_out"] is False
            assert 0<o["budget_s"]<=COMMAND_TIMEOUT_S and not o["failure_reason"]
            blob=(folder/f'{o["line"]}.log').read_bytes(); assert sha(blob)==o["log_sha256"]
            assert launches(blob.decode("utf-8",errors="replace"),rec["executable"])==o["actual_launches"]
        receipts.append(rec)
    for name in ("runner-image.json","mirror-before.txt","sources-before.json","sources-after.json","dpkg-before.tsv","dpkg-after.tsv","apt-config-before.txt","apt-config-after.txt","signed-pockets.json","playwright-version.txt"):
        assert (dirs[0]/name).read_bytes()==(dirs[1]/name).read_bytes(),f"PAIR NOT COMPARABLE: {name}"
    for name in ("checkout","tree","executable","executable_sha256","manifest_sha","artifact_sha"):
        assert receipts[0][name]==receipts[1][name],name
    assert (dirs[0]/"playwright-version.txt").read_text().strip()=="1.62.1"
    for d in dirs:
        times={name:int((d/name).read_text()) for name in ("build-start","build-end","setup-start","setup-end","native-start","native-end")}
        assert list(times.values())==sorted(times.values())
        print(d.name,json.dumps({k:(times[b]-times[a])/1e9 for k,a,b in [("build_s","build-start","build-end"),("setup_s","setup-start","setup-end"),("native_s","native-start","native-end"),("total_s","build-start","native-end")]}))
    print("FEASIBILITY ONLY: both exact 87-command native receipts and stock/signed/package witnesses match. Review raw install origin and timing; no automatic production adoption.")
if __name__=="__main__":
    if sys.argv[1]=="snapshot":snapshot(Path(sys.argv[2]),sys.argv[3])
    elif sys.argv[1]=="compare":compare(Path(sys.argv[2]))
    else:raise SystemExit("Unknown pilot operation")
