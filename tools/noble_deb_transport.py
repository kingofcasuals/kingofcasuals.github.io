"""One-shot Noble package transport experiment. Diagnostic only; no release credit."""
from pathlib import Path
import hashlib, json, os, re, subprocess, sys, tempfile, time, selectors, signal, stat, shlex, math, select
import datetime, email.utils, urllib.parse, urllib.request
import guide_cross_runner as cross
from guide_cross_manifest import extract, digest, artifact

BRANCH='refs/heads/experimental/koc-noble-deb-transport-20270101-a01'
REPO='kingofcasuals/kingofcasuals.github.io'
ACTOR='EMP1241'
ACTOR_ID='64876321'
PARENT='2105fee9afa549f0d9b142b3bd010667f406b631'
PARENT_TREE='fc1d3abd5f0f6068ced654eefb107fc215ac3992'
PRODUCT='41b72ed6c248c28bda8a2e1aea16a2b53b7eab8db309d82065dcf31712c3114b'
MANIFEST='f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134'
WORKFLOW='.github/workflows/isolated-noble-deb-transport.yml'
HELPER='tools/noble_deb_transport.py'
FIXTURES={190:'tools/check_picker_empty_prompt_browser.cjs',408:'tools/check_passive_share_undo_browser.cjs'}
FIXTURE_PINS={190:'28cf96eb0746dd22fb6debcba2a52cc327007d3908136abd4b363d14d9214692',408:'5246f4433786564fca998d7f011977dae613e055510e9cb2101c61383d0f17c0'}
SHA=re.compile(r'[0-9a-f]{64}\Z')
GIT=re.compile(r'[0-9a-f]{40}\Z')
NAME=re.compile(r'[a-z0-9][a-z0-9+.-]{0,159}\Z')
VERSION=re.compile(r'[A-Za-z0-9][A-Za-z0-9.+:~_-]{0,159}\Z')
ARCH={'amd64','all'}
SUITES={'noble','noble-updates','noble-security','noble-backports'}
COMPONENTS={'main','restricted','universe','multiverse'}
LIBS=["gstreamer1.0-libav","gstreamer1.0-plugins-bad","gstreamer1.0-plugins-base","gstreamer1.0-plugins-good","libicu74","libatomic1","libatk-bridge2.0-0t64","libatk1.0-0t64","libcairo-gobject2","libcairo2","libdbus-1-3","libdrm2","libenchant-2-2","libepoxy0","libevent-2.1-7t64","libflite1","libfontconfig1","libfreetype6","libgbm1","libgdk-pixbuf-2.0-0","libgles2","libglib2.0-0t64","libgstreamer-gl1.0-0","libgstreamer-plugins-bad1.0-0","libgstreamer-plugins-base1.0-0","libgstreamer1.0-0","libgtk-4-1","libharfbuzz-icu0","libharfbuzz0b","libhyphen0","libjpeg-turbo8","liblcms2-2","libmanette-0.2-0","libopus0","libpango-1.0-0","libpangocairo-1.0-0","libpng16-16t64","libsecret-1-0","libvpx9","libwayland-client0","libwayland-egl1","libwayland-server0","libwebp7","libwebpdemux2","libwoff1","libx11-6","libxkbcommon0","libxml2","libxslt1.1","libx264-164","libavif16","xvfb","fonts-noto-color-emoji","fonts-unifont","xfonts-cyrillic","xfonts-scalable","fonts-liberation","fonts-ipafont-gothic","fonts-wqy-zenhei","fonts-tlwg-loma-otf","fonts-freefont-ttf"]
LIBS_HASH='597af9f43055cc2ebc7502a7260e9afbb3d6f3cbfe12df07a2ae609af30dafad'
APT_ARGS=['apt-get','install','-y','--no-install-recommends',*LIBS]
MAX_LOG=16*1024*1024
MAX_INDEX=512*1024*1024
BASE='http://127.0.0.1:8765/'
MIRROR=Path('/etc/apt/apt-mirrors.txt')
SOURCE=Path('/etc/apt/sources.list.d/ubuntu.sources')
KEYRING=Path('/usr/share/keyrings/ubuntu-archive-keyring.gpg')
LISTS=Path('/var/lib/apt/lists')
STATUS=Path('/var/lib/dpkg/status')
EXT=Path('/var/lib/apt/extended_states')
ARCHIVES=Path('/var/cache/apt/archives')
HISTORY=Path('/var/log/apt/history.log')
DPKG_LOG=Path('/var/log/dpkg.log')
STOCK=b'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n'
ADDED=b'http://archive.ubuntu.com/ubuntu/\tpriority:0 type:deb\n'
CANDIDATE=STOCK+ADDED
STOCK_SHA='e0d6b0af979e4662d16357a27ae456cc6f21e26da031540f4df8706ebed1d583'
CANDIDATE_SHA='011fbccd787a692ae5264c6dd56ce9574af5349731072e02e3b61456dcbe69c1'
STOCK_INDEX={'http://azure.archive.ubuntu.com/ubuntu','https://archive.ubuntu.com/ubuntu','https://security.ubuntu.com/ubuntu'}
NEW_DEB='http://archive.ubuntu.com/ubuntu'
TREE_PINS=('8234ebc59c2b4949bcee39e1b47b95937eda6e9aa86fbd4986b0042de2a50a1f','1aee7fc2f91a8d7745fa075bd6896df3bfcde2c00ccdcbbc3249f220382b5fa9')
EXE='/home/runner/.cache/ms-playwright/webkit-2370/pw_run.sh'
EXE_SHA='a85baad3d8c07173ac387a59b41500c382b21ed692afe0964d29aac247ccc63b'
WK_BUNDLE={'minibrowser_launcher':'990aafd77eb05fb166c0ab5ae9765d1e6ea728e1643f3d61773cb19be869e277','minibrowser':'cabd927f18f32bc22280fc5f730b84d035dd2bfb71cb53fad3ed1c3e2f3de5ef','network_process':'9a3d142a2b4f9869dc8de529d561db7ce4244c1da8442d9e9a48442c06be05d0','libsoup':'47ac78474975d417b377a68cbbea58794a90c533f8ec93f6d2c6d96312956bd7'}
EXPECTED_CONFIG={'APT::Architecture':'amd64','Acquire::AllowDowngradeToInsecureRepositories':'0','Acquire::AllowInsecureRepositories':'0','Acquire::AllowWeakRepositories':'0','Acquire::Retries':'1','Acquire::http::Timeout':'15','Acquire::https::Timeout':'15'}
def h(b): return hashlib.sha256(b).hexdigest()
def emit(label, data):
    raw=json.dumps(data,sort_keys=True,separators=(',',':'),ensure_ascii=True)
    check(len(raw)<=65536,'receipt-limit')
    print(label+' '+raw,flush=True)
def check(ok,label):
    if not ok: raise ValueError(label)
def sha(p): return cross.sha_file(Path(p))
def git(src,*args):
    p=subprocess.run(['git',*args],cwd=src,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,check=True,timeout=20)
    return p.stdout.strip()
def event_check(event, env):
    check(GIT.fullmatch(PARENT) and GIT.fullmatch(PARENT_TREE) and SHA.fullmatch(PRODUCT),'resolved-candidate-pins')
    check(env.get('GITHUB_EVENT_NAME')=='push' and env.get('GITHUB_REF')==BRANCH and env.get('GITHUB_REPOSITORY')==REPO,'event-context')
    check(env.get('GITHUB_RUN_ATTEMPT')=='1' and env.get('GITHUB_ACTOR')==ACTOR and env.get('GITHUB_ACTOR_ID')==ACTOR_ID and env.get('GITHUB_TRIGGERING_ACTOR')==ACTOR,'actor-attempt')
    check(GIT.fullmatch(env.get('GITHUB_SHA','')) and env.get('GITHUB_RUN_ID','').isdigit(),'run-identity')
    check(event.get('before')==PARENT and event.get('after')==env['GITHUB_SHA'] and event.get('ref')==BRANCH,'event-commit')
    check(all(event.get(k) is False for k in ('created','deleted','forced')),'event-kind')
    check(event.get('sender',{}).get('id')==int(ACTOR_ID) and event['sender'].get('type')=='User','event-sender')
    check(event.get('repository',{}).get('full_name')==REPO and event['repository'].get('private') is False,'event-repository')
def check_product(manifest_hash, product_hash):
    check(manifest_hash==MANIFEST and product_hash==PRODUCT,'product-manifest')
def tree_without_diagnostic(src):
    lines=git(src,'ls-tree','-r','HEAD').splitlines()
    root={}
    for line in lines:
        meta,path=line.split('\t',1)
        mode,kind,blob=meta.split(' ')
        if path in (WORKFLOW,HELPER):continue
        check(mode=='100644' and kind=='blob' and GIT.fullmatch(blob),'source-mode')
        cur=root
        parts=path.split('/')
        for name in parts[:-1]:cur=cur.setdefault(name,{})
        cur[parts[-1]]=bytes.fromhex(blob)
    def tree(d):
        payload=b''
        for name,child in sorted(d.items(),key=lambda it:(it[0]+('/' if isinstance(it[1],dict) else '')).encode()):
            isdir=isinstance(child,dict)
            payload+=(b'40000' if isdir else b'100644')+b' '+name.encode()+b'\0'+(tree(child) if isdir else child)
        return hashlib.sha1(b'tree '+str(len(payload)).encode()+b'\0'+payload).digest()
    return tree(root).hex()
