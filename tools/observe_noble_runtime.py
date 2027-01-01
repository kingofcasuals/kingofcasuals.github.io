"""Optional stock WK3 package baseline, not runtime/system equivalence.

No network, privilege elevation, package installation, browser launch, or gate
decision. Only private temporary snapshots and bounded safe job-log markers.
The unchanged qualification already witnesses one mapped libsoup; no additional
browser sampling. All phases are explicitly non-qualifying diagnostics.
"""
from __future__ import annotations
import hashlib,json,os,re,shlex,stat,subprocess,sys,time
from pathlib import Path
from types import SimpleNamespace

NAMES=["gstreamer1.0-libav","gstreamer1.0-plugins-bad","gstreamer1.0-plugins-base","gstreamer1.0-plugins-good","libicu74","libatomic1","libatk-bridge2.0-0t64","libatk1.0-0t64","libcairo-gobject2","libcairo2","libdbus-1-3","libdrm2","libenchant-2-2","libepoxy0","libevent-2.1-7t64","libflite1","libfontconfig1","libfreetype6","libgbm1","libgdk-pixbuf-2.0-0","libgles2","libglib2.0-0t64","libgstreamer-gl1.0-0","libgstreamer-plugins-bad1.0-0","libgstreamer-plugins-base1.0-0","libgstreamer1.0-0","libgtk-4-1","libharfbuzz-icu0","libharfbuzz0b","libhyphen0","libjpeg-turbo8","liblcms2-2","libmanette-0.2-0","libopus0","libpango-1.0-0","libpangocairo-1.0-0","libpng16-16t64","libsecret-1-0","libvpx9","libwayland-client0","libwayland-egl1","libwayland-server0","libwebp7","libwebpdemux2","libwoff1","libx11-6","libxkbcommon0","libxml2","libxslt1.1","libx264-164","libavif16","xvfb","fonts-noto-color-emoji","fonts-unifont","xfonts-cyrillic","xfonts-scalable","fonts-liberation","fonts-ipafont-gothic","fonts-wqy-zenhei","fonts-tlwg-loma-otf","fonts-freefont-ttf"]
APT=['apt-get','install','-y','--no-install-recommends',*NAMES]
NAMES_SHA='597af9f43055cc2ebc7502a7260e9afbb3d6f3cbfe12df07a2ae609af30dafad'
PREFIX='NOBLE_RUNTIME_BASELINE_V1 '
SCOPE='package-transaction-existing-libsoup-only'
MAX_STATE=16*1024*1024
MAX_QUERY=512*1024
MAX_APT_DELTA=256*1024
MAX_PROBE=1024*1024
MAX_TEMP=512*1024
MAX_EMIT=24000
MAX_ROWS=4096
MAX_DELTA=256
NAME=re.compile(r'[a-z0-9][a-z0-9+.-]{0,159}\Z')
VERSION=re.compile(r'[A-Za-z0-9][A-Za-z0-9.+:~_-]{0,159}\Z')
SHA=re.compile(r'[a-f0-9]{64}\Z')
GIT=re.compile(r'[a-f0-9]{40}\Z')
ARCH={'amd64','all'}
CONTROL_NAMES=['apt','dpkg','libc6','libstdc++6','ubuntu-keyring']
S=Path('/var/lib/dpkg/status')
H=Path('/var/log/apt/history.log')
EXACT_SO='minibrowser-wpe/sys/lib/libsoup-3.0.so.0.7.4'
EXACT_SO_HASH='47ac78474975d417b377a68cbbea58794a90c533f8ec93f6d2c6d96312956bd7'
EXACT_SO_PATH='/home/runner/.cache/ms-playwright/webkit-2370/'+EXACT_SO
class Refused(Exception):pass
def need(cond,code):
    if not cond:raise Refused(code)
def enc(obj):return json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode()
def digest(obj):return hashlib.sha256(enc(obj)).hexdigest()
def strict_json(raw):
    def pairs(items):
        d={}
        for k,v in items:
            need(k not in d,'duplicate-json-key')
            d[k]=v
        return d
    return json.loads(raw,object_pairs_hook=pairs)
def metadata(s,uid,limit,private=False):
    need(stat.S_ISREG(s.st_mode) and s.st_uid==uid and s.st_nlink==1
         and not(s.st_mode&0o022) and 0<=s.st_size<=limit,'unsafe-file')
    if private:need(stat.S_IMODE(s.st_mode)==0o600,'unsafe-private-mode')
    return [s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns]
def meta(p,uid,limit,private=False):
    return metadata(p.lstat(),uid,limit,private)
def safe_dir(p,uid,private=False):
    s=p.lstat()
    need(stat.S_ISDIR(s.st_mode) and s.st_uid==uid
         and not(s.st_mode&0o022) and p.resolve(strict=True)==p,'unsafe-directory')
    if private:need(stat.S_IMODE(s.st_mode)==0o700,'unsafe-private-directory')
