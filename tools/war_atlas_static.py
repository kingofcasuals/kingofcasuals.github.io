"""Exact source-to-artifact War Atlas shell and immutable six-file closure.
No public cache content is accepted by the guide product build.
"""
from pathlib import Path
import hashlib,json,re
NAMES=('background.mjs','cache.mjs','model.mjs','owner-source.mjs','war.css','war.mjs')
ALL=('index.html',*NAMES)
# Future releases may list only actual previous approved immutable closure digests here.
RETAINED_BUNDLES=()
HEX=re.compile(r'[a-f0-9]{64}\Z')
def require(ok,msg):
    if not ok:raise ValueError(msg)
def digest(b):return hashlib.sha256(b).hexdigest()
def closure(files):
    require(set(files)==set(NAMES) and all(isinstance(v,bytes) and 0<len(v)<=1048576 for v in files.values()),'exact six-file War Atlas closure')
    return digest(json.dumps([[n,digest(files[n])] for n in sorted(files)],separators=(',',':'),ensure_ascii=False).encode())
def payloads(authored):
    root=Path(authored)/'war-atlas'
    home=(Path(authored)/'views/overview.html').read_text(encoding='utf8')
    if not root.exists():
        require('id="home-war-atlas"' not in home,'War Atlas Home link lacks static route')
        return {}
    require(root.is_dir() and not root.is_symlink(),'War Atlas source root')
    require({x.name for x in root.iterdir()}==set(ALL),'War Atlas source allowlist, no cache/test files')
    require(all((root/n).is_file() and not (root/n).is_symlink() for n in ALL),'War Atlas source symlink or nonfile')
    p={n:(root/n).read_bytes() for n in NAMES}; h=(root/'index.html').read_bytes()
    require(h.count(b'href="./war.css"')==1 and h.count(b'src="./war.mjs"')==1 and b'data-cache-mode=' not in h,'unexpected authored map shell')
    require(h.count(b'<script type="module"')==1 and b'connect-src \'self\' https://raw.githubusercontent.com;' in h and not re.search(rb'<(?:iframe|img|object|embed|video)\b',h),'unexpected source map embed/CSP')
    require(home.count('id="home-war-atlas"')==1 and 'id="home-war-atlas" class="btn" href="./war-atlas/"' in home,'exact War Atlas Home route')
    imports={'background.mjs':set(),'cache.mjs':{'model.mjs'},'model.mjs':set(),'owner-source.mjs':{'model.mjs','cache.mjs'},'war.mjs':{'background.mjs','model.mjs','cache.mjs','owner-source.mjs'}}
    for n,expected in imports.items():
        s=p[n].decode('utf8')
        found=set(re.findall(r"^import .*? from '\./([a-z.-]+\.mjs)';$",s,re.M))
        require(found==expected and len(re.findall(r'^import\s',s,re.M))==len(expected),'unexpected map module import closure: '+n)
    require(p['cache.mjs'].count(b"new URL('./cache-v3/'+name+'.json',location.href)")==1 and b"new URL('./cache/'+name+'.json',location.href)" not in p['cache.mjs'],'map must read the fixed versioned same-origin cache from stable shell')
    bundle=closure(p);prefix=f'war-atlas/assets/{bundle}/'
    h=h.replace(b'href="./war.css"',f'href="./assets/{bundle}/war.css"'.encode()).replace(b'src="./war.mjs"',f'src="./assets/{bundle}/war.mjs"'.encode())
    return {'war-atlas/index.html':h,**{prefix+n:v for n,v in p.items()}}
def retained(artifact,current):
    root=Path(artifact)/'war-atlas/assets'
    if not root.exists():return set()
    require(root.is_dir() and not root.is_symlink(),'invalid War Atlas assets root')
    allowed=set(RETAINED_BUNDLES)|{k.split('/')[2] for k in current if k.startswith('war-atlas/assets/')}
    require(all(HEX.fullmatch(v) for v in allowed),'invalid approved retained bundle pin')
    seen=set()
    for d in root.iterdir():
        require(d.is_dir() and not d.is_symlink() and HEX.fullmatch(d.name) and d.name in allowed,'unexpected retained map bundle path')
        entries=list(d.iterdir())
        require({x.name for x in entries}==set(NAMES) and all(x.is_file() and not x.is_symlink() for x in entries),'incomplete or extra retained immutable map closure')
        files={x.name:x.read_bytes() for x in entries};require(closure(files)==d.name,'retained map bundle hash mismatch')
        seen.update(x.relative_to(artifact).as_posix() for x in entries)
    return seen