def guard(src,env):
    event_check(json.loads(Path(env['GITHUB_EVENT_PATH']).read_text()),env)
    head=env['GITHUB_SHA']
    check(git(src,'rev-parse','HEAD')==head,'checkout')
    check(git(src,'rev-list','--parents','-n1','HEAD')==head+' '+PARENT,'sole-parent')
    check(git(src,'rev-parse','HEAD^^{tree}')==PARENT_TREE,'parent-tree')
    expected={'A\t'+WORKFLOW,'A\t'+HELPER}
    check(set(git(src,'diff-tree','--no-commit-id','--name-status','-r','HEAD').splitlines())==expected,'exact-two-added-paths')
    check(tree_without_diagnostic(src)==PARENT_TREE,'combined-diagnostic-tree')
    check(not git(src,'status','--porcelain','--untracked-files=all'),'source-clean')
    for key,path in [('FIXTURE190_SHA',FIXTURES[190]),('FIXTURE408_SHA',FIXTURES[408]),('HARNESS_SHA',HELPER)]:
        check(SHA.fullmatch(env.get(key,'')) and sha(src/path)==env[key] and (key=='HARNESS_SHA' or env[key]==FIXTURE_PINS[190 if key=='FIXTURE190_SHA' else 408]),'source-pin-'+key)
    return {'checkout':head,'tree':git(src,'rev-parse','HEAD^{tree}'),'parent':PARENT,'parent_tree':PARENT_TREE,'combined_fixture_tree':PARENT_TREE,'run_id':env['GITHUB_RUN_ID'],'attempt':1,'actor_id':ACTOR_ID,'diagnostic_only':True}