def read_safe(p,uid,limit,private=False,offset=0,expected=None):
    with os.fdopen(os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_CLOEXEC|os.O_NONBLOCK),'rb') as f:
        before=metadata(os.fstat(f.fileno()),uid,limit,private)
        need(expected is None or before==expected,'file-changed-before-read')
        need(type(offset) is int and 0<=offset<=before[2],'invalid-offset')
        f.seek(offset)
        raw=f.read(before[2]-offset+1)
        need(len(raw)==before[2]-offset and metadata(os.fstat(f.fileno()),uid,limit,private)==before
             and meta(p,uid,limit,private)==before,'file-race')
        return raw
def save_new(root,name,obj):
    need(name in {'pre.json','post.json'},'wrong-state-name')
    safe_dir(root,os.getuid(),True)
    b=enc(obj)
    need(len(b)<=MAX_TEMP,'state-cap')
    p=root/name
    with os.fdopen(os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o600),'wb') as f:f.write(b)
    need(meta(p,os.getuid(),MAX_TEMP,True)[2]==len(b),'state-size')
def load_state(root,name,context):
    need(name in {'pre.json','post.json'},'wrong-state-name')
    safe_dir(root,os.getuid(),True)
    o=strict_json(read_safe(root/name,os.getuid(),MAX_TEMP,True))
    need(type(o) is dict and o.get('context')==context,'state-context')
    return o
def run_read(argv):
    p=subprocess.run(argv,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=False,timeout=3)
    need(p.returncode==0 and not p.stderr and len(p.stdout)<=MAX_QUERY,'read-only-command')
    return p.stdout
def parse_inventory(raw):
    need(len(raw)<=MAX_QUERY,'inventory-cap')
    rows={}
    lines=raw.decode('utf-8').splitlines()
    need(0<len(lines)<=MAX_ROWS,'inventory-count')
    for line in lines:
        cols=line.split('\t')
        need(len(cols)==4,'inventory-format')
        p,a,v,s=cols
        if s in {'not-installed','config-files'}:continue
        need(s=='installed' and a in ARCH and VERSION.fullmatch(v),'inventory-state')
        n,sep,q=p.partition(':')
        need(NAME.fullmatch(n) and (not sep or q==a),'inventory-name')
        k=(n,a)
        need(k not in rows,'inventory-duplicate')
        rows[k]=v
    need(rows,'empty-inventory')
    return [[n,a,v] for (n,a),v in sorted(rows.items())]
def indexed(rows):
    need(type(rows) is list and 0<len(rows)<=MAX_ROWS,'invalid-inventory')
    d={}
    for row in rows:
        need(type(row) is list and len(row)==3 and all(type(x) is str for x in row),'invalid-inventory-row')
        n,a,v=row
        need(NAME.fullmatch(n) and a in ARCH and VERSION.fullmatch(v) and (n,a) not in d,'invalid-inventory-row')
        d[n,a]=v
    need(rows==[[n,a,v] for (n,a),v in sorted(d.items())],'inventory-order')
    return d
def inventory():
    before=meta(S,0,MAX_STATE)
    need(run_read(['/usr/bin/dpkg','--print-architecture']).strip()==b'amd64','wrong-architecture')
    need(not run_read(['/usr/bin/dpkg','--print-foreign-architectures']).strip(),'foreign-architecture')
    rows=parse_inventory(run_read(['/usr/bin/dpkg-query','-W','-f=${binary:Package}\t${Architecture}\t${Version}\t${db:Status-Status}\n']))
    need(meta(S,0,MAX_STATE)==before,'dpkg-state-race')
    return rows
def delta(before,after):
    a=indexed(before);b=indexed(after)
    need(set(a)<=set(b),'package-removal')
    d={k:(a.get(k),v) for k,v in b.items() if a.get(k)!=v}
    need(len(d)<=MAX_DELTA,'delta-cap')
    return d
def control_rows(before,after):
    a=indexed(before);b=indexed(after);out=[]
    for n in CONTROL_NAMES:
        ks=[k for k in b if k[0]==n]
        need(len(ks)==1 and ks[0] in a,'control-package-missing-or-ambiguous')
        k=ks[0];out.append([n,k[1],a[k],b[k]])
    return out
def package_rows(before,after):
    need(len(NAMES)==61 and len(set(NAMES))==61 and digest(NAMES)==NAMES_SHA,'required-name-pin')
    a=indexed(before);b=indexed(after)
    out=[]
    for n in sorted(NAMES):
        ks=[k for k in b if k[0]==n]
        need(len(ks)==1,'required-package-missing-or-ambiguous')
        k=ks[0]
        need(not any(x[0]==n and x!=k for x in a),'required-architecture-changed')
        out.append([n,k[1],a.get(k),b[k]])
    return out
def pre_history():
    try:return meta(H,0,MAX_STATE)
    except FileNotFoundError:return None
def checked_history_offset(before,after):
    need(type(after) is list and len(after)==5,'history-metadata')
    if before is None:offset=0
    else:
        need(type(before) is list and len(before)==5 and before[:2]==after[:2]
             and before[2]<=after[2],'history-rotated-or-shrunk')
        offset=before[2]
    need(0<after[2]-offset<=MAX_APT_DELTA,'history-delta-cap-or-empty')
    return offset
def parse_delta_log(raw):
    need(0<len(raw)<=MAX_APT_DELTA,'history-delta-cap')
    text=raw.decode('utf-8').strip()
    blocks=re.split(r'\n[ \t]*\n',text)
    need(len(blocks)==1,'history-stanza-count')
    fields={}
    for line in blocks[0].splitlines():
        m=re.fullmatch(r'([A-Za-z-]+):[ \t]*(.*)',line)
        need(m is not None and m[1] not in fields,'history-format')
        fields[m[1]]=m[2]
    need(set(fields)<={'Start-Date','End-Date','Commandline','Requested-By','Install','Upgrade'}
         and {'Start-Date','End-Date','Commandline'}<=set(fields),'history-fields')
    for k in ('Start-Date','End-Date'):
        need(re.fullmatch(r'\d{4}-\d{2}-\d{2} +\d{2}:\d{2}:\d{2}',fields[k]),'history-date')
    cmd=shlex.split(fields['Commandline'])
    if cmd and cmd[0]=='/usr/bin/apt-get':cmd[0]='apt-get'
    need(cmd==APT,'unexpected-apt-argv')
    actual={}
    for field in ('Install','Upgrade'):
        raw=fields.get(field,'')
        if not raw:continue
        need(raw.endswith(')'),'history-package-format')
        for item in re.split(r'\),\s*',raw[:-1]):
            m=re.fullmatch(r'([a-z0-9][a-z0-9+.-]*):(amd64|all) \(([^()]+)',item)
            need(m is not None,'history-package-format')
            n,a,values=m.groups();v=values.split(', ')
            need((field=='Install' and (len(v)==1 or len(v)==2 and v[1]=='automatic'))
                 or (field=='Upgrade' and len(v)==2),'history-package-version')
            old,new=(None,v[0]) if field=='Install' else tuple(v)
            need(NAME.fullmatch(n) and VERSION.fullmatch(new) and (old is None or VERSION.fullmatch(old))
                 and (n,a) not in actual and new!=old,'history-package-record')
            actual[n,a]=(old,new)
    need(0<len(actual)<=MAX_DELTA,'history-delta-count')
    return actual

# A mismatched transaction stays partial. Only bounded derived metadata and
# explicitly known dependency/control tuples may leave the private observer.
MAX_MISMATCH_SAMPLE=8
class DeltaMismatch(Refused):
    def __init__(self,witness=None):
        super().__init__('apt-dpkg-delta-disagrees')
        self.witness=witness
def delta_rows(d):
    return [[n,a,old,new] for (n,a),(old,new) in sorted(d.items())]
def mismatch_summary(before,after,expected,actual):
    dpkg_only=set(expected)-set(actual)
    apt_only=set(actual)-set(expected)
    different={k for k in set(expected)&set(actual) if expected[k]!=actual[k]}
    drows=delta_rows(expected);arows=delta_rows(actual)
    # Unknown dependency names remain represented only by counts/digests.
    # Sample only the exact already-approved dependency and control names.
    safe_names=set(NAMES)|set(CONTROL_NAMES)
    def category(rows):
        known=[r for r in rows if r[0] in safe_names
            and r[1] in ARCH and all(v is None or (VERSION.fullmatch(v) and v[0].isdigit()) for v in r[2:])]
        return {'count':len(rows),'sha256':digest(rows),
                'known_tuple_count':len(known),'sample':known[:MAX_MISMATCH_SAMPLE]}
    only_dpkg=delta_rows({k:expected[k] for k in dpkg_only})
    only_apt=delta_rows({k:actual[k] for k in apt_only})
    conflicts=[[n,a,*expected[n,a],*actual[n,a]] for n,a in sorted(different)]
    # This is only a shape observation, never a normalization or an
    # explanation for the observed mismatch.
    paired_arch_shape=sum((n,'all' if a=='amd64' else 'amd64') in apt_only
        and expected[n,a]==actual[n,'all' if a=='amd64' else 'amd64'] for n,a in dpkg_only)
    return {'before_count':len(before),'before_sha256':digest(before),
            'after_count':len(after),'after_sha256':digest(after),
            'dpkg_delta_count':len(drows),'dpkg_delta_sha256':digest(drows),
            'apt_delta_count':len(arows),'apt_delta_sha256':digest(arows),
            'only_dpkg':category(only_dpkg),'only_apt':category(only_apt),
            'same_key_different_versions':category(conflicts),
            'cross_arch_same_name_versions_shape_count':paired_arch_shape,
            'reconciled':False}