# Privileged operation is intentionally tiny and does not import repository code.
SWAP_SOURCE = r"""
import os,sys,stat,tempfile,hashlib
p='/etc/apt/apt-mirrors.txt'
old=b'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n'
new=old+b'http://archive.ubuntu.com/ubuntu/\tpriority:0 type:deb\n'
def verify(ok):
    if not ok: raise SystemExit(1)
verify(len(old)==144 and len(new)==198)
verify(hashlib.sha256(old).hexdigest()=='e0d6b0af979e4662d16357a27ae456cc6f21e26da031540f4df8706ebed1d583')
verify(hashlib.sha256(new).hexdigest()=='011fbccd787a692ae5264c6dd56ce9574af5349731072e02e3b61456dcbe69c1')
mode=sys.argv[1]; verify(mode in ('enable','restore'))
with os.fdopen(os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK),'rb') as f:
    s=os.fstat(f.fileno()); verify(stat.S_ISREG(s.st_mode) and s.st_uid==0 and s.st_gid==0 and stat.S_IMODE(s.st_mode)==0o644)
    b=f.read(199)
def transition(mode,b,old,new):
    verify(mode in ('enable','restore'))
    if mode=='restore' and b==old:return None
    verify(b==(old if mode=='enable' else new))
    return new if mode=='enable' else old
want=transition(mode,b,old,new)
if want is None:sys.exit(0)
fd,path=tempfile.mkstemp(prefix='.koc-deb-',dir='/etc/apt')
try:
    with os.fdopen(fd,'wb') as f:
        f.write(want);f.flush();os.fchown(f.fileno(),s.st_uid,s.st_gid);os.fchmod(f.fileno(),stat.S_IMODE(s.st_mode));os.fsync(f.fileno())
    q=os.lstat(p);verify((q.st_dev,q.st_ino,q.st_size,q.st_mtime_ns,q.st_ctime_ns)==(s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns))
    os.replace(path,p)
    d=os.open('/etc/apt',os.O_RDONLY|os.O_DIRECTORY);os.fsync(d);os.close(d)
finally:
    if os.path.exists(path):os.unlink(path)
"""
def safe_read(p,limit=16*1024*1024):
    with os.fdopen(os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK),'rb') as f:
        st=os.fstat(f.fileno())
        check(stat.S_ISREG(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022 and st.st_size<=limit,'unsafe-stock-file')
        b=f.read(limit+1);check(len(b)==st.st_size,'stock-read-changed')
        return b
def fmeta(p):
    st=p.lstat()
    check(stat.S_ISREG(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,'unsafe-stock-file')
    return (st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns,st.st_ctime_ns)
def check_mirror(b,enabled=False):
    check(b==(CANDIDATE if enabled else STOCK),'mirror-exact')
    check(len(b)==(198 if enabled else 144) and h(b)==(CANDIDATE_SHA if enabled else STOCK_SHA),'mirror-pin')
    check(len(set(b.splitlines()))==len(b.splitlines()),'duplicate-mirror')
def mirror_mode(enabled):
    check_mirror(safe_read(MIRROR,198),enabled)
    s=MIRROR.lstat();check((s.st_uid,s.st_gid,stat.S_IMODE(s.st_mode))==(0,0,0o644),'mirror-mode')
def swap(mode):
    x=subprocess.run(['sudo','-n','/usr/bin/python3','-I','-B','-c',SWAP_SOURCE,mode],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=5)
    check(x.returncode==0,'mirror-swap');mirror_mode(mode=='enable')
def left(deadline,cap=30):
    n=min(cap,deadline-time.monotonic());check(n>0,'setup-deadline');return n
def call(args,deadline,cap=30,limit=MAX_LOG,ok=True):
    env=os.environ.copy();env['LC_ALL']='C'
    q=subprocess.run(args,env=env,capture_output=True,timeout=left(deadline,cap))
    check(len(q.stdout)<=limit and len(q.stderr)<=MAX_LOG,'command-output-limit')
    if ok:check(q.returncode==0,'read-only-command')
    return q
def stdout(args,deadline,cap=30,limit=MAX_LOG):
    return call(args,deadline,cap,limit).stdout
def deb822(raw):
    blocks=[]
    for block in re.split(r'\n[ \t]*\n',raw.decode('utf-8').strip()):
        if not block:continue
        fields={};last=None
        for row in block.splitlines():
            if row.startswith((' ','\t')):
                check(last is not None,'deb822-continuation')
                fields[last]+='\n'+row[1:]
            else:
                m=re.fullmatch(r'([A-Za-z0-9-]+):[ \t]*(.*)',row);check(m is not None,'deb822-field')
                k,v=m.groups();check(k not in fields,'deb822-duplicate');fields[k]=v;last=k
        blocks.append(fields)
    return blocks
def canonical_uri(s):
    p=urllib.parse.urlsplit(s)
    check(p.scheme in ('http','https') and p.hostname and not(p.username or p.password or p.port or p.query or p.fragment),'unsafe-uri')
    return s.rstrip('/')
def source_snapshot():
    paths=[p for p in [Path('/etc/apt/sources.list'),*sorted(SOURCE.parent.glob('*.list')),*sorted(SOURCE.parent.glob('*.sources'))] if p.exists() or p.is_symlink()]
    check(SOURCE in paths and len(paths)==3,'stock-source-count')
    values={str(p):safe_read(p,1048576) for p in paths}
    check(h(values[str(SOURCE)])=='4508181e0dd5578c33d1247db48ab4847910b25da85e0789c8e7b3140d1fb289','ubuntu-source')
    check(h(safe_read(KEYRING,1048576))=='80a36b0a6de2f69f49d2df75ef473ccde121e9e190b9ea01d20a4f63778d5c31','ubuntu-keyring')
    others=set()
    for p in paths:
        if p==SOURCE:continue
        b=values[str(p)].decode('utf-8')
        check(not re.search(r'(?i)(trusted|allow-insecure|allow-weak|allow-downgrade-to-insecure)\s*[:=]\s*(yes|true|1)',b),'other-source-trust')
        for line in b.splitlines():
            if line.lstrip().startswith('#'):continue
            for s in re.findall(r'https?://[^\s\]]+',line):others.add(canonical_uri(s))
    # Preserve all effective APT policy files, only internally, never print them.
    files=[Path('/etc/apt/apt.conf'),Path('/etc/apt/preferences'),*sorted(Path('/etc/apt/apt.conf.d').glob('*')),*sorted(Path('/etc/apt/preferences.d').glob('*'))]
    policies={str(p):safe_read(p,1048576) for p in files if p.exists() or p.is_symlink()}
    return (values,policies),others
def parse_config(raw):
    d={}
    for line in raw.decode('utf-8').splitlines():
        m=re.fullmatch(r'([^ ]+) "([^"]*)";',line)
        if m and m[1] in EXPECTED_CONFIG:
            check(m[1] not in d,'apt-option-duplicate');d[m[1]]=m[2]
        if m:
            k,v=m.groups()
            if k.lower() in ('apt::get::allowunauthenticated','acquire::allowinsecurerepositories','acquire::allowweakrepositories','acquire::allowdowngradetoinsecurerepositories'):
                check(v.lower() in ('0','false','no'),'apt-trust-option')
            if k.lower().endswith(('::verify-peer','::verify-host')):check(v.lower() in ('1','true','yes'),'apt-tls-option')
            if k.lower() in ('acquire::check-valid-until','acquire::check-date'):
                check(v.lower() in ('1','true','yes'),'apt-date-option')
    check(d==EXPECTED_CONFIG,'apt-stock-config')
# Linux pidfd ownership. No signal based solely on a numeric PID or PGID.
PACKAGE_COMMS={'apt','apt-get','dpkg','dpkg-deb','apt.systemd.dai','unattended-upgr','apt-helper','gpgv','sqv','http','https','mirror','store'}
def proc_record(pid):
    try:b=Path('/proc',str(pid),'stat').read_text(encoding='utf-8',errors='replace')
    except (FileNotFoundError,ProcessLookupError,PermissionError):return None
    end=b.rfind(')');begin=b.find('(')
    check(begin>0 and end>begin and int(b[:begin].strip())==pid,'proc-identity')
    fields=b[end+1:].split();check(len(fields)>=20,'proc-fields')
    return (pid,int(fields[19]),int(fields[1]),int(fields[2]),int(fields[3]),b[begin+1:end],fields[0])
def proc_table():
    rows={}
    for path in Path('/proc').iterdir():
        if not path.name.isdigit():continue
        v=proc_record(int(path.name))
        if v is not None:rows[v[0]]=v
    return rows
def proc_key(row):return row[0],row[1]
def active(row):return row[6] not in ('Z','X','x')
def owned_keys(rows,seeds):
    # The seed is the exact currently alive CLI identity or an already retained
    # pidfd identity previously observed below it. Follow PPID only in this
    # same snapshot; a recycled numeric PID cannot seed ownership.
    seeds={k for k in seeds if k[0] in rows and proc_key(rows[k[0]])==k}
    matched=set()
    for row in rows.values():
        cursor=row[0];seen=set()
        while cursor in rows and cursor not in seen:
            r=rows[cursor];key=proc_key(r)
            if key in seeds:matched.add(proc_key(row));break
            seen.add(cursor)
            parent=rows.get(r[2])
            if parent is not None and parent[1]>r[1]:break
            cursor=r[2]
    return matched
def pidfd_dead(fd):
    poll=select.poll();poll.register(fd,select.POLLIN)
    return bool(poll.poll(0))
class OwnedTree:
    def __init__(self,pid):
        self.root=pid;self.handles={}
        row=proc_record(pid)
        check(row is not None and self.attach(row),'owned-root-pidfd')
    def attach(self,row):
        k=proc_key(row)
        if k in self.handles:return True
        check(len(self.handles)<512,'owned-process-limit')
        try:fd=os.pidfd_open(k[0],0)
        except ProcessLookupError:return False
        current=proc_record(k[0])
        if current is None or proc_key(current)!=k or current[2:5]!=row[2:5] or pidfd_dead(fd):
            os.close(fd);return False
        self.handles[k]=fd;return True
    def refresh(self):
        rows=proc_table()
        seeds={k for k,fd in self.handles.items() if not pidfd_dead(fd)}
        for pid,start in owned_keys(rows,seeds):
            self.attach(rows[pid])
        return rows
    def owns(self,row):
        fd=self.handles.get(proc_key(row))
        return fd is not None and not pidfd_dead(fd)
    def live(self):
        rows=self.refresh()
        return [r for r in rows.values() if self.owns(r) and active(r)]
    def clean(self):
        self.refresh()
        return not any(not pidfd_dead(fd) for fd in self.handles.values())
    def close(self):
        for fd in self.handles.values():os.close(fd)
        self.handles.clear()
SIGNAL_SOURCE=r"""
import os,sys,json,signal
def record(pid):
    try:s=open('/proc/'+str(pid)+'/stat',encoding='utf-8',errors='replace').read()
    except (FileNotFoundError,ProcessLookupError,PermissionError):return None
    a=s.find('(');b=s.rfind(')');f=s[b+1:].split()
    if a<=0 or b<=a or int(s[:a].strip())!=pid or len(f)<20:return None
    return [pid,int(f[19]),int(f[2]),int(f[3])]
def same(a,b):
    return a is not None and a==b
sig=sys.argv[1];rows=json.loads(sys.argv[2])
if sig not in ('TERM','KILL') or not isinstance(rows,list) or len(rows)>512:raise SystemExit(1)
for row in rows:
    if not (isinstance(row,list) and len(row)==4 and all(type(x) is int and x>0 for x in row) and row[0]>1):raise SystemExit(1)
    pid=row[0]
    try:fd=os.pidfd_open(pid,0)
    except ProcessLookupError:continue
    try:
        # The actual pidfd is opened before checking start/group/session. If
        # the PID disappeared/recycled/moved meanwhile, never send a signal.
        if not same(record(pid),row):continue
        try:signal.pidfd_send_signal(fd,signal.SIGTERM if sig=='TERM' else signal.SIGKILL)
        except ProcessLookupError:pass
    finally:os.close(fd)
"""
def signal_owned(owned,sig):
    rows=owned.live()
    if not rows:return True
    # Each live identity has a retained pidfd and observed chain. The privileged
    # helper rechecks exact current starttime/group/session against a new pidfd.
    ids=[[r[0],r[1],r[3],r[4]] for r in rows]
    x=subprocess.run(['sudo','-n','/usr/bin/python3','-I','-B','-c',SIGNAL_SOURCE,sig,json.dumps(ids,separators=(',',':'))],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=3)
    return x.returncode==0
def disallow_other_apt(owned=None):
    rows=owned.refresh() if owned is not None else proc_table()
    for row in rows.values():
        if row[5] in PACKAGE_COMMS and active(row):
            current=proc_record(row[0])
            if current is None or proc_key(current)!=proc_key(row) or not active(current):continue
            check(owned is not None and owned.owns(current),'concurrent-package-process')
def stock(deadline):
    check(not any(os.environ.get(k) for k in ('APT_CONFIG','NODE_OPTIONS','LD_PRELOAD','LD_LIBRARY_PATH','PLAYWRIGHT_DOWNLOAD_HOST','PLAYWRIGHT_WEBKIT_DOWNLOAD_HOST','PLAYWRIGHT_BROWSERS_PATH','PLAYWRIGHT_HOST_PLATFORM_OVERRIDE','PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD')) and os.environ.get('ImageVersion')=='20261129.29.1' and os.environ.get('RUNNER_OS')=='Linux' and os.environ.get('RUNNER_ARCH')=='X64','stock-image')
    osrelease=dict(x.split('=',1) for x in Path('/etc/os-release').read_text().splitlines() if '=' in x)
    check({k:osrelease[k].strip('"') for k in ('ID','VERSION_ID','VERSION_CODENAME')}=={'ID':'ubuntu','VERSION_ID':'24.04','VERSION_CODENAME':'noble'},'stock-os')
    check(stdout(['dpkg','--print-architecture'],deadline).strip()==b'amd64','stock-arch')
    check(stdout(['dpkg','--print-foreign-architectures'],deadline).strip()==b'','foreign-arch')
    for name,version in [('apt',b'2.8.4ubuntu0.1'),('dpkg',b'1.22.6ubuntu6.6')]:
        check(stdout(['dpkg-query','-W','-f=${Version}',name],deadline).strip()==version,'stock-package-version')
    check(stdout(['dpkg','--audit'],deadline).strip()==b'','dpkg-unconfigured')
    mirror_mode(False)
    conf=stdout(['sudo','-n','env','LC_ALL=C','apt-config','dump'],deadline);parse_config(conf)
    paths=stdout(['apt-config','shell','S','Dir::State::status/f','L','Dir::State::lists/d','E','Dir::State::extended_states/f','A','Dir::Cache::archives/d'],deadline).decode('utf-8')
    parsed={}
    for x in shlex.split(paths):
        k,v=x.rstrip(';').split('=',1);parsed[k]=Path(v)
    check(parsed=={'S':STATUS,'L':LISTS,'E':EXT,'A':ARCHIVES},'apt-state-paths')
    check(hasattr(os,'pidfd_open') and hasattr(signal,'pidfd_send_signal'),'pidfd-unavailable')
    disallow_other_apt()
    for p in ('/usr/bin/gpgv','/usr/lib/apt/apt-helper','/usr/bin/sudo'):
        check(Path(p).is_file() and os.access(p,os.X_OK),'missing-stock-tool')
    sources,others=source_snapshot()
    return (conf,sources),others
def list_snapshot():
    out={}
    for p in sorted(LISTS.iterdir()):
        if p.name in ('lock','partial','auxfiles'):continue
        check(p.is_file() and not p.is_symlink(),'apt-list-type')
        a=fmeta(p);check(a[2]<=MAX_INDEX,'apt-list-size')
        d=sha(p);check(fmeta(p)==a,'apt-list-mutated')
        out[p.name]=(a,d)
    return out
def state_map(raw):
    out={}
    for r in deb822(raw):
        if r.get('Status','').split()[-1:]!=['installed']:continue
        n,a,v=r.get('Package'),r.get('Architecture'),r.get('Version')
        check(NAME.fullmatch(n or '') and a in ARCH and VERSION.fullmatch(v or ''),'dpkg-state-record')
        key=(n,a);check(key not in out,'dpkg-state-duplicate');out[key]=v
        check(r['Status'] in ('install ok installed','hold ok installed'),'dpkg-installed-state')
    return out
def before_log(p):
    if not p.exists():
        check(not p.is_symlink(),'log-symlink');return None
    x=fmeta(p);return (x[0],x[1],x[2])
def log_delta(p,pre):
    x=fmeta(p)
    if pre is not None:check((x[0],x[1])==pre[:2] and x[2]>=pre[2],'log-rotated')
    n=pre[2] if pre is not None else 0
    check(x[2]-n<=MAX_LOG,'log-delta-limit')
    with os.fdopen(os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK),'rb') as f:
        check((os.fstat(f.fileno()).st_dev,os.fstat(f.fileno()).st_ino)==x[:2],'log-race')
        f.seek(n);b=f.read(MAX_LOG+1)
    check(len(b)==x[2]-n and fmeta(p)==x,'log-delta-changed');return b
def cached_packages():
    cached=set()
    for p in ARCHIVES.glob('*.deb'):
        # Only exact checksum/size witnesses count; never seed or alter cache.
        a=fmeta(p);check(a[2]<=MAX_INDEX,'archive-size')
        cached.add((a[2],sha(p)));check(fmeta(p)==a,'archive-race')
    q=subprocess.run(['sudo','-n','find',str(ARCHIVES/'partial'),'-maxdepth','1','-type','f','-size','+0c','-printf','1','-quit'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=3)
    check(q.returncode==0 and q.stdout==b'','partial-archive-present')
    return cached

def parse_plan(raw):
    inst={};conf=set()
    for line in raw.decode('utf-8').splitlines():
        if line.startswith(('Remv ','Purg ')):raise ValueError('solver-removal')
        if not line.startswith(('Inst ','Conf ')):continue
        m=re.fullmatch(r'(Inst|Conf) ([a-z0-9][a-z0-9+.-]*)(?::(amd64|all))?(?: \[([^\]]+)\])? \((\S+) (.+) \[(amd64|all)\]\)(?: \[[^\]]*\])?',line)
        check(m is not None,'solver-record')
        kind,n,qual,old,ver,origin,arch=m.groups()
        check(NAME.fullmatch(n) and VERSION.fullmatch(ver) and (old is None or VERSION.fullmatch(old)) and qual in (None,arch,'amd64' if arch=='all' else arch),'solver-value')
        check(origin.startswith('Ubuntu:') and re.search(r'\bnoble(?:-updates|-security|-backports)?(?:[,/ ]|$)',origin),'solver-origin')
        k=(n,arch)
        if kind=='Conf':
            check(old is None and k not in conf,'solver-conf');conf.add(k)
        else:
            check(k not in inst and old!=ver,'solver-install');inst[k]=(old,ver)
    check(conf==set(inst),'solver-configure-set')
    return inst
def simulate(tmp,deadline):
    q=call(['sudo','-n','env','LC_ALL=C','apt-get','-s','-o','Dir::State::status='+str(tmp/'status'),'-o','Dir::State::extended_states='+str(tmp/'extended_states'),'-o','Dir::Cache::pkgcache=','-o','Dir::Cache::srcpkgcache=',*APT_ARGS[1:]],deadline,25)
    check(not q.stderr.strip(),'solver-stderr')
    return parse_plan(q.stdout)
def release_record(path,deadline):
    sig=call(['/usr/bin/gpgv','--keyring',str(KEYRING),'--status-fd','2','--output','-',str(path)],deadline,10,1048576)
    check(b'[GNUPG:] VALIDSIG ' in sig.stderr,'release-signature')
    return parse_release(sig.stdout,datetime.datetime.now(datetime.timezone.utc))
def parse_release(raw,now):
    v=deb822(raw);check(len(v)==1,'release-block')
    r=v[0]
    check(r.get('Origin')=='Ubuntu' and r.get('Codename')=='noble' and r.get('Suite') in SUITES,'release-suite')
    date=email.utils.parsedate_to_datetime(r['Date'])
    check(date.tzinfo and date<=now+datetime.timedelta(seconds=10),'release-date')
    if 'Valid-Until' in r:
        valid=email.utils.parsedate_to_datetime(r['Valid-Until']);check(valid.tzinfo and date<=valid and now<=valid,'release-expired')
    hashes={}
    for line in r.get('SHA256','').splitlines():
        if not line.strip():continue
        m=re.fullmatch(r'\s*([a-f0-9]{64})\s+([0-9]+)\s+(\S+)',line)
        check(m is not None,'release-checksum')
        sha256,n,key=m.groups();check(key not in hashes,'release-duplicate')
        hashes[key]=(sha256,int(n))
    return r['Suite'],hashes
def record_map(raw,plan,suite,component):
    out={};names={k[0] for k in plan}
    for block in raw.split(b'\n\n'):
        if not block:continue
        first=re.search(rb'(?:^|\n)Package: ([^\n]+)\n',block+b'\n')
        if first is None:continue
        name=first[1].decode('ascii')
        if name not in names:continue
        r=deb822(block);check(len(r)==1,'package-block')
        d=r[0];n=d.get('Package');arch=d.get('Architecture');ver=d.get('Version');key=(n,arch)
        if key not in plan or plan[key][1]!=ver:continue
        fn=d.get('Filename','');ss=d.get('SHA256','');size=d.get('Size','')
        check(re.fullmatch(r'pool/[A-Za-z0-9+./~_-]+\.deb',fn) and '..' not in fn.split('/') and SHA.fullmatch(ss) and re.fullmatch(r'[0-9]{1,12}',size) and 0<int(size)<=MAX_INDEX,'package-index-record')
        tup=(fn,int(size),ss)
        if key in out:check(out[key][0]==tup,'conflicting-package-hash')
        out.setdefault(key,(tup,set()))[1].add((suite,component))
    return out
def merge_record_maps(target,new):
    for k,(v,origins) in new.items():
        if k in target:check(target[k][0]==v,'conflicting-package-hash')
        target.setdefault(k,(v,set()))[1].update(origins)
def identity(plan,records):
    check(set(plan)==set(records),'package-record-coverage')
    return [[n,a,*plan[(n,a)],*records[(n,a)][0],sorted([list(o) for o in records[(n,a)][1]])] for n,a in sorted(plan)]
def ubuntu_targets(deadline):
    q=call(['sudo','-n','env','LC_ALL=C','apt-get','indextargets'],deadline,15)
    check(not q.stderr.strip(),'index-target-stderr')
    return [r for r in deb822(q.stdout) if r.get('Origin')=='Ubuntu' and r.get('Identifier')=='Packages' and re.fullmatch(r'(main|restricted|universe|multiverse)/binary-amd64/Packages',r.get('MetaKey',''))]
def checked_index(raw,expected_hash,size):
    check(len(raw)==size and h(raw)==expected_hash,'signed-index-bytes')
    return raw
def signed_records(plan,snapshot,deadline):
    targets=ubuntu_targets(deadline);release_cache={};out={};seen=set();coverage=set();index_evidence=[]
    selected=set(k[0] for k in plan)
    check(len(selected)<=1024,'plan-size')
    for r in targets:
        m=re.fullmatch(r'(main|restricted|universe|multiverse)/binary-amd64/Packages',r.get('MetaKey',''))
        if not m:continue
        p=Path(r.get('Filename',''))
        check(p.is_absolute() and p.parent==LISTS,'index-path')
        suffix=m[0].replace('/','_')
        name=p.name
        mm=re.fullmatch(r'(.+_dists_(noble(?:-updates|-security|-backports)?)_)'+re.escape(suffix)+r'(?:\.(?:lz4|gz|xz|zst))?',name)
        check(mm is not None,'index-name')
        # Derive InRelease sibling from the *actual* indextarget, never URL fetch.
        prefix,suite=mm.groups()
        rel=LISTS/(prefix+'InRelease')
        check(rel.name in snapshot and p.name not in seen and (suite,m[1]) not in coverage,'index-target-mapping')
        seen.add(p.name);coverage.add((suite,m[1]))
        if rel.name not in release_cache:release_cache[rel.name]=release_record(rel,deadline)
        pinned,hashes=release_cache[rel.name]
        check(pinned==suite and m[0] in hashes,'signed-index-key')
        expected_hash,size=hashes[m[0]]
        check(0<=size<=MAX_INDEX,'signed-index-size')
        index_evidence.append({'suite':suite,'component':m[1],'arch':'amd64','inrelease_sha256':snapshot[rel.name][1],'packages_sha256':expected_hash,'packages_bytes':size,'local_representation_sha256':snapshot[p.name][1] if p.name in snapshot else None})
        if p.name not in snapshot:
            check(size==0 and expected_hash==h(b''),'missing-signed-index')
            continue
        raw=stdout(['/usr/lib/apt/apt-helper','cat-file',str(p)],deadline,20,MAX_INDEX)
        checked_index(raw,expected_hash,size)
        merge_record_maps(out,record_map(raw,plan,suite,m[1]))
    check(coverage=={(s,c) for s in SUITES for c in COMPONENTS},'index-target-coverage')
    return identity(plan,out),out,sorted(index_evidence,key=lambda r:(r['suite'],r['component']))
def parse_history(raw):
    rows=deb822(raw)
    check(len(rows)==1,'apt-history-count');r=rows[0]
    cmd=shlex.split(r.get('Commandline',''))
    if cmd and cmd[0]=='/usr/bin/apt-get':cmd[0]='apt-get'
    check(cmd==APT_ARGS and 'Start-Date' in r and 'End-Date' in r,'apt-history-argv')
    check(not any(k in r for k in ('Remove','Purge','Downgrade','Reinstall','Error')),'apt-history-other')
    entries={}
    for field in ('Install','Upgrade'):
        raw=r.get(field,'').strip()
        if not raw:continue
        for row in re.split(r'\),\s*',raw[:-1]):
            m=re.fullmatch(r'([a-z0-9][a-z0-9+.-]*):(amd64|all) \(([^()]+)',row)
            check(m is not None,'apt-history-entry')
            n,a,values=m.groups();v=values.split(', ')
            check((field=='Install' and len(v) in (1,2) and (len(v)==1 or v[1]=='automatic')) or (field=='Upgrade' and len(v)==2),'apt-history-version')
            old,new=(None,v[0]) if field=='Install' else tuple(v)
            check(VERSION.fullmatch(new) and (old is None or VERSION.fullmatch(old)),'apt-history-value')
            check((n,a) not in entries,'apt-history-duplicate');entries[(n,a)]=(old,new)
    return entries
def parse_dpkg(raw):
    entries={}
    for line in raw.decode('utf-8').splitlines():
        parts=line.split()
        check(len(parts)>=3 and re.fullmatch(r'\d{4}-\d{2}-\d{2}',parts[0]) and re.fullmatch(r'\d{2}:\d{2}:\d{2}',parts[1]),'dpkg-log-date')
        action=parts[2]
        if action in ('remove','purge','disappear'):raise ValueError('dpkg-removal')
        if action in ('startup','status','trigproc'):continue
        if action=='configure':
            check(len(parts)==6 and parts[3].rpartition(':')[2] in ARCH and VERSION.fullmatch(parts[4]) is not None,'dpkg-configure-record')
            continue
        check(action in ('install','upgrade') and len(parts)==6,'dpkg-log-action')
        n,sep,a=parts[3].rpartition(':');old,new=parts[4:]
        check(sep and NAME.fullmatch(n) and a in ARCH and VERSION.fullmatch(new),'dpkg-log-record')
        old=None if old=='<none>' else old
        check(old is None or VERSION.fullmatch(old),'dpkg-log-old')
        check((n,a) not in entries,'dpkg-log-duplicate');entries[(n,a)]=(old,new)
    return entries
def normalize(entries,plan):
    out={}
    for (n,a),v in entries.items():
        key=(n,a)
        # APT can use native-arch qualifier for an Architecture: all package,
        # but only the unique exact signed/solver 'all' record can authorize it.
        if key not in plan and a=='amd64' and (n,'all') in plan and (n,'amd64') not in plan:key=(n,'all')
        check(key in plan and key not in out,'transaction-architecture')
        out[key]=v
    return out
def verify_delta(plan,history,dpkg,before,after):
    check(normalize(history,plan)==plan and normalize(dpkg,plan)==plan,'actual-transaction-plan')
    expected=dict(before)
    for key,(old,new) in plan.items():
        check(expected.get(key)==old,'preinstall-version')
        expected[key]=new
    check(expected==after,'installed-state-delta')

class Trace:
    def __init__(self,others):
        self.others=others;self.index_hosts=[];self.index_pockets={};self.index_get_count=0;self.index_start=None;self.index_end=None;self.packages=[];self.index_fetch=None;self.archive_fetch=None
        self.archive_start=None;self.archive_end=None;self.snapshot=None;self.archive_cache=None;self.update_reads=0
    def accept(self,line,t,capture_snapshot,capture_archives):
        # Never echo raw CLI output. The original locale is made deterministic
        # by LC_ALL=C for parsing; no apt policy option or actual argv changes.
        if re.search(r'(?i)(^W:|^E:|^Err:|failed to fetch|some index files failed|unauthenticated|signature verification failed|hash sum mismatch|BEWARE: your OS)',line):
            raise ValueError('apt-cli-warning')
        if line.startswith('Reading package lists'):self.update_reads+=1
        if re.match(r'^Need to get ',line):
            check(self.archive_start is None and self.update_reads>=2,'archive-phase')
            check_index_route(self)
            self.archive_start=t;self.snapshot=capture_snapshot();return
        fetched=re.fullmatch(r'Fetched ([0-9.]+) (B|kB|MB|GB) in (.+) \(([0-9.]+) (B|kB|MB|GB)/s\)',line)
        if fetched:
            q,u,d,rate,ru=fetched.groups()
            secs=duration(d);n=quantity(q,u);r=quantity(rate,ru)
            check(secs>=0 and n>0 and r>0,'fetch-metric')
            info={'seconds':secs,'reported_bytes':n,'reported_rate_Bps':r}
            if self.archive_start is None:
                check(self.index_fetch is None,'index-fetch-duplicate');self.index_fetch=info;self.index_end=t
            else:
                check(self.archive_fetch is None,'archive-fetch-duplicate')
                self.archive_fetch=info;self.archive_end=t;self.archive_cache=capture_archives()
            return
        m=re.fullmatch(r'(Get|Hit|Ign):[0-9]+\s+(\S+)\s+(.+)',line)
        if not m:return
        kind,uri,rest=m.groups()
        if uri in ('file:/etc/apt/apt-mirrors.txt','mirror+file:/etc/apt/apt-mirrors.txt') and rest.startswith('Mirrorlist'):
            check(self.archive_end is None,'mirrorlist-phase');return
        host=canonical_uri(uri)
        if self.archive_start is None:
            check(host in STOCK_INDEX or host in self.others,'unexpected-index-route')
            if host in STOCK_INDEX:
                self.index_hosts.append(host)
                if host=='http://azure.archive.ubuntu.com/ubuntu':
                    if kind=='Get':
                        self.index_get_count+=1
                        if self.index_start is None:self.index_start=t
                    match=re.fullmatch(r'(noble(?:-updates|-security|-backports)?) InRelease(?: \[[0-9.]+ (?:B|kB|MB|GB)\])?',rest)
                    if match and kind in ('Get','Hit'):
                        pocket=match[1]
                        check(pocket not in self.index_pockets,'index-pocket-duplicate')
                        self.index_pockets[pocket]=kind
            return
        check(self.archive_end is None and kind=='Get' and host in STOCK_INDEX|{NEW_DEB},'unexpected-archive-route')
        q=re.fullmatch(r'(noble(?:-updates|-security|-backports)?)/(main|restricted|universe|multiverse) (amd64|all) ([a-z0-9][a-z0-9+.-]*) (amd64|all) (\S+) \[[0-9.]+ (?:B|kB|MB|GB)\]',rest)
        check(q is not None,'archive-get-record')
        suite,component,indexarch,n,a,v=q.groups()
        check(VERSION.fullmatch(v),'archive-get-version')
        self.packages.append((n,a,v,suite,component,host))
def quantity(q,u):
    check(re.fullmatch(r'[0-9]+(?:\.[0-9]+)?',q) is not None,'fetch-number')
    v=float(q)*{'B':1,'kB':1000,'MB':1000000,'GB':1000000000}[u]
    check(math.isfinite(v) and 0<=v<=10**10,'fetch-bytes');return round(v)
def duration(s):
    m=re.fullmatch(r'(?:(\d+)h\s+)?(?:(\d+)min\s+)?(\d+)s',s)
    check(m is not None,'fetch-duration')
    a,b,c=(int(x or 0) for x in m.groups())
    x=a*3600+b*60+c;check(0<=x<=900,'fetch-duration-range');return x
def check_index_route(trace):
    check(set(trace.index_hosts)=={'http://azure.archive.ubuntu.com/ubuntu'} and set(trace.index_pockets)==SUITES and all(v in ('Get','Hit') for v in trace.index_pockets.values()),'index-pocket-route')
    if trace.index_get_count==0:raise ValueError('index-hit-only-inconclusive')
    check(trace.index_fetch is not None and trace.index_start is not None and trace.index_end is not None,'index-fetch-missing')
    elapsed=trace.index_end-trace.index_start
    check(elapsed>=0 and elapsed+15>=trace.index_fetch['seconds'],'index-time-accounting')
    return {'pockets':dict(sorted(trace.index_pockets.items())),'azure_get_rows':trace.index_get_count,'observed_s':round(elapsed,3),'fetch':trace.index_fetch}
def route_proof(trace,plan,records,cache):
    index=check_index_route(trace)
    check(trace.snapshot is not None and trace.archive_fetch and trace.archive_cache is not None and trace.archive_start is not None and trace.archive_end is not None,'missing-route-timing')
    seen={};canonical=0;other=0
    for n,a,v,suite,component,host in trace.packages:
        key=(n,a)
        if key not in plan and a=='amd64' and (n,'all') in plan and (n,'amd64') not in plan:key=(n,'all')
        check(key in plan and key not in seen and plan[key][1]==v,'archive-plan-match')
        rec,origins=records[key];check((suite,component) in origins,'archive-pocket-match')
        check((rec[1],rec[2]) in trace.archive_cache,'actual-deb-hash-missing')
        seen[key]=host
        if host==NEW_DEB:canonical+=rec[1]
        else:check(host in STOCK_INDEX,'archive-host');other+=rec[1]
    for key in set(plan)-set(seen):
        rec,_=records[key];check((rec[1],rec[2]) in cache and (rec[1],rec[2]) in trace.archive_cache,'unwitnessed-archive')
    check(trace.archive_cache-cache<={(v[0][1],v[0][2]) for v in records.values()},'unexpected-cached-deb')
    total=canonical+other;reported=trace.archive_fetch['reported_bytes']
    check(abs(total-reported)<=max(1000000,total*.02),'archive-byte-accounting')
    elapsed=trace.archive_end-trace.archive_start
    check(elapsed>=0 and elapsed+15>=trace.archive_fetch['seconds'],'archive-time-accounting')
    check(other==0 and canonical>=180000000,'insufficient-canonical-payload')
    check(trace.archive_fetch['seconds']<240 and elapsed<240,'archive-slow')
    return {'package_count':len(plan),'transferred_count':len(seen),'cached_count':len(plan)-len(seen),'canonical_bytes':canonical,'stock_fallback_bytes':other,'index_hosts':sorted(set(trace.index_hosts)),'index_proof':index,'archive_fetch':trace.archive_fetch,'archive_observed_s':round(elapsed,3)}
def stop_owned(p,owned):
    # Never kill an unrelated numeric PGID. Reparented/escaped descendants
    # previously retained are still owned; newly ambiguous ones are not.
    good=True
    try:
        for sig in ('TERM','KILL'):
            if owned.clean():break
            good=signal_owned(owned,sig) and good
            end=time.monotonic()+2
            while time.monotonic()<end:
                if owned.clean():break
                time.sleep(.05)
        try:p.wait(timeout=1)
        except subprocess.TimeoutExpired:good=False
        good=owned.clean() and cross.group_quiet(p.pid,.5) and good
        try:disallow_other_apt()
        except ValueError:good=False
        return good
    finally:owned.close()
def observe_cli(module,trace,deadline):
    env=os.environ.copy();env['LC_ALL']='C'
    p=subprocess.Popen(['node',str(module/'cli.js'),'install','--with-deps','webkit'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,start_new_session=True)
    try:owned=OwnedTree(p.pid)
    except Exception:
        # Without a retained exact pidfd identity, do not signal by number.
        # The owned mirror restoration still runs; unresolved cleanup is HOLD.
        p.stdout.close();raise
    total=0;buf=b'';digest_log=hashlib.sha256();last_poll=0;complete=False
    try:
        with selectors.DefaultSelector() as sel:
            sel.register(p.stdout,selectors.EVENT_READ)
            while sel.get_map():
                left(deadline,1)
                now=time.monotonic()
                if now-last_poll>=1:
                    disallow_other_apt(owned);last_poll=now
                for key,_ in sel.select(min(.2,left(deadline,1))):
                    chunk=os.read(key.fileobj.fileno(),65536)
                    if not chunk:sel.unregister(key.fileobj);continue
                    total+=len(chunk);check(total<=MAX_LOG,'cli-output-limit');digest_log.update(chunk)
                    buf+=chunk
                    while b'\n' in buf:
                        line,buf=buf.split(b'\n',1)
                        line=line.decode('utf-8','replace').strip('\r')
                        trace.accept(line,time.monotonic(),list_snapshot,cached_packages)
                    check(len(buf)<=65536,'cli-line-limit')
            if buf:trace.accept(buf.decode('utf-8','replace').strip('\r'),time.monotonic(),list_snapshot,cached_packages)
        check(p.wait(timeout=left(deadline,5))==0,'playwright-cli-failed')
        check(owned.clean() and cross.group_quiet(p.pid,1),'cli-surviving-process')
        disallow_other_apt()
        complete=True
        return {'raw_sha256':digest_log.hexdigest(),'raw_bytes':total}
    finally:
        clean=stop_owned(p,owned)
        p.stdout.close()
        if not complete:emit('NOBLE_TRANSPORT_PARTIAL',{'raw_sha256':digest_log.hexdigest(),'raw_bytes':total,'index_hosts':sorted(set(trace.index_hosts)),'index_positive_pockets':dict(sorted(trace.index_pockets.items())),'archive_started':trace.archive_start is not None,'archive_get_rows':len(trace.packages),'archive_fetch':trace.archive_fetch,'index_fetch':trace.index_fetch,'process_cleanup':clean,'release_credit':False})
        check(clean,'cli-cleanup')
def marker_path():
    run=os.environ.get('GITHUB_RUN_ID','')
    check(re.fullmatch(r'[0-9]{1,24}',run) is not None,'run-id')
    return Path(os.environ['RUNNER_TEMP'])/('koc-deb-transport-'+run+'.armed')
def marker_bytes():return (PARENT+'\n'+STOCK_SHA+'\n'+CANDIDATE_SHA+'\n').encode('ascii')
def arm():
    p=marker_path();f=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    with os.fdopen(f,'wb') as stream:stream.write(marker_bytes());stream.flush();os.fsync(stream.fileno())
def restore():
    p=marker_path()
    if not p.exists():
        check(not p.is_symlink(),'marker-symlink')
        # No ownership means never change the mirror. An initial guard mismatch
        # is a red NOT_RUN, not authorization to restore somebody else's change.
        return 'NOT_ARMED'
    s=p.lstat();check(stat.S_ISREG(s.st_mode) and s.st_uid==os.getuid() and stat.S_IMODE(s.st_mode)==0o600 and p.read_bytes()==marker_bytes(),'marker-ownership')
    return restore_ordered(lambda:swap('restore'),p.unlink,disallow_other_apt)
def restore_ordered(restore_bytes,disarm,check_processes):
    # Ownership and exact armed bytes are checked above and by the root swap.
    # Restore even if a previously unseen package process survives; never kill
    # that process. Residual package activity makes the experiment red.
    restore_bytes();disarm()
    try:check_processes()
    except (ValueError,OSError,subprocess.SubprocessError):return 'RESTORED_PROCESS_REMAINS'
    return 'RESTORED'
def toolchain(module):
    check((cross.package_tree_sha(module),cross.package_tree_sha(module.parent/'playwright-core'))==TREE_PINS,'package-tree')
    check(cross.executable_path(module,'webkit')==EXE,'webkit-exe')
    pins=cross.toolchain_proof(module,'webkit',EXE)
    check(pins['executable_sha256']==EXE_SHA and pins['bundle_sha256']==WK_BUNDLE and pins['libsoup_version']=='3.6.6' and pins['libsoup']=='minibrowser-wpe/sys/lib/libsoup-3.0.so.0.7.4','webkit-bundle')
    return pins
def check_initial(initial,rows):
    check(initial is None or initial==rows,'initial-plan-changed')
def initial_plan(tmp,deadline):
    snap=list_snapshot()
    targets=ubuntu_targets(deadline)
    any_ubuntu=any(Path(r.get('Filename','')).name in snap for r in targets)
    if not any_ubuntu:return None
    plan=simulate(tmp,deadline);value,_,_=signed_records(plan,snap,deadline)
    check(list_snapshot()==snap,'initial-index-change')
    return value
def setup(src):
    start=time.monotonic();deadline=start+880.0
    proof=guard(src,os.environ)
    armed=False;restored=False;raw_receipt=None
    def interrupted(signum,frame):raise ValueError('setup-interrupted')
    previous={sig:signal.signal(sig,interrupted) for sig in (signal.SIGINT,signal.SIGTERM)}
    try:
        (cfg,sources),others=stock(deadline)
        # Root stock guard passes before npm, no network if stock drifted.
        emit('NOBLE_TRANSPORT_START',{**proof,'stock_bytes':144,'mirror_sha256':STOCK_SHA,'candidate_sha256':CANDIDATE_SHA,'setup_budget_s':900,'release_credit':False})
        td=Path(tempfile.mkdtemp(prefix='noble-pw-',dir=os.environ['RUNNER_TEMP']))
        module=td/'node_modules/playwright'
        npm=call(['npm','install','--prefix',str(td),'--no-save','--package-lock=false','--no-audit','--no-fund','--ignore-scripts','playwright@1.64.1'],deadline,90)
        check((cross.package_tree_sha(module),cross.package_tree_sha(module.parent/'playwright-core'))==TREE_PINS,'package-tree-before')
        disallow_other_apt()
        with tempfile.TemporaryDirectory(prefix='noble-proof-',dir=os.environ['RUNNER_TEMP']) as d:
            tmp=Path(d);before_raw=safe_read(STATUS,64*1024*1024);(tmp/'status').write_bytes(before_raw);before=state_map(before_raw)
            check(not EXT.is_symlink(),'extended-state-symlink')
            ext=safe_read(EXT) if EXT.exists() else None
            if ext is not None:(tmp/'extended_states').write_bytes(ext)
            logpre=before_log(HISTORY);dpkgpre=before_log(DPKG_LOG)
            cache=cached_packages();initial=initial_plan(tmp,deadline)
            check(safe_read(STATUS,64*1024*1024)==before_raw and (safe_read(EXT) if EXT.exists() else None)==ext,'prestate-changed')
            check((source_snapshot()[0],stdout(['sudo','-n','env','LC_ALL=C','apt-config','dump'],deadline))==(sources,cfg),'stock-changed-before')
            arm();armed=True
            try:
                swap('enable')
                trace=Trace(others)
                raw_receipt=observe_cli(module,trace,deadline)
            finally:
                # Immediately restore original bytes before any stock replay.
                restore_outcome=restore()
                restored=restore_outcome in ('RESTORED','RESTORED_PROCESS_REMAINS')
                emit('NOBLE_TRANSPORT_RESTORE',{'restored':restored,'process_clean':restore_outcome=='RESTORED','mirror_sha256':STOCK_SHA if restored else None})
            check(restored and restore_outcome=='RESTORED','mirror-or-process-cleanup')
            check((source_snapshot()[0],stdout(['sudo','-n','env','LC_ALL=C','apt-config','dump'],deadline))==(sources,cfg),'apt-policy-changed')
            disallow_other_apt()
            snap=list_snapshot()
            check(trace.snapshot is not None and trace.snapshot==snap,'refreshed-index-changed')
            plan=simulate(tmp,deadline);rows,records,index_evidence=signed_records(plan,snap,deadline)
            check(list_snapshot()==snap,'replay-index-changed')
            check_initial(initial,rows)
            after=state_map(safe_read(STATUS,64*1024*1024));history=parse_history(log_delta(HISTORY,logpre));dpkg=parse_dpkg(log_delta(DPKG_LOG,dpkgpre))
            verify_delta(plan,history,dpkg,before,after)
            check(stdout(['dpkg','--audit'],deadline).strip()==b'' and stdout(['dpkg','--print-architecture'],deadline).strip()==b'amd64' and stdout(['dpkg','--print-foreign-architectures'],deadline).strip()==b'','postinstall-state')
            emit('NOBLE_TRANSPORT_MEASUREMENT',{'actual_install_plan_matches':True,'signed_refreshed_index':True,'initial_baseline':'absent' if initial is None else 'same-plan','index_hosts':sorted(set(trace.index_hosts)),'index_positive_pockets':dict(sorted(trace.index_pockets.items())),'archive_get_rows':len(trace.packages),'archive_fetch':trace.archive_fetch,'index_fetch':trace.index_fetch,'setup_so_far_s':round(time.monotonic()-start,3),'release_credit':False})
            route=route_proof(trace,plan,records,cache)
            pins=toolchain(module)
            elapsed=time.monotonic()-start
            check(elapsed<480,'setup-slow')
            emit('NOBLE_TRANSPORT_PARITY',{**proof,'initial_baseline':'absent' if initial is None else 'same-plan','same_refreshed_index':True,'authenticated_indexes':index_evidence,'index_digest':h(json.dumps(snap,sort_keys=True,separators=(',',':')).encode()),'plan_digest':h(json.dumps(rows,separators=(',',':')).encode()),'plan':rows,'route':route,'cli':raw_receipt,'setup_elapsed_s':round(elapsed,3),'toolchain':pins,'status':'PASS','release_credit':False})
            # Only a genuine parity+speed+restore pass exposes module to native.
            with open(os.environ['GITHUB_ENV'],'a',encoding='utf-8') as f:f.write('PLAYWRIGHT_MODULE='+str(module)+'\nNOBLE_TRANSPORT_PARITY=1\n')
    finally:
        try:
            if armed and not restored:restore()
        finally:
            for sig,handler in previous.items():signal.signal(sig,handler)

def native(src,preview,module):
    proof=guard(src,os.environ);check(os.environ.get('NOBLE_TRANSPORT_PARITY')=='1','parity-fence')
    mirror_mode(False);rows=extract(src/'tools/guide_cross_browser_commands.json');check_product(digest(rows),artifact(preview));pins=toolchain(module)
    env={k:os.environ[k] for k in ('PATH','HOME','LANG','LC_ALL','TZ','TMPDIR','RUNNER_TEMP','XDG_RUNTIME_DIR') if k in os.environ}
    env.update(GUIDE_BROWSER='webkit',PLAYWRIGHT_MODULE=str(module),DEBUG='pw:browser',DEBUG_COLORS='0')
    with tempfile.TemporaryDirectory(prefix='noble-native-',dir=os.environ['RUNNER_TEMP']) as d:
        tmp=Path(d)
        server=subprocess.Popen([sys.executable,'-m','http.server','--bind','127.0.0.1','--directory',str(preview),'8765'],cwd=src,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
        results=[];server_clean=False
        try:
            for _ in range(50):
                check(server.poll() is None,'preview-server-exit')
                try:
                    with urllib.request.urlopen(BASE,timeout=1) as response:
                        if response.status==200:break
                except OSError:time.sleep(.2)
            else:raise ValueError('preview-unavailable')
            for n in (190,408):
                found=[r for r in rows if r[0]==n]
                check(found==[[n,'both','node '+FIXTURES[n]+' "$base_url"']],'native-command')
                argv,overrides=cross.parse_command(found[0][2]);check(not overrides,'native-override')
                output=tmp/(str(n)+'.log');start=time.monotonic()
                with output.open('wb',buffering=0) as stream:rc,timed,clean,reason=cross.run_bounded(argv,src,env,stream,cross.COMMAND_TIMEOUT_S)
                info={'id':n,'fixture_sha256':FIXTURE_PINS[n],'rc':rc,'timeout':timed,'cleanup':clean,'elapsed_s':round(time.monotonic()-start,3),'budget_s':cross.COMMAND_TIMEOUT_S,'raw_sha256':sha(output),'raw_bytes':output.stat().st_size}
                try:
                    check(info['raw_bytes']<=8*1024*1024,'native-log-limit')
                    text=output.read_text(errors='replace')
                    info['launch_count']=len(cross.launches(text,pins['executable']))
                    check(info['launch_count']==(2 if n==408 else 1),'native-launch-count')
                    if n==190:
                        check(sum(line.startswith('PASS webkit 320 200% CSS text initial, unlisted, reset, Bow and skill') for line in text.splitlines())==1 and sum(line.startswith('PASS webkit 1920 default text initial, unlisted, reset, Bow and skill') for line in text.splitlines())==1,'native-picker-widths')
                    else:
                        check([x for x in text.splitlines() if x.startswith('Planner version ')]==['Planner version 1.0 archive','Planner version 1.0.1 current'],'native-planner-generations')
                    info['witness_ok']=True
                except (ValueError,AssertionError):info['witness_ok']=False
                emit('NOBLE_TRANSPORT_NATIVE_COMMAND',info);results.append(info)
                if not clean:break
        finally:
            server_clean=cross.stop_group(server,5.0)
            good=server_clean and artifact(preview)==PRODUCT and not git(src,'status','--porcelain','--untracked-files=all') and [r['id'] for r in results]==[190,408] and all(r['rc']==0 and not r['timeout'] and r['cleanup'] and r.get('witness_ok') for r in results)
            emit('NOBLE_TRANSPORT_NATIVE_END',{**proof,'product':PRODUCT,'commands':[r['id'] for r in results],'server_clean':server_clean,'status':'PASS' if good else 'HOLD','release_credit':False})
        check(good,'native-diagnostic-red')
def model():
    import copy
    count=0
    def reject(fn):
        nonlocal count
        try:fn()
        except (ValueError,AssertionError):count+=1
        else:raise AssertionError('model accepted bad input')
    check(len(LIBS)==61 and len(set(LIBS))==61 and h(json.dumps(LIBS,separators=(',',':')).encode())==LIBS_HASH,'libs-model')
    check_mirror(STOCK);check_mirror(CANDIDATE,True)
    for bad in (STOCK+b'\n',STOCK[:-1],CANDIDATE,STOCK.replace(b'priority:1',b'priority:0')):
        reject(lambda b=bad:check_mirror(b))
    for bad in (CANDIDATE+ADDED,CANDIDATE.replace(b'type:deb',b'type:index'),CANDIDATE[:-1],STOCK):
        reject(lambda b=bad:check_mirror(b,True))
    import ast
    tree=ast.parse(SWAP_SOURCE);transition=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='transition');scope={'verify':lambda b:check(b,'swap-model')};exec(compile(ast.Module(body=[transition],type_ignores=[]),'swap-model','exec'),scope);trans=scope['transition']
    check(trans('enable',STOCK,STOCK,CANDIDATE)==CANDIDATE and trans('restore',CANDIDATE,STOCK,CANDIDATE)==STOCK and trans('restore',STOCK,STOCK,CANDIDATE) is None,'swap-model')
    reject(lambda:trans('restore',b'foreign',STOCK,CANDIDATE));reject(lambda:trans('enable',CANDIDATE,STOCK,CANDIDATE));reject(lambda:trans('unknown',STOCK,STOCK,CANDIDATE))
    cfg='\n'.join(k+' "'+v+'";' for k,v in EXPECTED_CONFIG.items()).encode()
    parse_config(cfg)
    for bad in (cfg.replace(b'Retries "1"',b'Retries "2"'),cfg+b'\nAPT::Get::AllowUnauthenticated "true";',cfg+b'\nAcquire::Check-Date "false";',cfg+b'\nAcquire::https::Verify-Peer "false";'):
        reject(lambda x=bad:parse_config(x))
    env=dict(GITHUB_EVENT_NAME='push',GITHUB_REF=BRANCH,GITHUB_REPOSITORY=REPO,GITHUB_RUN_ATTEMPT='1',GITHUB_ACTOR=ACTOR,GITHUB_ACTOR_ID=ACTOR_ID,GITHUB_TRIGGERING_ACTOR=ACTOR,GITHUB_SHA='1'*40,GITHUB_RUN_ID='1')
    event=dict(before=PARENT,after=env['GITHUB_SHA'],ref=BRANCH,created=False,deleted=False,forced=False,sender={'id':int(ACTOR_ID),'type':'User'},repository={'full_name':REPO,'private':False})
    event_check(event,env)
    for k,v in [('before','0'*40),('forced',True),('created',True),('deleted',True),('sender',{'id':1,'type':'User'}),('repository',{'full_name':REPO,'private':True})]:
        e=copy.deepcopy(event);e[k]=v;reject(lambda e=e:event_check(e,env))
    for k,v in [('GITHUB_REF','refs/heads/main'),('GITHUB_RUN_ATTEMPT','2'),('GITHUB_ACTOR','other'),('GITHUB_ACTOR_ID','2'),('GITHUB_EVENT_NAME','pull_request')]:
        e=dict(env);e[k]=v;reject(lambda e=e:event_check(event,e))
    check_product(MANIFEST,PRODUCT);reject(lambda:check_product(MANIFEST,'0'*64))
    planraw=b'Inst libfoo (1.2 Ubuntu:24.04/noble [amd64])\nInst fonts-test [1.0] (2.0 Ubuntu:24.04/noble-updates [all])\nConf libfoo (1.2 Ubuntu:24.04/noble [amd64])\nConf fonts-test (2.0 Ubuntu:24.04/noble-updates [all])\n'
    plan=parse_plan(planraw);check(plan=={('libfoo','amd64'):(None,'1.2'),('fonts-test','all'):('1.0','2.0')},'model-plan')
    for bad in (planraw+b'Remv blah\n',planraw.replace(b'[amd64]',b'[arm64]'),planraw.replace(b'Ubuntu:',b'Debian:'),planraw+b'Conf libfoo (1.2 Ubuntu:24.04/noble [amd64])\n'):
        reject(lambda x=bad:parse_plan(x))
    date=datetime.datetime(2027,1,1,tzinfo=datetime.timezone.utc)
    release=b'Origin: Ubuntu\nSuite: noble\nCodename: noble\nDate: Thu, 31 Dec 2026 23:59:00 +0000\nValid-Until: Fri, 01 Jan 2027 12:00:00 +0000\nSHA256:\n '+b'a'*64+b' 18 main/binary-amd64/Packages\n'
    suite,hs=parse_release(release,date);check(suite=='noble' and hs=={'main/binary-amd64/Packages':('a'*64,18)},'release-model')
    for bad in (release.replace(b'Suite: noble',b'Suite: jammy'),release.replace(b'12:00:00',b'00:00:00').replace(b'01 Jan 2027 00:00:00',b'31 Dec 2026 00:00:00'),release.replace(b'Origin: Ubuntu',b'Origin: Debian'),release.replace(b'a'*64,b'a'*63)):
        reject(lambda x=bad:parse_release(x,date))
    rec1=b'Package: libfoo\nArchitecture: amd64\nVersion: 1.2\nFilename: pool/main/libfoo_1.2_amd64.deb\nSize: 180000000\nSHA256: '+b'b'*64+b'\n'
    rec2=b'Package: fonts-test\nArchitecture: all\nVersion: 2.0\nFilename: pool/main/font_2.0_all.deb\nSize: 1000000\nSHA256: '+b'c'*64+b'\n'
    records=record_map(rec1,plan,'noble','main')
    merge_record_maps(records,record_map(rec2,plan,'noble-updates','main'))
    expected=identity(plan,records);check(len(expected)==2,'record-model')
    checked_index(rec1,h(rec1),len(rec1));reject(lambda:checked_index(rec1+b'x',h(rec1),len(rec1)));reject(lambda:checked_index(rec1,'a'*64,len(rec1)))
    check_initial(None,expected);check_initial(expected,expected);reject(lambda:check_initial(expected,expected[:-1]))
    reject(lambda:identity(plan,record_map(rec1,plan,'noble','main')))
    reject(lambda:merge_record_maps(copy.deepcopy(records),record_map(rec1.replace(b'b'*64,b'd'*64),plan,'noble','main')))
    reject(lambda:record_map(rec1.replace(b'pool/main/',b'pool/../'),plan,'noble','main'))
    hist=b'Start-Date: 2026-12-31  23:59:00\nCommandline: '+(' '.join(APT_ARGS)).encode()+b'\nInstall: libfoo:amd64 (1.2, automatic)\nUpgrade: fonts-test:all (1.0, 2.0)\nEnd-Date: 2027-01-01  00:01:00\n'
    dpkg=b'2027-01-01 00:00:00 install libfoo:amd64 <none> 1.2\n2027-01-01 00:00:00 upgrade fonts-test:all 1.0 2.0\n'
    before={('fonts-test','all'):'1.0'};after={('fonts-test','all'):'2.0',('libfoo','amd64'):'1.2'}
    verify_delta(plan,parse_history(hist),parse_dpkg(dpkg),before,after)
    for bad in (hist.replace(b'--no-install-recommends',b'--install-recommends'),hist.replace(b'1.0, 2.0',b'1.0, 2.1'),hist+hist,hist.replace(b'Upgrade:',b'Remove:')):
        reject(lambda x=bad:verify_delta(plan,parse_history(x),parse_dpkg(dpkg),before,after))
    reject(lambda:verify_delta(plan,parse_history(hist),parse_dpkg(dpkg.replace(b'libfoo:amd64',b'libfoo:all')),before,after))
    reject(lambda:verify_delta(plan,parse_history(hist),parse_dpkg(dpkg),before,{**after,('extra','amd64'):'1'}))
    def trace():
        t=Trace(set());cache={(180000000,'b'*64),(1000000,'c'*64)}
        for line,when in [('Get:1 http://azure.archive.ubuntu.com/ubuntu noble InRelease [100 kB]',1),('Hit:2 http://azure.archive.ubuntu.com/ubuntu noble-updates InRelease',2),('Get:3 http://azure.archive.ubuntu.com/ubuntu noble-security InRelease [100 kB]',3),('Hit:4 http://azure.archive.ubuntu.com/ubuntu noble-backports InRelease',4),('Fetched 200 kB in 4s (50 kB/s)',5),('Reading package lists...',6),('Reading package lists...',7),('Need to get 181 MB of archives.',8),('Get:1 http://archive.ubuntu.com/ubuntu noble/main amd64 libfoo amd64 1.2 [180 MB]',9),('Get:2 http://archive.ubuntu.com/ubuntu noble-updates/main amd64 fonts-test all 2.0 [1000 kB]',10),('Fetched 181 MB in 10s (18.1 MB/s)',18)]:
            t.accept(line,when,lambda:{'signed':True},lambda:cache)
        return t
    t=trace();check(route_proof(t,plan,records,set())['canonical_bytes']==181000000,'route-model')
    for field,value in [('index_hosts',[NEW_DEB]),('snapshot',None),('archive_cache',{(180000000,'b'*64)}),('archive_fetch',None),('packages',t.packages[:-1]),('packages',[(n,a,v,s,c,'http://azure.archive.ubuntu.com/ubuntu') for n,a,v,s,c,_ in t.packages]),('archive_end',250)]:
        tt=trace();setattr(tt,field,value);reject(lambda tt=tt:route_proof(tt,plan,records,set()))
    # Actual new positive/negative index observer predicates. Ign is attempt
    # evidence only; four distinct positive pockets and a measured transfer.
    index=check_index_route(trace())
    check(index['pockets']=={'noble':'Get','noble-updates':'Hit','noble-security':'Get','noble-backports':'Hit'} and index['fetch']['seconds']==4,'index-positive-model')
    for mutate in (lambda t:t.index_pockets.pop('noble-backports'),lambda t:t.index_hosts.append('https://archive.ubuntu.com/ubuntu'),lambda t:setattr(t,'index_fetch',None),lambda t:setattr(t,'index_end',-1),lambda t:setattr(t,'index_get_count',0),lambda t:t.index_pockets.update({'noble-backports':'Ign'})):
        tt=trace();mutate(tt);reject(lambda tt=tt:check_index_route(tt))
    tt=Trace(set())
    for n,suite in enumerate(sorted(SUITES),1):
        tt.accept('Hit:'+str(n)+' http://azure.archive.ubuntu.com/ubuntu '+suite+' InRelease',n,lambda:{},lambda:set())
    check(set(tt.index_pockets)==SUITES and tt.index_get_count==0,'all-hit-model')
    reject(lambda:check_index_route(tt))
    tt=Trace(set())
    for n,suite in enumerate(sorted(SUITES),1):
        tt.accept('Ign:'+str(n)+' http://azure.archive.ubuntu.com/ubuntu '+suite+' InRelease',n,lambda:{},lambda:set())
    check(not tt.index_pockets and tt.index_get_count==0,'ign-not-positive')
    reject(lambda:check_index_route(tt))
    tt=trace();reject(lambda:tt.accept('Hit:5 http://azure.archive.ubuntu.com/ubuntu noble InRelease',.5,lambda:{},lambda:set()))
    # Exact owner identity model with sudo-created group/session, subsequent
    # reparent and new descendants. Reused PID and newer impossible parent
    # do not confer ownership. No OS signals in this offline model.
    root=(201,111,1,201,201,'node','S')
    sudo=(202,112,201,201,201,'sudo','S')
    escaped=(203,113,202,203,203,'apt-get','S')
    child=(204,114,203,203,203,'http','S')
    unrelated=(999,115,1,999,999,'apt-get','S')
    table={r[0]:r for r in (root,sudo,escaped,child,unrelated)}
    check(owned_keys(table,{proc_key(root)})=={proc_key(x) for x in (root,sudo,escaped,child)},'owned-descendants-model')
    orphan=(203,113,1,203,203,'apt-get','S');newchild=(205,116,203,205,205,'dpkg','S')
    table={r[0]:r for r in (orphan,newchild,unrelated)}
    check(owned_keys(table,{proc_key(escaped)})=={proc_key(orphan),proc_key(newchild)},'owned-reparent-model')
    recycled=(203,900,1,203,203,'apt-get','S')
    check(not owned_keys({203:recycled,205:newchild,999:unrelated},{proc_key(escaped)}),'owned-pid-reuse-model')
    impossible=(204,100,201,201,201,'apt-get','S')
    check(owned_keys({201:root,204:impossible},{proc_key(root)})=={proc_key(root)},'owned-parent-start-model')
    sig_ast=ast.parse(SIGNAL_SOURCE);same=next(n for n in sig_ast.body if isinstance(n,ast.FunctionDef) and n.name=='same')
    space={};exec(compile(ast.Module(body=[same],type_ignores=[]),'signal-model','exec'),space);exact=space['same']
    check(exact([203,113,203,203],[203,113,203,203]) and not exact([203,900,203,203],[203,113,203,203]) and not exact([203,113,207,207],[203,113,203,203]) and not exact(None,[203,113,203,203]),'pidfd-signal-identity-model')
    check(hasattr(os,'pidfd_open') and hasattr(signal,'pidfd_send_signal'),'pidfd-model-api')
    owner=OwnedTree(os.getpid())
    try:check(owner.owns(proc_record(os.getpid())) and not owner.clean(),'pidfd-self-observed')
    finally:owner.close()
    order=[]
    check(restore_ordered(lambda:order.append('restore'),lambda:order.append('disarm'),lambda:order.append('check'))=='RESTORED' and order==['restore','disarm','check'],'restore-clean-model')
    def residual():order.append('check');raise ValueError('remaining-process')
    order=[]
    check(restore_ordered(lambda:order.append('restore'),lambda:order.append('disarm'),residual)=='RESTORED_PROCESS_REMAINS' and order==['restore','disarm','check'],'restore-residual-model')
    order=[]
    def foreign():order.append('restore');raise ValueError('foreign-mirror')
    reject(lambda:restore_ordered(foreign,lambda:order.append('disarm'),lambda:order.append('check')))
    check(order==['restore'],'foreign-not-overwritten-model')
    reject(lambda:Trace(set()).accept('Get:1 http://archive.ubuntu.com/ubuntu noble InRelease [1 kB]',1,lambda:{},lambda:set()))
    reject(lambda:Trace(set()).accept('W: Some index files failed to download',1,lambda:{},lambda:set()))
    reject(lambda:cross.launches('pw:browser <launching> /wrong/engine --headless',EXE))
    check(len(cross.launches('pw:browser <launching> '+EXE+' --headless',EXE))==1,'launch-model')
    emit('NOBLE_TRANSPORT_MODEL',{'status':'PASS','negatives':count,'actual_network':False,'actual_native':False})
if __name__=='__main__':
    try:
        cmd=sys.argv[1];check(cmd in ('guard','model','setup','cleanup','native'),'command')
        if cmd=='model':model()
        elif cmd=='guard':guard(Path(sys.argv[2]).resolve(),os.environ);emit('NOBLE_TRANSPORT_GUARD',{'status':'PASS','release_credit':False})
        elif cmd=='setup':setup(Path(sys.argv[2]).resolve())
        elif cmd=='cleanup':
            src=Path(sys.argv[2]).resolve()
            event_check(json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text()),os.environ)
            check(git(src,'rev-parse','HEAD')==os.environ['GITHUB_SHA'] and git(src,'rev-list','--parents','-n1','HEAD')==os.environ['GITHUB_SHA']+' '+PARENT and sha(src/HELPER)==os.environ.get('HARNESS_SHA'),'cleanup-owner')
            outcome=restore()
            verified=False
            try:mirror_mode(False);verified=True
            except (ValueError,OSError):pass
            clean=True
            try:disallow_other_apt()
            except ValueError:clean=False
            check(os.environ.get('NOBLE_TRANSPORT_PARITY')!='1' or (verified and clean),'final-stock-restore')
            emit('NOBLE_TRANSPORT_FINAL_CLEANUP',{'status':outcome,'stock_verified':verified,'process_clean':clean,'mirror_sha256':STOCK_SHA if verified else None,'release_credit':False})
        else:native(Path(sys.argv[2]).resolve(),Path(sys.argv[3]).resolve(),Path(sys.argv[4]).resolve())
    except (Exception,KeyboardInterrupt) as ex:
        reason=str(ex) if type(ex) is ValueError and re.fullmatch(r'[a-z0-9-]{1,80}',str(ex)) else type(ex).__name__
        emit('NOBLE_TRANSPORT_HOLD',{'reason':reason,'status':'HOLD_OR_INCONCLUSIVE','release_credit':False})
        sys.exit(1)