def reconcile(before,after,raw):
    expected=delta(before,after)
    actual=parse_delta_log(raw)
    if expected!=actual:
        try:witness=mismatch_summary(before,after,expected,actual)
        except Exception:witness=None
        raise DeltaMismatch(witness)
    return [[n,a,old,new] for (n,a),(old,new) in sorted(expected.items())]
def witness_probe(raw):
    need(len(raw)<=MAX_PROBE,'probe-cap')
    hits=[line[len(b'WEBKIT_LOADED_LIBRARY '):] for line in raw.splitlines()
          if line.startswith(b'WEBKIT_LOADED_LIBRARY ')]
    need(len(hits)==1,'probe-witness-count')
    o=strict_json(hits[0])
    need(o=={'path':EXACT_SO_PATH,'sha256':EXACT_SO_HASH},'probe-witness-pins')
    return {'bundle_relative_path':EXACT_SO,'sha256':EXACT_SO_HASH,
            'scope':'existing-qualified-probe-only'}
def noble_release(raw):
    out={}
    for line in raw.decode('utf-8').splitlines():
        k,sep,v=line.partition('=')
        if k in {'ID','VERSION_ID','VERSION_CODENAME'}:
            need(sep=='=' and k not in out,'os-release-format')
            if len(v)>=2 and v[0]==v[-1]=='"':v=v[1:-1]
            out[k]=v
    need(out=={'ID':'ubuntu','VERSION_ID':'24.04','VERSION_CODENAME':'noble'},'not-stock-noble')
    return {'id':'ubuntu','version':'24.04','codename':'noble'}
def shell_context(product):
    e=os.environ
    c={'run':e.get('GITHUB_RUN_ID',''),'attempt':e.get('GITHUB_RUN_ATTEMPT',''),
       'head':e.get('GITHUB_SHA',''),'product':product,'engine':e.get('GUIDE_BROWSER',''),
       'shard':e.get('GUIDE_CROSS_SHARD',''),'pin':e.get('PLAYWRIGHT_VERSION',''),
       'image':e.get('ImageVersion','')}
    need(re.fullmatch(r'[1-9][0-9]{0,19}',c['run']) and re.fullmatch(r'[1-9][0-9]{0,3}',c['attempt'])
         and GIT.fullmatch(c['head']) and SHA.fullmatch(product)
         and c['engine']=='webkit' and c['shard']=='3' and c['pin']=='1.64.1'
         and re.fullmatch(r'[0-9.]{1,32}',c['image']),'wrong-observer-scope')
    need(e.get('RUNNER_OS')=='Linux' and e.get('RUNNER_ARCH')=='X64' and os.getuid()!=0,'wrong-runner')
    c['uid']=os.getuid()
    c['os']=noble_release(read_safe(Path('/usr/lib/os-release'),0,65536))
    temp=Path(e['RUNNER_TEMP'])
    need(temp.is_absolute() and temp.resolve(strict=True)==temp,'wrong-temp-path')
    # RUNNER_TEMP is a stock provided parent; the child must be privately owned.
    s=temp.lstat()
    need(stat.S_ISDIR(s.st_mode) and s.st_uid==os.getuid() and not(s.st_mode&0o022),'unsafe-temp-parent')
    return c,temp
def envelope(c,phase,status,**fields):
    return {'context':c,'phase':phase,'status':status,'scope':SCOPE,
            'elf_closure_complete':False,'equivalence':False,'release_credit':False,**fields}
def emit(c,phase,status,**fields):
    b=enc(envelope(c,phase,status,**fields))
    if len(b)>MAX_EMIT:b=enc(envelope(c,phase,'partial',reason='output-cap'))
    print(PREFIX+b.decode('ascii'),flush=True)

# Independent optional local dpkg transaction witness. This is NOT an APT
# architecture normalization, signed index proof or a replacement acceptance.
DPKG_LOG=Path('/var/log/dpkg.log')
MAX_DPKG_LOG=16*1024*1024
MAX_DPKG_LOG_DELTA=512*1024
MAX_DPKG_LOG_ROWS=12000
DPKG_OPTIONAL_START_LIMIT=4.0 # reserve the existing 8s shell bound
DPKG_STATES={'not-installed','config-files','half-installed','unpacked',
             'half-configured','triggers-awaited','triggers-pending','installed'}
def optional_dpkg_status_anchor():
    try:return meta(S,0,MAX_STATE)
    except Exception:return None
def dpkg_budget(start):
    need(time.monotonic()-start<DPKG_OPTIONAL_START_LIMIT,'dpkg-log-budget')
def dpkg_chunk_sha(raw):
    return hashlib.sha256(raw).hexdigest()
def dpkg_log_seed(anchor,start):
    try:
        dpkg_budget(start)
        need(anchor is not None,'dpkg-log-status-anchor')
        m=meta(DPKG_LOG,0,MAX_DPKG_LOG)
        raw=read_safe(DPKG_LOG,0,MAX_DPKG_LOG,expected=m)
        need(not raw or raw.endswith(b'\n'),'dpkg-log-incomplete-prefix')
        need(meta(S,0,MAX_STATE)==anchor,'dpkg-log-inventory-race')
        dpkg_budget(start)
        return {'status':'observed','metadata':m,'prefix_sha256':dpkg_chunk_sha(raw)}
    except Refused as e:return {'status':'partial','reason':e.args[0]}
    except Exception:return {'status':'partial','reason':'dpkg-log-unavailable'}
def dpkg_seed_report(seed):
    if seed['status']=='observed':
        return {'status':'observed','prefix_bytes':seed['metadata'][2],'prefix_sha256':seed['prefix_sha256']}
    return {'status':'partial','reason':seed['reason']}
def dpkg_log_suffix(seed,postmeta,raw):
    need(type(seed) is dict and seed.get('status')=='observed','dpkg-log-seed-unavailable')
    pre=seed.get('metadata')
    need(type(pre) is list and type(postmeta) is list and len(pre)==len(postmeta)==5
         and all(type(v) is int for v in pre+postmeta)
         and pre[:2]==postmeta[:2] and 0<=pre[2]<postmeta[2]<=MAX_DPKG_LOG,
         'dpkg-log-rotated-shrunk-or-empty')
    need(type(seed.get('prefix_sha256')) is str and SHA.fullmatch(seed['prefix_sha256'])
         and postmeta[2]==len(raw) and (pre[2]==0 or raw[pre[2]-1:pre[2]]==b'\n')
         and dpkg_chunk_sha(raw[:pre[2]])==seed['prefix_sha256'],'dpkg-log-prefix-changed')
    suffix=raw[pre[2]:]
    need(0<len(suffix)<=MAX_DPKG_LOG_DELTA and suffix.endswith(b'\n')
         and b'\r' not in suffix and suffix.count(b'\n')<=MAX_DPKG_LOG_ROWS,
         'dpkg-log-delta-cap-or-incomplete')
    return suffix
def dpkg_history_window(history):
    from datetime import datetime
    text=history.decode('utf-8')
    values=[]
    for key in ('Start-Date','End-Date'):
        hits=re.findall(r'^'+key+r':[ \t]*(\d{4}-\d{2}-\d{2}) +(\d{2}:\d{2}:\d{2})$',text,re.M)
        need(len(hits)==1,'dpkg-log-apt-window')
        try:values.append(datetime.fromisoformat('T'.join(hits[0])))
        except ValueError:raise Refused('dpkg-log-apt-window') from None
    need(values[0]<=values[1],'dpkg-log-apt-window')
    return values
def parse_dpkg_transitions(raw,before,after,history):
    from datetime import datetime
    need(0<len(raw)<=MAX_DPKG_LOG_DELTA and raw.endswith(b'\n')
         and b'\r' not in raw and raw.count(b'\n')<=MAX_DPKG_LOG_ROWS,'dpkg-log-delta-cap-or-incomplete')
    prior=indexed(before);current=indexed(after)
    lo,hi=dpkg_history_window(history);last=lo
    actual={};housekeeping=0
    def key_for(token):
        n,sep,a=token.rpartition(':')
        need(sep and NAME.fullmatch(n) and a in ARCH,'dpkg-log-package')
        return n,a
    def version(v):
        need(v=='<none>' or VERSION.fullmatch(v),'dpkg-log-version')
        return None if v=='<none>' else v
    def known(k,v):
        # Status/configure/trigger records may concern unchanged packages or
        # either side of an observed upgrade, but not an unrelated version.
        need(k in prior or k in current,'dpkg-log-unrelated-housekeeping')
        need(v==prior.get(k) or v==current.get(k),'dpkg-log-housekeeping-version')
    for line in raw[:-1].decode('ascii').split('\n'):
        parts=line.split(' ')
        need(len(parts)>=5 and all(parts) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',parts[0])
             and re.fullmatch(r'\d{2}:\d{2}:\d{2}',parts[1]),'dpkg-log-record')
        try:t=datetime.fromisoformat(parts[0]+'T'+parts[1])
        except ValueError:raise Refused('dpkg-log-time') from None
        need(last<=t<=hi,'dpkg-log-outside-or-reordered')
        last=t
        action=parts[2]
        if action in {'remove','purge','disappear'}:raise Refused('dpkg-log-removal')
        if action=='startup':
            need(len(parts)==5 and parts[3] in {'archives','packages'}
                 and parts[4] in {'unpack','install','configure','triggers-only'},'dpkg-log-startup')
            housekeeping+=1;continue
        need(len(parts)==6,'dpkg-log-record')
        if action=='status':
            state,k,v=parts[3],key_for(parts[4]),version(parts[5])
            need(state in DPKG_STATES and not(state=='not-installed' and k in prior),'dpkg-log-state')
            known(k,v);housekeeping+=1;continue
        k=key_for(parts[3]);old,new=version(parts[4]),version(parts[5])
        if action in {'configure','trigproc'}:
            need(old is not None and new is None,'dpkg-log-housekeeping')
            known(k,old);housekeeping+=1;continue
        need(action in {'install','upgrade'} and new is not None and old!=new
             and (action=='install')==(old is None) and k not in actual,'dpkg-log-transition')
        actual[k]=(old,new)
        need(len(actual)<=MAX_DELTA,'dpkg-log-transition-cap')
    need(actual,'dpkg-log-no-transitions')
    return actual,housekeeping
def shaped_dpkg_mismatch(w):
    # Only spend the optional read when all unmatched entries have the exact
    # cross-architecture shape. The shape itself never supplies acceptance.
    if w is None:return False
    n=w['cross_arch_same_name_versions_shape_count']
    return n>0 and n==w['only_dpkg']['count']==w['only_apt']['count'] and w['same_key_different_versions']['count']==0
def dpkg_transaction_witness(seed,anchor,before,after,history,start):
    try:
        dpkg_budget(start)
        need(type(seed) is dict and seed.get('status')=='observed','dpkg-log-seed-unavailable')
        need(anchor is not None,'dpkg-log-status-anchor')
        m=meta(DPKG_LOG,0,MAX_DPKG_LOG)
        raw=read_safe(DPKG_LOG,0,MAX_DPKG_LOG,expected=m)
        suffix=dpkg_log_suffix(seed,m,raw)
        actual,other=parse_dpkg_transitions(suffix,before,after,history)
        expected=delta(before,after)
        need(meta(S,0,MAX_STATE)==anchor and meta(DPKG_LOG,0,MAX_DPKG_LOG)==m,'dpkg-log-inventory-race')
        dpkg_budget(start)
        same=(actual==expected)
        rows=delta_rows(actual)
        known=[r for r in rows if r[0] in set(NAMES)|set(CONTROL_NAMES)
               and all(v is None or (VERSION.fullmatch(v) and v[0].isdigit()) for v in r[2:])]
        result={'status':'observed' if same else 'partial','exact_inventory_transitions':same,
                'prefix_sha256':seed['prefix_sha256'],'delta_sha256':dpkg_chunk_sha(suffix),'delta_bytes':len(suffix),
                'record_count':suffix.count(b'\n'),'housekeeping_count':other,
                'transition_count':len(actual),'transition_sha256':digest(rows),
                'inventory_delta_count':len(expected),'inventory_delta_sha256':digest(delta_rows(expected)),
                'known_tuple_count':len(known),'sample':known[:MAX_MISMATCH_SAMPLE]}
        if not same:result['reason']='dpkg-log-inventory-delta-disagrees'
        return result
    except Refused as e:return {'status':'partial','reason':e.args[0],'exact_inventory_transitions':False}
    except Exception:return {'status':'partial','reason':'dpkg-log-unavailable','exact_inventory_transitions':False}

def operate(phase,product):
    c,temp=shell_context(product)
    root=temp/('koc-noble-baseline-v1-'+c['run']+'-'+c['attempt'])
    start=time.monotonic()
    if phase=='pre':
        os.mkdir(root,0o700)
        safe_dir(root,os.getuid(),True)
        anchor=optional_dpkg_status_anchor()
        rows=inventory();h=pre_history()
        controls=control_rows(rows,rows)
        prestate={'context':c,'rows':rows,'inventory_sha256':digest(rows),'history':h}
        seed=dpkg_log_seed(anchor,start)
        if seed['status']=='observed':
            expanded={**prestate,'dpkg_log_seed':seed}
            if len(enc(expanded))<=MAX_TEMP:prestate=expanded
            else:seed={'status':'partial','reason':'dpkg-log-state-cap'}
        save_new(root,'pre.json',prestate)
        emit(c,phase,'observed',count=len(rows),inventory_sha256=digest(rows),
             history_present=h is not None,stock_control_packages=controls,dpkg_log_seed=dpkg_seed_report(seed),
             elapsed_ms=round((time.monotonic()-start)*1000))
    elif phase=='post':
        pre=load_state(root,'pre.json',c)
        before=pre['rows'];indexed(before)
        need(pre['inventory_sha256']==digest(before),'pre-inventory-digest')
        seed=pre.get('dpkg_log_seed')
        anchor=optional_dpkg_status_anchor() if seed is not None else None
        after=inventory()
        h=meta(H,0,MAX_STATE);offset=checked_history_offset(pre['history'],h)
        raw=read_safe(H,0,MAX_STATE,offset=offset,expected=h)
        packages=package_rows(before,after)
        try:changed=reconcile(before,after,raw)
        except DeltaMismatch as exc:
            try:
                if shaped_dpkg_mismatch(exc.witness):
                    exc.transaction=dpkg_transaction_witness(seed,anchor,before,after,raw,start)
            except Exception:
                exc.transaction={'status':'partial','reason':'dpkg-log-unavailable','exact_inventory_transitions':False}
            raise
        payload={'before_sha256':digest(before),'after_sha256':digest(after),
                 'before_count':len(before),'after_count':len(after),'package_rows':packages,
                 'changed_rows':changed,'stock_control_packages':control_rows(before,after),'apt_argv_sha256':digest(APT)}
        need(len(enc(payload))<MAX_EMIT-2000,'output-cap')
        save_new(root,'post.json',{'context':c,**payload})
        emit(c,phase,'observed',**payload,elapsed_ms=round((time.monotonic()-start)*1000))
    else:
        need(phase=='final','wrong-phase')
        safe_dir(root,os.getuid(),True)
        try:post=load_state(root,'post.json',c)
        except FileNotFoundError:raise Refused('post-baseline-not-observed') from None
        need(type(post.get('after_sha256')) is str and SHA.fullmatch(post['after_sha256']),'post-inventory-digest')
        now=inventory()
        need(digest(now)==post['after_sha256'] and len(now)==post['after_count'],'later-dpkg-change')
        qdir=temp/'webkit-qualification'
        safe_dir(qdir,os.getuid())
        mapped=witness_probe(read_safe(qdir/'probe.log',os.getuid(),MAX_PROBE))
        emit(c,phase,'observed',post_sha256=digest(post),after_sha256=digest(now),
             after_count=len(now),mapped_libsoup=mapped,
             elapsed_ms=round((time.monotonic()-start)*1000))
def models():
    rejected=0
    def reject(fn):
        nonlocal rejected
        try:fn()
        except (Refused,ValueError,UnicodeError):rejected+=1;return
        raise AssertionError('unsafe fixture passed')
    before=[[n,'amd64','1'] for n in sorted(NAMES)]
    after=[list(x) for x in before]
    after[0][2]='2'
    after.append(['zz-added','all','4']);after.sort()
    base=enc({'test':True})
    assert strict_json(base)=={'test':True}
    reject(lambda:strict_json(b'{"x":1,"x":2}'))
    valid=b'example:amd64\tamd64\t1:2.3-1\tinstalled\nother\tall\t2\tinstalled\n'
    assert parse_inventory(valid)==[['example','amd64','1:2.3-1'],['other','all','2']]
    for bad in (valid+valid,valid.replace(b'example:amd64',b'example:arm64'),
                valid.replace(b'installed',b'half-configured'),valid.replace(b'amd64\t1:',b'arm64\t1:'),
                valid.replace(b'1:2.3-1',b'../evil'),b'x'*(MAX_QUERY+1),b'bad\n'):
        reject(lambda:parse_inventory(bad))
    def log(cmd=APT,old='1',new='2',added='4',extra=''):
        return ('Start-Date: 2027-01-01  01:00:00\nCommandline: '+shlex.join(cmd)+
                '\nRequested-By: synthetic (1001)\nUpgrade: '+before[0][0]+
                ':amd64 ('+old+', '+new+')\nInstall: zz-added:all ('+added+', automatic)\n'+
                extra+'End-Date: 2027-01-01  01:00:01\n').encode()
    good=log()
    assert reconcile(before,after,good)==[[before[0][0],'amd64','1','2'],['zz-added','all',None,'4']]
    assert len(package_rows(before,after))==61
    for raw in (log(cmd=APT[:-1]),log(old='0'),log(new='3'),log(added='5'),good+good,
                log(extra='Remove: x:amd64 (1)\n'),good.replace(b'zz-added:all',b'zz-added:arm64'),
                good.replace(b'zz-added:all (4, automatic)',b'zz-added:all (4, automatic), zz-added:all (4)')):
        reject(lambda:reconcile(before,after,raw))
    reject(lambda:delta(before,after[1:]))
    reject(lambda:package_rows(before,after[1:]))
    reject(lambda:indexed(list(reversed(before))))
    m=SimpleNamespace(st_mode=stat.S_IFREG|0o600,st_uid=1001,st_nlink=1,st_dev=5,st_ino=7,
                      st_size=10,st_mtime_ns=2,st_ctime_ns=2)
    assert metadata(m,1001,10,True)==[5,7,10,2,2]
    for k,v in [('st_mode',stat.S_IFLNK|0o600),('st_mode',stat.S_IFREG|0o666),
                ('st_uid',0),('st_nlink',2),('st_size',11)]:
        obj=SimpleNamespace(**vars(m));setattr(obj,k,v);reject(lambda:metadata(obj,1001,10,True))
    assert checked_history_offset([1,2,100,3,4],[1,2,200,5,6])==100
    for a,b in [([1,2,100,3,4],[1,3,200,5,6]),([1,2,100,3,4],[1,2,99,5,6]),
                ([1,2,100,3,4],[1,2,100,5,6]),(None,[1,2,MAX_APT_DELTA+1,5,6])]:
        reject(lambda:checked_history_offset(a,b))
    line=b'WEBKIT_LOADED_LIBRARY '+enc({'path':EXACT_SO_PATH,'sha256':EXACT_SO_HASH})
    assert witness_probe(line+b'\n')['sha256']==EXACT_SO_HASH
    for bad in (line+b'\n'+line,line.replace(EXACT_SO_HASH.encode(),b'0'*64),line.replace(b'/home/runner',b'/tmp/other'),b'other line'):
        reject(lambda:witness_probe(bad))
    reject(lambda:save_new(Path('/unused'),'../out',{}))
    reject(lambda:load_state(Path('/unused'),'/other',{}))
    import contextlib,io
    cap=io.StringIO()
    with contextlib.redirect_stdout(cap):emit({},'post','observed',synthetic='x'*(MAX_EMIT+1))
    o=strict_json(cap.getvalue().removeprefix(PREFIX).strip())
    assert o['status']=='partial' and o['reason']=='output-cap' and 'synthetic' not in o
    osrel=b'ID=ubuntu\nVERSION_ID="24.04"\nVERSION_CODENAME=noble\nPRIVATE_UNUSED=never-emit\n'
    assert noble_release(osrel)=={'id':'ubuntu','version':'24.04','codename':'noble'}
    reject(lambda:noble_release(osrel.replace(b'noble',b'jammy')))
    reject(lambda:noble_release(osrel+b'ID=ubuntu\n'))
    controls=[[n,'amd64','1'] for n in sorted(CONTROL_NAMES)]
    assert len(control_rows(controls,controls))==len(CONTROL_NAMES)
    reject(lambda:control_rows(controls,controls[1:]))
    # Exercise top-level optional failure handling with no real environment or I/O.
    old_scope,old_operate=globals()['shell_context'],globals()['operate']
    fake={'run':'8','attempt':'1'}
    try:
        globals()['shell_context']=lambda _: (fake,None)
        def fault(*_):raise ValueError('SYNTHETIC_NEVER_EMIT')
        globals()['operate']=fault
        box=io.StringIO()
        with contextlib.redirect_stdout(box):main(['pre','d'*64])
        assert 'SYNTHETIC_NEVER_EMIT' not in box.getvalue()
        assert strict_json(box.getvalue().removeprefix(PREFIX).strip())['status']=='unavailable'
        def refused(*_):raise Refused('unsafe-file')
        globals()['operate']=refused
        box=io.StringIO()
        with contextlib.redirect_stdout(box):main(['post','d'*64])
        assert strict_json(box.getvalue().removeprefix(PREFIX).strip())['reason']=='unsafe-file'
    finally:globals()['shell_context'],globals()['operate']=old_scope,old_operate
    # Even positive diagnostic schema explicitly cannot provide equivalence.
    v=envelope({},'final','observed')
    assert not(v['elf_closure_complete'] or v['equivalence'] or v['release_credit'])
    assert rejected==37,rejected
    print('PASS optional package baseline pure models: 37 strict rejected cases and two typed optional failure cases; no subprocess, filesystem or native test')
def main(argv):
    if argv==['--model']:models();return
    phase=argv[0] if len(argv)==2 and argv[0] in {'pre','post','final'} else 'invalid'
    if phase=='invalid':emit({},phase,'unavailable',reason='wrong-arguments');return
    c={}
    try:
        c,_=shell_context(argv[1])
        operate(phase,argv[1])
    except DeltaMismatch as e:
        fields={} if e.witness is None else {'mismatch':e.witness}
        tx=getattr(e,'transaction',None)
        if tx is not None:
            candidate={**fields,'dpkg_transaction':tx}
            if len(enc(envelope(c,phase,'partial',reason=e.args[0],**candidate)))>MAX_EMIT:
                candidate={**fields,'dpkg_transaction':{'status':'partial','reason':'dpkg-log-output-cap','exact_inventory_transitions':False}}
            if len(enc(envelope(c,phase,'partial',reason=e.args[0],**candidate)))<=MAX_EMIT:fields=candidate
        emit(c,phase,'partial',reason=e.args[0],**fields)
    except Refused as e:emit(c,phase,'partial',reason=e.args[0])
    except Exception:emit(c,phase,'unavailable',reason='unobserved-error')
if __name__=='__main__':main(sys.argv[1:])
