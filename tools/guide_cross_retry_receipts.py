"""Cross-only same-run retry attestation. No rerun, publish, or network writes."""
import copy, hashlib, io, json, os, re, stat, subprocess, sys, warnings, zipfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError,URLError
from guide_cross_manifest import ENGINES, SHARD_COUNT, extract, assigned
from guide_cross_upload import names_and_digest, classify
from guide_cross_runner import executable_path, run_context, verify, toolchain_proof
from guide_webkit_qualification import verify_receipt as verify_qualification, NAMES as QUALIFICATION_NAMES

if not __debug__: raise RuntimeError("Assertions required")
JOB = re.compile(r"Cross shard \((firefox|webkit), shard ([0-3])\)")
MARK = re.compile(r"(?:\S+ )?GUIDE_CROSS_ARTIFACT run=(\d+) attempt=(\d+) engine=(firefox|webkit) shard=([0-3]) id=(\d+) sha256=([a-f0-9]{64})")
QMARK = re.compile(r"(?:\S+ )?GUIDE_WEBKIT_QUALIFICATION_ARTIFACT run=(\d+) attempt=(\d+) engine=webkit shard=3 id=(\d+) sha256=([a-f0-9]{64})")
QUALIFICATION_STEPS=('Qualify WebKit bundled runtime and repeat original cmd410 five times',
    'Upload separate WebKit qualification evidence','Attest separate WebKit qualification upload')

def qualification_marker(raw,run,attempt):
    matches=[m for line in raw.decode('utf8',errors='strict').splitlines() if (m:=QMARK.fullmatch(line.strip()))]
    assert len(matches)==1
    r,a,i,h=matches[0].groups()
    assert (int(r),int(a))==(run,attempt) and int(i)>0
    return int(i),h

def qualification_step(job):
    ids=[]
    for name in QUALIFICATION_STEPS:
        matches=[v for v in job['steps'] if v['name']==name];assert len(matches)==1
        step=matches[0]
        assert step['status']=='completed' and step['conclusion']=='success'
        assert type(step['number']) is int and step['number']>0
        assert sum(v['number']==step['number'] for v in job['steps'])==1
        ids.append(step['number'])
    assert ids==sorted(set(ids)) and len(ids)==3
    return ids[-1]

def qualification_attestation(full,step,run,attempt,expected_job_sha,expected=None):
    assert hashlib.sha256(full).hexdigest()==expected_job_sha
    mark=qualification_marker(full,run,attempt)
    assert qualification_marker(step,run,attempt)==mark
    if expected is not None:assert mark==expected
    return mark

LIMIT=64*1024*1024
FILE_LIMIT=16*1024*1024
MAX_ATTEMPTS=3  # fail closed; explicit triage before any retry
MATRIX_KEYS={(e,i) for e in ENGINES for i in range(SHARD_COUNT)}

def matrix_job_key(job):
    name=job['name'];assert isinstance(name,str)
    m=JOB.fullmatch(name)
    if not m:
        assert not name.startswith('Cross shard'),('malformed matrix job name',name)
        return None
    return m[1],int(m[2])

def job_identity(job,run,allowed_heads):
    assert job['run_id']==run and job['head_sha'] in allowed_heads
    assert type(job['id']) is int and job['id']>0
    assert type(job['run_attempt']) is int and job['run_attempt']>=1
    return (job['id'],job['run_id'],job['head_sha'],job['run_attempt'],job['status'],job['conclusion'])

def latest_jobs(by_attempt, latest_view, run, allowed_heads, attempt):
    assert set(by_attempt)==set(range(1,attempt+1)) and 1<=attempt<=MAX_ATTEMPTS
    selected={}
    ids=set()
    for n in range(1,attempt+1):
        seen=set()
        for j in by_attempt[n]:
            key=matrix_job_key(j)
            if key is None: continue
            identity=job_identity(j,run,allowed_heads)
            assert identity[3]==n and key not in seen and identity[0] not in ids
            seen.add(key); ids.add(identity[0])
            selected[key]=(n,j)
        if n==1:assert seen==MATRIX_KEYS,'initial matrix missing or malformed shards'
    assert set(selected)==MATRIX_KEYS
    current={}
    current_ids=set()
    for j in latest_view:
        key=matrix_job_key(j)
        if key is None:continue
        identity=job_identity(j,run,allowed_heads)
        assert identity[3]<=attempt and key not in current and identity[0] not in current_ids
        current[key]=j;current_ids.add(identity[0])
    assert set(current)==MATRIX_KEYS,'latest job list lost exact matrix coverage'
    assert current=={key:job for key,(_,job) in selected.items()},'latest API disagrees with complete attempt job metadata'
    assert all(j['status']=='completed' and j['conclusion']=='success' for _,j in selected.values())
    return selected

def running_aggregate(attempt_jobs,latest_view,run,allowed_heads,attempt,engine):
    name=f'Smoke ({engine})'
    current=[j for j in attempt_jobs if j['name']==name]
    latest=[j for j in latest_view if j['name']==name]
    assert len(current)==len(latest)==1,'missing or duplicate current aggregate job'
    identity=job_identity(current[0],run,allowed_heads)
    assert identity[3:]==(attempt,'in_progress',None),'aggregate is not currently executing'
    assert identity==job_identity(latest[0],run,allowed_heads),'latest aggregate witness differs'
    return identity[0]

def attestation_step(job):
    upload=[s for s in job['steps'] if s['name']=='Upload complete or failed shard evidence']
    attest=[s for s in job['steps'] if s['name']=='Attest immutable receipt upload in job log']
    assert len(upload)==len(attest)==1,'missing or duplicate upload/attestation step'
    for step in (upload[0],attest[0]):
        assert step['status']=='completed' and step['conclusion']=='success'
        assert type(step['number']) is int and step['number']>0
        assert sum(s['number']==step['number'] for s in job['steps'])==1
    assert upload[0]['number']<attest[0]['number']
    return attest[0]['number']

def merge_parents(src,checkout,context):
    raw=subprocess.run(['git','cat-file','-p',checkout],cwd=src,check=True,capture_output=True,text=True).stdout
    parents=[line[7:] for line in raw.split('\n\n',1)[0].splitlines() if line.startswith('parent ')]
    assert parents==[context['base_sha'],context['authored_head']],'wrong synthetic PR merge ordered parents'

def execution_marker(log,run,engine,shard,max_attempt):
    matches=[m for line in log.splitlines() if (m:=MARK.fullmatch(line.strip()))]
    assert len(matches)==1,"missing or ambiguous upload attestation"
    r,a,e,s,aid,sha=matches[0].groups()
    assert (int(r),e,int(s))==(run,engine,shard)
    assert 1<=int(a)<=max_attempt and int(aid)>0
    return int(a),int(aid),sha

def marker(log,run,n,engine,shard):
    a,aid,sha=execution_marker(log,run,engine,shard,n)
    assert a==n,'marker is not the actual execution attempt'
    return aid,sha

# Actual GitHub partial retry wrappers in shadow run 51572442141 assigned new
# wrapper metadata but copied execution timestamps, runner and complete steps.
# The only observed execution-adjacent metadata difference was original
# runner_group_id=0 -> copied null. Do not generalize any other mismatch.
WRAPPER_FIELDS={'id','run_attempt','node_id','url','html_url','created_at','check_run_url','runner_group_id'}
STAMP=re.compile(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z')

def execution_signature(job):
    for field in ('name','workflow_name','head_branch','run_url','head_sha','runner_name','runner_group_name'):
        assert isinstance(job[field],str) and job[field]
    assert job['status']=='completed' and job['conclusion']=='success'
    for field in ('created_at','started_at','completed_at'):
        assert isinstance(job[field],str) and STAMP.fullmatch(job[field])
    assert job['started_at']<=job['completed_at']
    assert type(job['runner_id']) is int and job['runner_id']>0
    assert job['runner_group_id'] is None or type(job['runner_group_id']) is int
    assert isinstance(job['labels'],list) and job['labels'] and all(isinstance(label,str) for label in job['labels'])
    steps=job['steps'];assert isinstance(steps,list) and steps
    assert all(type(step['number']) is int and step['number']>0 for step in steps)
    assert len({step['number'] for step in steps})==len(steps)
    attestation_step(job)
    # Compare every other API field, not a hand-picked subset of expected
    # metadata. A future unexplained new mismatch is a hold, not acceptance.
    return {key:value for key,value in job.items() if key not in WRAPPER_FIELDS}

def copied_execution_metadata(original,wrapper):
    assert original['id']!=wrapper['id'] and original['run_attempt']<wrapper['run_attempt']
    assert execution_signature(original)==execution_signature(wrapper),'copied job metadata differs from original execution'
    original_group,wrapper_group=original['runner_group_id'],wrapper['runner_group_id']
    assert original_group==wrapper_group or (original_group==0 and wrapper_group is None),'unexplained runner group identity change'
    assert wrapper['created_at']>=original['completed_at'],'copied wrapper predates original execution completion'

def resolve_execution(attempts,latest,run,allowed_heads,engine,shard,read_job,read_step,upload_context=None):
    """Return the actual immutable execution receipt, never a wrapper alone.

    read_job and read_step must retrieve authenticated GitHub bytes (no
    fallback to cached logs, old receipts, or unverified marker strings).
    """
    n,wrapper=latest; key=(engine,shard)
    assert matrix_job_key(wrapper)==key and job_identity(wrapper,run,allowed_heads)[3]==n
    assert wrapper['status']=='completed' and wrapper['conclusion']=='success'
    execution_signature(wrapper)
    full=read_job(wrapper['id'])
    assert isinstance(full,bytes)
    a,aid,sha=execution_marker(full.decode('utf-8',errors='strict'),run,engine,shard,n)
    expected=(aid,sha)
    # Original execution exists uniquely at the *marker* attempt. Every
    # intervening wrapper must be independently accounted for and green;
    # an actual newer red/different execution may never hide behind an old copy.
    chain=[]
    for number in range(a,n+1):
        matches=[j for j in attempts[number] if matrix_job_key(j)==key]
        assert len(matches)==1,'missing or duplicate intervening execution/wrapper'
        job=matches[0]
        assert job_identity(job,run,allowed_heads)[3]==number
        assert job['status']=='completed' and job['conclusion']=='success'
        chain.append(job)
    original=chain[0]
    assert len({job['id'] for job in chain})==len(chain),'execution/wrapper job ID reused'
    assert original['created_at']<=original['started_at'],'claimed actual execution has wrapper-only creation timestamp'
    assert chain[-1]==wrapper,'latest wrapper disagrees with attempt enumeration'
    signature=execution_signature(original)
    step_hashes={};bindings={}
    for job in chain:
        if job['id']!=original['id']:
            copied_execution_metadata(original,job)
        raw=full if job['id']==wrapper['id'] else read_job(job['id'])
        assert isinstance(raw,bytes) and raw==full,'copied full authenticated job log bytes differ'
        assert execution_marker(raw.decode('utf-8',errors='strict'),run,engine,shard,n)==(a,aid,sha)
        # The authenticated original AND every copied/current wrapper's exact
        # attestation step must independently carry the identical marker.
        # An unavailable endpoint raises; never downgrade to job-log-only.
        step=read_step(job['id'],attestation_step(job))
        assert isinstance(step,bytes)
        assert marker(step.decode('utf-8',errors='strict'),run,a,engine,shard)==expected
        step_hashes[str(job['run_attempt'])]=hashlib.sha256(step).hexdigest()
        if upload_context is not None:
            bindings[str(job['run_attempt'])]=upload_binding(job,raw,read_step,run,a,engine,shard,*upload_context,aid,sha,step)
    assert len(step_hashes)==len(chain)
    return {'attempt':a,'original_job_id':original['id'],'wrapper_attempt':n,'wrapper_job_id':wrapper['id'],
        'artifact_id':aid,'artifact_sha256':sha,
        'execution_signature_sha256':hashlib.sha256(json.dumps(signature,sort_keys=True,separators=(',',':')).encode()).hexdigest(),
        'full_job_sha256':hashlib.sha256(full).hexdigest(),'attestation_step_sha256_by_attempt':step_hashes,
        'verified_job_ids_by_attempt':{str(job['run_attempt']):job['id'] for job in chain},
        'upload_bindings':bindings}

def check_artifact(meta,run,allowed_heads,n,engine,shard,aid,sha,qualification=False):
    assert meta['id']==aid and meta['name']==(f'webkit-qualification-{run}-{n}' if qualification else f'cross-{run}-{n}-{engine}-{shard}')
    assert meta['expired'] is False and meta['digest']=='sha256:'+sha
    assert meta['workflow_run']['id']==run and meta['workflow_run']['head_sha'] in allowed_heads
    assert type(meta['size_in_bytes']) is int and 0<meta['size_in_bytes']<=LIMIT

def strict_json(raw):
    def pairs(items):
        result={}
        for key,value in items:
            assert key not in result,'duplicate JSON field'
            result[key]=value
        return result
    return json.loads(raw,object_pairs_hook=pairs)

def archive_files(raw,sha,expected_names,expected_size,qualification=False):
    assert len(raw)==expected_size,'artifact ZIP length differs from API metadata'
    assert hashlib.sha256(raw).hexdigest()==sha,"artifact ZIP digest mismatch"
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries=archive.infolist()
        names=[z.filename for z in entries]
        assert len(names)==len(expected_names) and len(names)==len(set(names)) and set(names)==expected_names
        assert all(0<=z.file_size<=FILE_LIMIT for z in entries)
        assert sum(z.file_size for z in entries)<=LIMIT
        assert {'receipt.json','http.log'}<=expected_names
        assert all(re.fullmatch((r'(?:receipt\.json|http\.log|probe\.log|[1-5]\.log)' if qualification else r'(?:receipt\.json|http\.log|[0-9]+\.log)'),z.filename)
            and stat.S_IFMT(z.external_attr>>16) in (0,stat.S_IFREG) for z in entries)
        return {z.filename:archive.read(z) for z in entries}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None

def signed_download(location):
    # Each storage redirect is checked independently; no Authorization sent.
    # Do not propagate exceptions with expiring signed URLs into CI logs.
    for _ in range(4):
        try:parsed=urlsplit(location)
        except ValueError:raise RuntimeError('invalid signed redirect') from None
        assert parsed.scheme=='https' and parsed.netloc and not parsed.username and not parsed.password,'invalid signed redirect'
        try:
            return build_opener(NoRedirect).open(Request(location,headers={'User-Agent':'guide-cross-retry'}),timeout=60)
        except HTTPError as ex:
            if ex.code not in (301,302,303,307,308): raise RuntimeError('signed download failed') from None
            location=ex.headers.get('Location','')
        except (URLError,OSError,ValueError):
            raise RuntimeError('signed download failed') from None
    raise RuntimeError('too many signed redirects')

def api(path,binary=False):
    # Only the fixed GitHub API gets the installation token, never a signed
    # archive/log storage URL. No redirects accepted for metadata.
    assert path.startswith('/repos/') and not '://' in path
    url='https://api.github.com'+path
    request=Request(url,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],
        'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',
        'User-Agent':'guide-cross-retry'})
    try:
        response=build_opener(NoRedirect).open(request,timeout=60)
    except HTTPError as ex:
        if not binary or ex.code not in (301,302,303,307,308): raise
        location=ex.headers['Location']
        response=signed_download(location)
    try:
        with response:
            raw=response.read(LIMIT+1)
            assert len(raw)<=LIMIT
    except (URLError,OSError,ValueError):
        raise RuntimeError('API or signed download read failed') from None
    return raw if binary else strict_json(raw)

def pages(path,key):
    # Exact pagination, capped at ten pages; missing or extra rows fail closed.
    out=[]; total=None
    for page in range(1,11):
        obj=api(path+('&' if '?' in path else '?')+f'per_page=100&page={page}')
        if total is None: total=obj['total_count']
        assert obj['total_count']==total
        rows=obj[key]; assert isinstance(rows,list)
        out.extend(rows); assert len(out)<=total
        if len(out)==total: return out
        assert len(rows)==100
    raise RuntimeError('Unexpected job pagination size')

# Production recovery policy is deliberately narrower than the generic
# historical wrapper/receipt machinery. Only one proven pre-native timeout
# may acquire a new actual execution; a native failure is never retriable.
SETUP_STEP='Install engine-specific pinned Playwright and selected engine'
NATIVE_STEP='Run exact commands and record real executable, timing, result and artifact'
RECEIPT_STEPS=('Freeze complete shard evidence','Upload complete or failed shard evidence','Choose immutable receipt upload','Recover same immutable shard evidence once','Attest immutable receipt upload in job log')
AGGREGATE_STEP='Fail closed on missing, incorrect, red or incomplete exact command coverage'
SETUP_TIMEOUT_LINE=f"##[error]The action '{SETUP_STEP}' has timed out after 15 minutes."
SETUP_PARENT_ERROR='RuntimeError: verified setup-only platform timeout; native coverage incomplete'
LOG_TIMESTAMP=re.compile(r'^\ufeff?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.[0-9]{1,9})?Z (.*)$')
API_TIMESTAMP=re.compile(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\Z')
NANOSECOND=1_000_000_000
# Only the authenticated full/step setup-policy witnesses below may differ
# by this tiny amount. Never round timestamps or apply this to native evidence.
SETUP_MARKER_SKEW_NS=2_000
SETUP_MARKER_MIN_FRACTION=7
# Prospective, evidence-bounded exception for the runner-generated timeout
# marker ONLY: #643 V4's authenticated full and step streams independently
# recorded the same unique timeout, 6us apart within the same UTC second.
# This is not a GitHub serialization guarantee. No larger, reverse-direction,
# cross-second, BEGIN, parent-attestation, or native marker relaxation.
SETUP_TIMEOUT_TAIL_SKEW_NS=6_000

def timestamp_ns(second,fraction=''):
    import calendar
    from datetime import datetime
    parsed=datetime.strptime(second,'%Y-%m-%dT%H:%M:%S')
    return calendar.timegm(parsed.timetuple())*NANOSECOND+int(fraction[1:].ljust(9,'0') or '0')

def api_timestamp(value):
    assert isinstance(value,str) and API_TIMESTAMP.fullmatch(value)
    return timestamp_ns(value[:-1])

def raw_lines(raw):
    assert isinstance(raw,bytes) and len(raw)<=LIMIT
    return raw.decode('utf8',errors='strict').splitlines()

def log_lines(raw):
    return [m[3] if (m:=LOG_TIMESTAMP.fullmatch(line)) else line for line in raw_lines(raw)]

def exact_timestamped_line(raw,expected):
    matches=[]
    for line in raw_lines(raw):
        m=LOG_TIMESTAMP.fullmatch(line)
        if m and m[3]==expected:
            stamp=m[1]+(m[2] or '')+'Z'
            matches.append((stamp,timestamp_ns(m[1],m[2] or '')))
        elif line.lstrip('\ufeff')==expected or line.endswith(' '+expected):
            raise AssertionError('bare or malformed timestamp on exact setup witness')
    assert len(matches)==1,('missing or duplicate timestamped setup witness',expected)
    return matches[0]

def step_timestamp_window(job,number):
    start=api_timestamp(job['started_at']);end=api_timestamp(job['completed_at'])
    found=[step for step in job['steps'] if step['number']==number]
    assert len(found)==1
    lo=api_timestamp(found[0]['started_at']);hi=api_timestamp(found[0]['completed_at'])
    assert start<=lo<=hi<=end,'step timestamp outside authenticated job'
    # GitHub API times have second precision. The entire completion-second
    # bucket is admissible, but no earlier start or later second is allowed.
    return lo,hi+NANOSECOND-1

def setup_marker_pair_matches(a,b):
    if a==b:return True
    # The observed full/step streams use seven fractional digits. A shorter
    # precision cannot prove a microsecond-scale encoded discrepancy even if
    # its parsed value happens to be close.
    def precise(stamp):
        fraction=re.search(r'\.(\d+)Z\Z',stamp)
        return fraction is not None and len(fraction[1])>=SETUP_MARKER_MIN_FRACTION
    return precise(a[0]) and precise(b[0]) and abs(a[1]-b[1])<=SETUP_MARKER_SKEW_NS

def setup_timeout_tail_matches(a,b):
    if setup_marker_pair_matches(a,b):return True
    # Preserve the original ±2us rule. Extend only the exact platform
    # timeout record, with precise full timestamp later than step in its
    # same second. Both original streams still have independent ordered
    # API-window proof and conservative minimum timeout interval below.
    def precise(stamp):
        fraction=re.search(r'\.(\d+)Z\Z',stamp)
        return fraction is not None and len(fraction[1])>=SETUP_MARKER_MIN_FRACTION
    return (precise(a[0]) and precise(b[0]) and a[0].split('.')[0]==b[0].split('.')[0]
            and SETUP_MARKER_SKEW_NS<a[1]-b[1]<=SETUP_TIMEOUT_TAIL_SKEW_NS)

def bounded_timestamp_pair(full,step,first,second,window):
    # Deliberately restricted to the two existing authenticated setup-policy
    # pairs. The callers construct the exact run/attempt/shard/job/head payload.
    assert (second==SETUP_TIMEOUT_LINE and first.startswith('GUIDE_CROSS_SETUP_BEGIN ')
            or second==SETUP_PARENT_ERROR and first.startswith('GUIDE_CROSS_SETUP_TIMEOUT_PARENT ')),'unsupported setup timestamp witness purpose'
    a=exact_timestamped_line(full,first);b=exact_timestamped_line(full,second)
    sa=exact_timestamped_line(step,first);sb=exact_timestamped_line(step,second)
    tail_match=(setup_timeout_tail_matches(b,sb) if second==SETUP_TIMEOUT_LINE
                else setup_marker_pair_matches(b,sb))
    matched=setup_marker_pair_matches(a,sa) and tail_match
    if (a,b)!=(sa,sb):
        # Only exact, uniquely parsed timestamp witnesses; no raw log lines,
        # payloads, URLs, headers, credentials, or arbitrary response text.
        print('GUIDE_CROSS_SETUP_TIMESTAMP_MISMATCH '+json.dumps({
            'full_first':a,'full_second':b,'step_first':sa,'step_second':sb,
            'window_start_ns':window[0],'window_end_ns':window[1],
            'first_skew_ns':a[1]-sa[1],'second_skew_ns':b[1]-sb[1],
            'cap_ns':SETUP_MARKER_SKEW_NS,'timeout_tail_cap_ns':SETUP_TIMEOUT_TAIL_SKEW_NS if second==SETUP_TIMEOUT_LINE else SETUP_MARKER_SKEW_NS,
            'timeout_tail_extended':second==SETUP_TIMEOUT_LINE and tail_match and not setup_marker_pair_matches(b,sb),'pair_match':matched,
            'full_sha256':hashlib.sha256(full).hexdigest(),
            'step_sha256':hashlib.sha256(step).hexdigest()},
            sort_keys=True,separators=(',',':')),flush=True)
    assert matched,'full/step marker timestamps differ'
    lo,hi=window
    # Both original streams independently prove the authenticated time window,
    # strict time ordering and the exact order of the unique payload lines.
    for raw,x,y in ((full,a,b),(step,sa,sb)):
        assert lo<=x[1]<y[1]<=hi,'setup witness timestamps outside ordered step window'
        lines=log_lines(raw)
        assert lines.index(first)<lines.index(second),'witness log order reversed'
    latest_first=max(a[1],sa[1]);earliest_second=min(b[1],sb[1])
    assert latest_first<earliest_second,'setup witness time intervals overlap'
    return latest_first,earliest_second

def setup_timeout_bounds(begin_ns,timeout_ns,window):
    # Conservative pair: latest BEGIN and earliest timeout independently
    # bound both authenticated streams, with no API precision relaxation.
    assert begin_ns-window[0]<=30*NANOSECOND,'setup BEGIN not first action'
    assert timeout_ns-window[0]>=900*NANOSECOND,'platform timeout too early'
    assert timeout_ns-begin_ns>=900*NANOSECOND,'setup timeout interval too short'

def policy_step(job,name,conclusion):
    steps=job['steps']
    assert isinstance(steps,list) and all(type(v['number']) is int and v['number']>0 for v in steps)
    assert len({v['number'] for v in steps})==len(steps)
    found=[v for v in steps if v['name']==name]
    assert len(found)==1
    step=found[0]
    assert step['status']=='completed' and step['conclusion']==conclusion,(name,step['conclusion'])
    return step['number']

def initial_matrix(jobs,run,heads):
    matrix={}
    for job in jobs:
        key=matrix_job_key(job)
        if key is None:continue
        assert key not in matrix and job_identity(job,run,heads)[3]==1
        assert job['status']=='completed'
        matrix[key]=job
    assert set(matrix)==MATRIX_KEYS
    assert len({j['id'] for j in matrix.values()})==len(matrix)
    return matrix

def setup_timeout_witness(job,key,run,checkout,read_job,read_step):
    engine,shard=key
    assert job['status']=='completed' and job['conclusion']=='failure'
    assert type(job['runner_id']) is int and job['runner_id']>0
    assert isinstance(job['runner_name'],str) and job['runner_name']
    for name in ('Check out exact PR merge candidate','Set up Python','Set up Node.js',
                 'Build a fresh Pages artifact and verify exact command partition'):
        policy_step(job,name,'success')
    setup=policy_step(job,SETUP_STEP,'failure')
    native=policy_step(job,NATIVE_STEP,'skipped')
    skipped=[policy_step(job,name,'skipped') for name in (*RECEIPT_STEPS,*QUALIFICATION_STEPS)]
    assert setup<native<min(skipped)
    pin='1.64.1' if engine=='webkit' else '1.62.1'
    begin=f'GUIDE_CROSS_SETUP_BEGIN run={run} attempt=1 engine={engine} shard={shard} head={checkout} pin={pin}'
    full=read_job(job['id']);step=read_step(job['id'],setup)
    window=step_timestamp_window(job,setup)
    begin_ns,timeout_ns=bounded_timestamp_pair(full,step,begin,SETUP_TIMEOUT_LINE,window)
    setup_timeout_bounds(begin_ns,timeout_ns,window)
    for raw in (full,step):
        lines=log_lines(raw)
        assert not any(line.startswith(('GUIDE_CROSS_SETUP_COMPLETE ','GUIDE_CROSS_SETUP_SLOW ',
            'GUIDE_CROSS_ARTIFACT ','GUIDE_CROSS_UPLOAD_CHOICE ','GUIDE_WEBKIT_QUALIFICATION_ARTIFACT ','START firefox shard=','START webkit shard='))
            or 'pw:browser <launching> ' in line for line in lines),'setup timeout has native or completion evidence'
    return {'job':job['id'],'full_sha256':hashlib.sha256(full).hexdigest(),
            'step_sha256':hashlib.sha256(step).hexdigest()}

def exact_setup_inventory(artifacts,run,heads,bad,attempt):
    expected={f'cross-{run}-{2 if key==bad else 1}-{key[0]}-{key[1]}'
              for key in MATRIX_KEYS if key!=bad or attempt==2}
    if bad!=('webkit',3) or attempt==2:
        expected.add(f'webkit-qualification-{run}-{2 if bad==("webkit",3) else 1}')
    assert type(artifacts) is list and len(artifacts)==len(expected)
    assert {a['name'] for a in artifacts}==expected
    assert len({a['id'] for a in artifacts})==len(expected)
    for a in artifacts:
        assert type(a['id']) is int and a['id']>0 and a['expired'] is False
        assert type(a['size_in_bytes']) is int and 0<a['size_in_bytes']<=LIMIT
        assert isinstance(a['digest'],str) and re.fullmatch(r'sha256:[a-f0-9]{64}',a['digest'])
        assert a['workflow_run']['id']==run and a['workflow_run']['head_sha'] in heads

def setup_parent_marker(aggregate,key,run,checkout,witness):
    return (f'GUIDE_CROSS_SETUP_TIMEOUT_PARENT run={run} attempt=1 aggregate={aggregate} '
            f'engine={key[0]} shard={key[1]} job={witness["job"]} head={checkout} '
            f'raw_sha256={witness["full_sha256"]} step_sha256={witness["step_sha256"]}')

# Optional parent transport observation only. It never supplies acceptance.
# The existing strict pair and both setup timeout caps remain authoritative.
PARENT_SEGMENT_RAW_LIMIT=8*1024*1024
PARENT_SEGMENT_LINE_LIMIT=16384
PARENT_SEGMENT_ROWS=256
PARENT_SEGMENT_BYTES=256*1024
PARENT_SEGMENT_LOG_LIMIT=4096
PARENT_SEGMENT_MARK=re.compile(
    r'GUIDE_CROSS_SETUP_TIMEOUT_PARENT run=([1-9][0-9]{0,19}) attempt=1 '
    r'aggregate=(firefox|webkit) engine=(firefox|webkit) shard=([0-3]) '
    r'job=([1-9][0-9]{0,19}) head=([a-f0-9]{40}) '
    r'raw_sha256=([a-f0-9]{64}) step_sha256=([a-f0-9]{64})')
PARENT_SEGMENT_PREFIX=b'GUIDE_CROSS_SETUP_TIMEOUT_PARENT '
PARENT_SEGMENT_FRAME=re.compile(
    r'  File "[^"\r\n]{1,1024}/tools/guide_cross_retry_receipts\.py", line [1-9][0-9]{0,7}, in setup_recovery_policy\Z')
PARENT_SEGMENT_RAISE="    raise RuntimeError('verified setup-only platform timeout; native coverage incomplete')"
PARENT_SEGMENT_TRACEBACK='Traceback (most recent call last):'
# Recognize only explicit CI error commands or bare Python typed exception
# records. Source-frame text and ordinary prose are not typed failures.
PARENT_SEGMENT_TYPED_ERROR=re.compile(
    r'(?:[A-Za-z_][A-Za-z0-9_]*\.)*(?:(?:[A-Za-z_][A-Za-z0-9_]*)?(?:Error|Exception)|KeyboardInterrupt|SystemExit|GeneratorExit)(?::[ \t]?.*)?\Z')

class ParentSegmentRefused(Exception):
    pass

def parent_segment_require(ok,code):
    if not ok:raise ParentSegmentRefused(code)

def parent_segment_identity(marker,run,aggregate,job_id,step,window):
    ok=(type(run) is int and 0<run<10**20
        and aggregate in ENGINES and type(job_id) is int and 0<job_id<10**20
        and type(step) is int and 0<step<=10000
        and type(window) is tuple and len(window)==2
        and all(type(t) is int and 0<t<10**21 for t in window) and window[0]<=window[1])
    parent_segment_require(ok and isinstance(marker,str) and len(marker)<=512,'identity')
    m=PARENT_SEGMENT_MARK.fullmatch(marker)
    parent_segment_require(m is not None,'identity')
    r,a,e,s,failed,head,raw_sha,step_sha=m.groups()
    parent_segment_require(int(r)==run and a==aggregate and int(failed)!=job_id,'identity')
    return {'run':run,'attempt':1,'aggregate':aggregate,'parent_job':job_id,
            'parent_step':step,'engine':e,'shard':int(s),'failed_job':int(failed),
            'head':head,'failed_raw_sha256':raw_sha,'failed_step_sha256':step_sha,
            'window_start_ns':window[0],'window_end_ns':window[1]}

def parent_segment_parse(raw,marker,window):
    # Bound before splitting the raw stream. Do not trim/normalize any
    # payload bytes, ANSI/control codes, whitespace, or line endings.
    parent_segment_require(isinstance(raw,bytes) and 0<len(raw)<=PARENT_SEGMENT_RAW_LIMIT
        and sum(raw.count(x) for x in (b'\n',b'\r',b'\v',b'\f',b'\x1c',b'\x1d',b'\x1e',b'\xc2\x85',b'\xe2\x80\xa8',b'\xe2\x80\xa9'))<=PARENT_SEGMENT_LINE_LIMIT,'raw-cap')
    parent_segment_require(raw.count(PARENT_SEGMENT_PREFIX)==1,'parent-prefix-count')
    try:
        first=exact_timestamped_line(raw,marker)
        last=exact_timestamped_line(raw,SETUP_PARENT_ERROR)
    except (AssertionError,UnicodeError,ValueError):
        raise ParentSegmentRefused('anchor') from None
    lines=raw.split(b'\n')
    def record(i):
        bare=lines[i]
        ending=b'\n' if i<len(lines)-1 else b''
        if ending and bare.endswith(b'\r'):
            ending=b'\r\n';bare=bare[:-1]
        # A lone CR or unusual record separator is not a transport prefix.
        parent_segment_require(b'\r' not in bare,'record-format')
        try:s=bare.decode('utf-8',errors='strict')
        except UnicodeError:raise ParentSegmentRefused('record-format') from None
        parent_segment_require(i==0 or not s.startswith('\ufeff'),'record-format')
        m=LOG_TIMESTAMP.fullmatch(s)
        parent_segment_require(m is not None,'record-format')
        second,fraction,payload=m.groups();f=fraction or ''
        # LOG_TIMESTAMP validates prefix shape; timestamp_ns validates calendar.
        try:t=timestamp_ns(second,f)
        except ValueError:raise ParentSegmentRefused('record-time') from None
        return (second+f+'Z',t,second,payload,payload.encode('utf-8')+ending,len(f)>=8)
    anchors=[]
    for expected in (marker,SETUP_PARENT_ERROR):
        suffix=expected.encode('utf-8')
        possible=[i for i,line in enumerate(lines)
                  if line.endswith(b' '+suffix) or line.endswith(b' '+suffix+b'\r')]
        parent_segment_require(len(possible)==1,'anchor')
        i=possible[0]
        parent_segment_require(record(i)[3]==expected,'anchor')
        anchors.append(i)
    lo,hi=anchors
    parent_segment_require(lo<hi and hi-lo+1<=PARENT_SEGMENT_ROWS,'span-cap-or-order')
    parent_segment_require(sum(len(x)+1 for x in lines[lo:hi+1])<=PARENT_SEGMENT_BYTES,'span-cap-or-order')
    rows=[record(i) for i in range(lo,hi+1)]
    parent_segment_require((rows[0][0],rows[0][1])==first and
        (rows[-1][0],rows[-1][1])==last,'anchor-disagrees')
    payloads=[r[4] for r in rows]
    # Length framing makes the sequence hash unambiguous, including line ends.
    h=hashlib.sha256()
    for p in payloads:h.update(len(p).to_bytes(8,'big'));h.update(p)
    times=[r[1] for r in rows]
    messages=[r[3] for r in rows]
    frames=[i for i,v in enumerate(messages) if PARENT_SEGMENT_FRAME.fullmatch(v)]
    raises=[i for i,v in enumerate(messages) if v==PARENT_SEGMENT_RAISE]
    headers=[i for i,v in enumerate(messages) if v==PARENT_SEGMENT_TRACEBACK]
    unexpected_error_count=sum('##[error]' in v or PARENT_SEGMENT_TYPED_ERROR.fullmatch(v) is not None
        for v in messages[:-1]) # the separately validated exact terminal error is expected
    traceback_contract=(len(frames)==len(raises)==len(headers)==1
        and 0<headers[0]<frames[0] and raises[0]==frames[0]+1 and raises[0]<len(rows)-1)
    return {'payloads':payloads,'sha256':h.hexdigest(),'rows':len(rows),
            'timestamps':[(r[0],r[1]) for r in rows],'seconds':[r[2] for r in rows],
            'precision_all':all(r[5] for r in rows),
            'window_all':all(window[0]<=t<=window[1] for t in times),
            'local_order':times[0]<times[-1] and all(a<=b for a,b in zip(times,times[1:])),
            'traceback_frame_count':len(frames),'traceback_raise_count':len(raises),
            'traceback_header_count':len(headers),'traceback_contract':traceback_contract,
            'unexpected_error_count':unexpected_error_count,'no_unexpected_errors':unexpected_error_count==0}

def parent_segment_diagnostic(full,step_raw,marker,window,job_id,step,run,aggregate):
    # This object contains only validated identity/digests/booleans/integers.
    # No payload contents, arbitrary exception text, or untrusted timestamps.
    raw_sha=lambda b:hashlib.sha256(b).hexdigest() if isinstance(b,bytes) and len(b)<=LIMIT else None
    result={'diagnostic_only':True,'release_credit':False,'status':'partial',
            'full_sha256':raw_sha(full),'step_sha256':raw_sha(step_raw)}
    try:
        ident=parent_segment_identity(marker,run,aggregate,job_id,step,window)
        result['identity']=ident
        a=parent_segment_parse(full,marker,window)
        b=parent_segment_parse(step_raw,marker,window)
        equal=a['payloads']==b['payloads']
        paired=a['rows']==b['rows']
        at=a['timestamps'];bt=b['timestamps']
        same_seconds=paired and a['seconds']==b['seconds']
        same_or_old=paired and all(x==y or setup_marker_pair_matches(s,t)
            for x,y,s,t in zip(a['seconds'],b['seconds'],at,bt))
        cross_anchors=max(at[0][1],bt[0][1])<min(at[-1][1],bt[-1][1])
        cross_adjacent=paired and all(max(s[1],t[1])<=min(u[1],v[1])
            for (s,t),(u,v) in zip(zip(at,bt),zip(at[1:],bt[1:])))
        summary=lambda q:{**{k:q[k] for k in ('sha256','rows','precision_all','window_all','local_order','traceback_frame_count','traceback_raise_count','traceback_header_count','traceback_contract','unexpected_error_count','no_unexpected_errors')},
            'first':list(q['timestamps'][0]),'last':list(q['timestamps'][-1])}
        result.update({'status':'observed','full_span':summary(a),'step_span':summary(b),
            'payload_equal':equal,'same_utc_second_all':same_seconds,
            'same_second_or_old_pair_all':same_or_old,
            'cross_anchor_order':cross_anchors,'cross_adjacent_nonoverlap':cross_adjacent,
            'first_skew_ns':at[0][1]-bt[0][1],'last_skew_ns':at[-1][1]-bt[-1][1],
            'complete_structural_match':equal and same_or_old and cross_anchors and cross_adjacent
                and all(q[k] for q in (a,b) for k in ('precision_all','window_all','local_order','traceback_contract','no_unexpected_errors'))})
    except ParentSegmentRefused as exc:
        result['reason']=exc.args[0]
    except Exception:
        result['reason']='unavailable'
    return result

def observe_parent_segment(full,step_raw,marker,window,job_id,step,run,aggregate):
    result=parent_segment_diagnostic(full,step_raw,marker,window,job_id,step,run,aggregate)
    line=json.dumps(result,sort_keys=True,separators=(',',':'),ensure_ascii=True)
    if len(line.encode('ascii'))<=PARENT_SEGMENT_LOG_LIMIT:
        print('GUIDE_CROSS_PARENT_SEGMENT_WITNESS '+line,flush=True)
    else:
        print('GUIDE_CROSS_PARENT_SEGMENT_WITNESS {"diagnostic_only":true,"release_credit":false,"status":"partial","reason":"output-cap"}',flush=True)

def prior_aggregate_witness(jobs,aggregate,run,heads,marker,read_job,read_step):
    matches=[j for j in jobs if j['name']==f'Smoke ({aggregate})']
    assert len(matches)==1
    job=matches[0]
    assert job_identity(job,run,heads)[3:]==(1,'completed','failure')
    for name in ('Check out exact PR merge candidate','Set up Python','Set up Node.js',
                 'Independently rebuild exact Pages artifact for receipt verification',
                 'Install independent pinned executable for attestation'):
        policy_step(job,name,'success')
    step=policy_step(job,AGGREGATE_STEP,'failure')
    full=read_job(job['id']);step_raw=read_step(job['id'],step)
    # Optional transport observation only; even an observer error or a
    # matching span cannot alter the frozen strict timestamp decision.
    try:
        observe_parent_segment(full,step_raw,marker,step_timestamp_window(job,step),job['id'],step,run,aggregate)
    except Exception:
        pass
    bounded_timestamp_pair(full,step_raw,marker,SETUP_PARENT_ERROR,step_timestamp_window(job,step))
    return job

def setup_recovery_policy(attempts,latest,run,heads,checkout,attempt,aggregate,read_job,read_step,read_artifacts):
    assert attempt in (1,2),'only one setup-only contingency permitted'
    initial=initial_matrix(attempts[1],run,heads)
    failed=[k for k,j in initial.items() if j['conclusion']!='success']
    if attempt==1 and not failed:
        return {k:1 for k in MATRIX_KEYS}
    assert len(failed)==1,'recovery requires exactly one originally red slot'
    key=failed[0]
    assert all(j['conclusion']=='success' for k,j in initial.items() if k!=key)
    witness=setup_timeout_witness(initial[key],key,run,checkout,read_job,read_step)
    exact_setup_inventory(read_artifacts(),run,heads,key,attempt)
    if attempt==1:
        # This is deliberately RED: no missing native command gets release credit.
        latest_initial=initial_matrix(latest,run,heads)
        assert initial==latest_initial
        print(setup_parent_marker(aggregate,key,run,checkout,witness),flush=True)
        raise RuntimeError('verified setup-only platform timeout; native coverage incomplete')
    # Both attempt1 aggregators must have independently classified this exact
    # original timeout and explicitly remained red. No unrelated aggregate retry.
    old_aggregates={}
    for engine in ENGINES:
        old_aggregates[engine]=prior_aggregate_witness(attempts[1],engine,run,heads,
            setup_parent_marker(engine,key,run,checkout,witness),read_job,read_step)
    selected=latest_jobs(attempts,latest,run,heads,attempt)
    assert all(n==2 for n,_ in selected.values()),'missing attempt2 execution/copied wrapper'
    fresh=selected[key][1];old=initial[key]
    assert fresh['id']!=old['id']
    assert type(fresh['runner_id']) is int and fresh['runner_id']>0
    assert fresh['runner_id']!=old['runner_id'] and fresh['runner_name']!=old['runner_name'],'not a fresh setup runner'
    assert fresh['created_at']>=old['completed_at'] and fresh['created_at']<=fresh['started_at']
    # Check both new aggregators exist; current one's fresh in-progress identity
    # is checked by running_aggregate() independently. Their full proof remains mandatory.
    for engine in ENGINES:
        matches=[j for j in attempts[2] if j['name']==f'Smoke ({engine})']
        assert len(matches)==1
        j=matches[0]
        assert job_identity(j,run,heads)[3]==2 and j['id']!=old_aggregates[engine]['id']
        assert j['status'] in ('queued','in_progress','completed')
        if j['status']=='completed':assert j['conclusion']=='success'
        assert j['created_at']>=old_aggregates[engine]['completed_at']
    # Existing independent resolve_execution proves exact original bytes and
    # wrapper chain. The caller additionally binds each receipt attempt to
    # this expected map: ONLY the timed-out slot may be actual attempt2.
    return {k:2 if k==key else 1 for k in MATRIX_KEYS}


UPLOAD_FREEZE='Freeze complete shard evidence'
UPLOAD_FIRST='Upload complete or failed shard evidence'
UPLOAD_CHOICE='Choose immutable receipt upload'
UPLOAD_RECOVERY='Recover same immutable shard evidence once'
UPLOAD_ATTEST='Attest immutable receipt upload in job log'
UPLOAD_ERROR='##[error]Failed to CreateArtifact: Unable to make request: ENOTFOUND'
UPLOAD_MARK=re.compile(r'GUIDE_CROSS_UPLOAD_CHOICE run=(\d+) attempt=(\d+) engine=(firefox|webkit) shard=([0-3]) head=([a-f0-9]{40}) product=([a-f0-9]{64}) frozen=([a-f0-9]{64}) mode=(initial|recovered) first=(success|failure-empty)')

def upload_line(full,step,payload,job,number,mode,kind):
    window=step_timestamp_window(job,number)
    a=exact_timestamped_line(full,payload);b=exact_timestamped_line(step,payload)
    # Primary success uses authenticated unique payload identity, not literal
    # timestamp serialization equality. Recovered error evidence remains strict.
    assert mode in ('initial','recovered') and kind in ('choice','error','final','attest')
    print('GUIDE_CROSS_UPLOAD_TIMESTAMP_PAIR '+json.dumps({
        'job':job['id'],'step':number,'kind':kind,'mode':mode,
        'full':a[0],'scoped':b[0],'full_ns':a[1],'scoped_ns':b[1],
        'delta_ns':a[1]-b[1]},sort_keys=True,separators=(',',':')),flush=True)
    assert window[0]<=a[1]<=window[1] and window[0]<=b[1]<=window[1],'upload evidence outside exact step window'
    if mode=='recovered':
        assert a==b,'full and scoped upload timestamps differ'
    return (log_lines(full).index(payload),a[1],b[1])

def upload_order(*records):
    assert all(a[0]<b[0] and a[1]<b[1] and a[2]<b[2] for a,b in zip(records,records[1:])), 'upload evidence order differs'

def upload_binding(job,full,read_step,run,attempt,engine,shard,checkout,product,aid,sha,attest_raw):
    freeze=policy_step(job,UPLOAD_FREEZE,'success')
    first=policy_step(job,UPLOAD_FIRST,'success') # recovered first is continue-on-error
    choice=policy_step(job,UPLOAD_CHOICE,'success')
    attest=policy_step(job,UPLOAD_ATTEST,'success')
    native=policy_step(job,NATIVE_STEP,'success')
    choices=[line for line in log_lines(full) if line.startswith('GUIDE_CROSS_UPLOAD_CHOICE ')]
    assert len(choices)==1
    m=UPLOAD_MARK.fullmatch(choices[0]);assert m
    r,a,e,s,h,p,frozen,mode,first_outcome=m.groups()
    assert (int(r),int(a),e,int(s),h,p)==(run,attempt,engine,shard,checkout,product)
    assert (mode,first_outcome) in {('initial','success'),('recovered','failure-empty')}
    recovery=policy_step(job,UPLOAD_RECOVERY,'success' if mode=='recovered' else 'skipped')
    assert native<freeze<first<choice<recovery<attest
    cbytes=read_step(job['id'],choice)
    assert isinstance(cbytes,bytes)
    assert [line for line in log_lines(cbytes) if line.startswith('GUIDE_CROSS_UPLOAD_CHOICE ')]==choices
    choice_record=upload_line(full,cbytes,choices[0],job,choice,mode,"choice")
    first_raw=read_step(job['id'],first)
    assert isinstance(first_raw,bytes)
    final=f'Artifact cross-{run}-{attempt}-{engine}-{shard}.zip successfully finalized. Artifact ID {aid}'
    if mode=='recovered':
        first_record=upload_line(full,first_raw,UPLOAD_ERROR,job,first,mode,"error")
        first_lines=log_lines(first_raw)
        assert [line for line in first_lines if '##[error]' in line]==[UPLOAD_ERROR]
        lo,hi=step_timestamp_window(job,first)
        errors=[]
        for line in raw_lines(full):
            m=LOG_TIMESTAMP.fullmatch(line)
            if '##[error]' not in line:continue
            assert m,'malformed full-log error timestamp'
            if lo<=timestamp_ns(m[1],m[2] or '')<=hi:errors.append(m[3])
        assert errors==[UPLOAD_ERROR],'unrelated first upload error in full log'
        assert not any(re.search(r'\bsuccessfully (?:finalized|uploaded|created)\b|\bartifact(?:-| )id[ :]+[0-9]+\b|\b(?:artifact(?:-| )digest|sha256 digest)(?: of uploaded artifact)?(?: is|:)?\s+[0-9a-f]{16,}\b',line,re.I) for line in first_lines),'ambiguous first upload'
        picked=read_step(job['id'],recovery)
        assert isinstance(picked,bytes)
    else:
        assert UPLOAD_ERROR not in log_lines(first_raw)
        picked=first_raw
    number=recovery if mode=='recovered' else first
    selected_record=upload_line(full,picked,final,job,number,mode,"final")
    assert [line for line in log_lines(picked) if 'successfully finalized' in line]==[final]
    assert [line for line in log_lines(full) if line.startswith(f'Artifact cross-{run}-{attempt}-{engine}-{shard}.zip successfully finalized.')]==[final]
    attestation=f'GUIDE_CROSS_ARTIFACT run={run} attempt={attempt} engine={engine} shard={shard} id={aid} sha256={sha}'
    attest_record=upload_line(full,attest_raw,attestation,job,attest,mode,"attest")
    if mode=='recovered':
        upload_order(first_record,choice_record,selected_record,attest_record)
    else:
        upload_order(selected_record,choice_record,attest_record)
    # Exact frozen bytes later compared with raw archive members, never inferred from upload console.
    return {'mode':mode,'frozen':frozen,'choice_sha256':hashlib.sha256(cbytes).hexdigest(),
            'first_sha256':hashlib.sha256(first_raw).hexdigest(),'selected_sha256':hashlib.sha256(picked).hexdigest()}

def successful_inventory(artifacts,run,heads,execution_attempt):
    required={f'cross-{run}-{execution_attempt[e,s]}-{e}-{s}' for e,s in MATRIX_KEYS}
    required.add(f'webkit-qualification-{run}-{execution_attempt["webkit",3]}')
    assert type(artifacts) is list and len(artifacts)==len(required)
    assert {a['name'] for a in artifacts}==required and len({a['id'] for a in artifacts})==len(required)
    for a in artifacts:
        assert a['workflow_run']['id']==run and a['workflow_run']['head_sha'] in heads and a['expired'] is False
        assert type(a['id']) is int and a['id']>0 and 0<a['size_in_bytes']<=LIMIT and re.fullmatch(r'sha256:[a-f0-9]{64}',a['digest'])
    return {a['name']:a['id'] for a in artifacts}

def aggregate(src,engine,checkout,artifact_sha,module,dest):
    context=run_context(src,checkout)
    run,n=int(context['run_id']),int(context['attempt'])
    assert n in (1,2),'only one setup-only contingency permitted'
    repo=os.environ['GITHUB_REPOSITORY']; assert re.fullmatch(r'[\w.-]+/[\w.-]+',repo)
    assert all(re.fullmatch(r'[a-f0-9]{40}',context[k]) for k in ('authored_head','base_sha','tree'))
    merge_parents(src,checkout,context)
    allowed_heads={context['authored_head'],checkout}
    prefix=f'/repos/{repo}/actions'
    summary=api(f'{prefix}/runs/{run}')
    assert summary['id']==run and summary['run_attempt']==n and summary['event']=='pull_request'
    assert summary['head_sha'] in allowed_heads
    assert summary['path'].split('@')[0]=='.github/workflows/guide-cross-browser.yml'
    attempts={i:pages(f'{prefix}/runs/{run}/attempts/{i}/jobs','jobs') for i in range(1,n+1)}
    latest_view=pages(f'{prefix}/runs/{run}/jobs?filter=latest','jobs')
    current_job=running_aggregate(attempts[n],latest_view,run,allowed_heads,n,engine)
    inventory=pages(f'{prefix}/runs/{run}/artifacts','artifacts')
    expected_execution_attempt=setup_recovery_policy(attempts,latest_view,run,allowed_heads,checkout,n,engine,
        lambda job_id:api(f'{prefix}/jobs/{job_id}/logs',binary=True),
        lambda job_id,step:api(f'{prefix}/jobs/{job_id}/steps/{step}/logs',binary=True),
        lambda:inventory)
    immutable_inventory=successful_inventory(inventory,run,allowed_heads,expected_execution_attempt)
    selected=latest_jobs(attempts,latest_view,run,allowed_heads,n)
    print(f'Current aggregate job witness: {engine} run={run} attempt={n} job={current_job}',flush=True)
    rows=extract(src/'tools/guide_cross_browser_commands.json')
    work=assigned(rows,engine)
    dirs=[]; attempts_by_shard={}; observed=[]; used=set()
    exe=executable_path(module,engine);toolchain=toolchain_proof(module,engine,exe)
    for shard in range(SHARD_COUNT):
        execution=resolve_execution(attempts,selected[(engine,shard)],run,allowed_heads,engine,shard,
            lambda job_id:api(f'{prefix}/jobs/{job_id}/logs',binary=True),
            lambda job_id,step:api(f'{prefix}/jobs/{job_id}/steps/{step}/logs',binary=True),(checkout,artifact_sha))
        number=execution['attempt']
        assert number==expected_execution_attempt[(engine,shard)],'unexpected actual native execution attempt'
        aid,sha=execution['artifact_id'],execution['artifact_sha256']
        assert aid not in used;used.add(aid)
        meta=api(f'{prefix}/artifacts/{aid}')
        check_artifact(meta,run,allowed_heads,number,engine,shard,aid,sha)
        assert immutable_inventory[meta['name']]==aid
        expected_names={'receipt.json','http.log',*(f'{i}.log' for i,_,_ in work[shard])}
        files=archive_files(api(f'{prefix}/artifacts/{aid}/zip',binary=True),sha,expected_names,meta['size_in_bytes'])
        assert execution['upload_bindings'] and all(binding['frozen']==names_and_digest(files) for binding in execution['upload_bindings'].values())
        folder=dest/str(shard);folder.mkdir(parents=True,exist_ok=False)
        for name,raw in files.items(): (folder/name).write_bytes(raw)
        rec=strict_json(files['receipt.json']);assert rec['shard']==shard
        assert set(files)=={'receipt.json','http.log',*(f"{o['line']}.log" for o in rec['commands'])}
        dirs.append(folder);observed.append(rec);attempts_by_shard[shard]=str(number)
        if engine=='webkit' and shard==3:
            # The mandatory executor already authenticated the exact full job
            # and copied retry metadata. Independently bind the supplemental
            # marker in every authenticated selected execution/wrapper.
            qid=qsha=None
            for attempt,jobid in execution['verified_job_ids_by_attempt'].items():
                job=next(j for j in attempts[int(attempt)] if j['id']==jobid)
                step=qualification_step(job)
                full=api(f'{prefix}/jobs/{jobid}/logs',binary=True)
                step_raw=api(f'{prefix}/jobs/{jobid}/steps/{step}/logs',binary=True)
                qid,qsha=qualification_attestation(full,step_raw,run,number,execution['full_job_sha256'],
                    None if qid is None else (qid,qsha))
            assert qid not in used;used.add(qid)
            qm=api(f'{prefix}/artifacts/{qid}')
            check_artifact(qm,run,allowed_heads,number,engine,shard,qid,qsha,qualification=True)
            assert immutable_inventory[qm['name']]==qid
            qfiles=archive_files(api(f'{prefix}/artifacts/{qid}/zip',binary=True),qsha,QUALIFICATION_NAMES,qm['size_in_bytes'],qualification=True)
            verify_qualification(strict_json(qfiles['receipt.json']),qfiles,{**context,'attempt':str(number)},checkout,artifact_sha,rows,exe,toolchain,hashlib.sha256((src/'tools/check_class_bookmark_planner_back_browser.cjs').read_bytes()).hexdigest())
            print(f'ATTEST separate WebKit qualification artifact {qid} sha256={qsha}; five repetitions, mapped library verified',flush=True)
        print(f'ATTEST {engine} shard={shard} execution_identity={json.dumps(execution,sort_keys=True,separators=(",",":"))}',flush=True)
    # A concurrent/stale attempt or new failed run must not be hidden by
    # artifacts downloaded earlier in this aggregate.
    end=api(f'{prefix}/runs/{run}')
    assert end['id']==run and end['run_attempt']==n and end['head_sha']==summary['head_sha'] and end['path']==summary['path']
    latest_after=pages(f'{prefix}/runs/{run}/jobs?filter=latest','jobs')
    assert selected==latest_jobs(attempts,latest_after,run,allowed_heads,n)
    assert running_aggregate(attempts[n],latest_after,run,allowed_heads,n,engine)==current_job
    exe=executable_path(module,engine)
    count=verify(observed,rows,engine,checkout,artifact_sha,exe,dirs,
        hashlib.sha256(Path(exe).read_bytes()).hexdigest(),context,expected_attempts=attempts_by_shard,expected_toolchain=toolchain)
    assert count==ENGINES[engine]
    print(f'Exact aggregate: {engine} {count} commands; selected attempts {attempts_by_shard}')

def upload_proof():
    def reject(fn):
        try:fn()
        except AssertionError:return
        raise AssertionError('upload model accepted invalid evidence')
    h='a'*40;p='b'*64;aid=77;run=99;attempt=1;engine='webkit';shard=0
    files={'receipt.json':b'{}','http.log':b'h','1.log':b'raw'}
    f=names_and_digest(files)
    assert f==names_and_digest(dict(reversed(list(files.items()))))
    assert f!=names_and_digest({**files,'1.log':b'changed'})
    for bad in ({'receipt.json':b'{}'},{**files,'../bad':b'evil'},{**files,'1.log':'text'}):
        reject(lambda x=bad:names_and_digest(x))
    good='c'*64
    assert classify('success','77',good)==('initial','success')
    assert classify('failure','','')==('recovered','failure-empty')
    for row in [('failure','77',''),('failure','',good),('failure','77',good),('success','',''),('success','0',good),('success','77','bad'),('skipped','',''),('cancelled','',''),('unknown','','')]:
        reject(lambda r=row:classify(*r))
    for kwargs in ({'native':'failure'},{'freeze':'failure'},{'cancelled':True}):
        reject(lambda k=kwargs:classify('failure','','',**k))
    t='2027-01-01T07:26:00Z';end='2027-01-01T07:26:06Z'
    attestation=f'GUIDE_CROSS_ARTIFACT run={run} attempt={attempt} engine={engine} shard={shard} id={aid} sha256={good}'
    final=f'Artifact cross-{run}-{attempt}-{engine}-{shard}.zip successfully finalized. Artifact ID {aid}'
    def line(x,step=3):return (f'2027-01-01T07:26:{step:02d}.0292267Z '+x+'\n').encode()
    def scenario(mode):
        recovered=mode=='recovered'
        mark=f'GUIDE_CROSS_UPLOAD_CHOICE run={run} attempt={attempt} engine={engine} shard={shard} head={h} product={p} frozen={f} mode={mode} first='+('failure-empty' if recovered else 'success')
        names=[NATIVE_STEP,UPLOAD_FREEZE,UPLOAD_FIRST,UPLOAD_CHOICE,UPLOAD_RECOVERY,UPLOAD_ATTEST]
        job={'id':100,'started_at':t,'completed_at':end,'steps':[{'name':name,'number':i+1,'status':'completed','conclusion':'skipped' if name==UPLOAD_RECOVERY and not recovered else 'success','started_at':f'2027-01-01T07:26:{i+1:02d}Z','completed_at':f'2027-01-01T07:26:{i+1:02d}Z'}for i,name in enumerate(names)]}
        scoped={3:line(UPLOAD_ERROR if recovered else final),4:line(mark,4)}
        if recovered:scoped[5]=line(final,5)
        scoped[6]=line(attestation,6)
        full=b''.join(scoped.values())
        return job,full,scoped
    def admit(job,full,scoped,expected_attempt=attempt,wanted=aid):
        return upload_binding(job,full,lambda jid,n:scoped[n],run,expected_attempt,engine,shard,h,p,wanted,good,scoped[6])
    for mode in ('initial','recovered'):
        job,full,scoped=scenario(mode)
        assert admit(job,full,scoped)['mode']==mode and admit(job,full,scoped)['frozen']==f
        reject(lambda:admit(job,full,scoped,expected_attempt=2))
        reject(lambda:admit(job,full,scoped,wanted=999))
        for wrong in ('failure','cancelled','skipped'):
            bad=copy.deepcopy(job);bad['steps'][0]['conclusion']=wrong
            reject(lambda:admit(bad,full,scoped))
        bad=copy.deepcopy(job);bad['steps'][4]['conclusion']='skipped' if mode=='recovered' else 'success'
        reject(lambda:admit(bad,full,scoped))
        reject(lambda:admit(job,full+scoped[4],scoped))
        reject(lambda:admit(job,full,{**scoped,4:scoped[4].replace(h.encode(),b'd'*40)}))
        reject(lambda:admit(job,full.replace(p.encode(),b'd'*64),scoped))
        reject(lambda:admit(job,full,{**scoped,3:scoped[3]+line(final)}))
        if mode=='recovered':
            # A different structured error may trigger the bounded local upload,
            # but is not an attested release qualification.
            unsupported={**scoped,3:line(UPLOAD_ERROR.replace('ENOTFOUND','ECONNRESET'))}
            reject(lambda:admit(job,b''.join(unsupported.values()),unsupported))
            partial={**scoped,3:scoped[3]+line('Artifact ID 123')}
            reject(lambda:admit(job,b''.join(partial.values()),partial))
            reject(lambda:admit(job,full,{**scoped,5:line(final.replace('77','78'),5)}))
            # Exact prior reviewer counterexamples: independent scope timestamp,
            # unrelated error alongside ENOTFOUND, and reversed full chronology.
            shifted={**scoped,3:scoped[3].replace(b'.0292267Z',b'.0392267Z')}
            reject(lambda:admit(job,full,shifted))
            quota={**scoped,3:scoped[3]+line('##[error]Quota exceeded',3)}
            reject(lambda:admit(job,b''.join(quota.values()),quota))
            reject(lambda:admit(job,b''.join(reversed(list(scoped.values()))),scoped))
            reject(lambda:admit(job,full,{**scoped,6:scoped[6].replace(b'.0292267Z',b'.0292268Z')}))
        else:
            reject(lambda:admit(job,b''.join(reversed(list(scoped.values()))),scoped))
    # Initial success can prove exact markers in independently serialized
    # full/scoped step logs, but still rejects wrong windows and chronology.
    job,full,scoped=scenario('initial')
    independent={**scoped,3:scoped[3].replace(b'.0292267Z',b'.8000000Z'),
                 4:scoped[4].replace(b'.0292267Z',b'.0000001Z'),
                 6:scoped[6].replace(b'.0292267Z',b'.9999999Z')}
    assert admit(job,full,independent)['mode']=='initial'
    for i,bad_stamp in ((3,b'02.0292267Z'),(4,b'05.0292267Z'),(6,b'05.0292267Z')):
        old_stamp=f'{i:02d}.0292267Z'.encode()
        reject(lambda:admit(job,full,{**scoped,i:scoped[i].replace(old_stamp,bad_stamp)}))
        reject(lambda:admit(job,full.replace(old_stamp,bad_stamp),scoped))
    reject(lambda:admit(job,full,{**scoped,3:scoped[4],4:scoped[3]}))
    reject(lambda:admit(job,full,{**scoped,4:scoped[4]+scoped[4]}))
    # Overlapping API second buckets do not waive chronology of either stream.
    overlap=copy.deepcopy(job)
    overlap['steps'][2]['completed_at']='2027-01-01T07:26:04Z'
    reverse_scoped={**scoped,3:scoped[3].replace(b'03.0292267Z',b'04.9000000Z')}
    reject(lambda:admit(overlap,full,reverse_scoped))
    reverse_full=full.replace(b'03.0292267Z',b'04.9000000Z')
    reject(lambda:admit(overlap,reverse_full,scoped))
    # Recovered branch retains exact equality for every marker, even if
    # changed nanoseconds would be in the same authenticated step window.
    job,full,scoped=scenario('recovered')
    for i in (3,4,5,6):
        reject(lambda:admit(job,full,{**scoped,i:scoped[i].replace(b'.0292267Z',b'.0292268Z')}))
    mapping={key:1 for key in MATRIX_KEYS}
    required={f'cross-{run}-1-{e}-{s}' for e,s in MATRIX_KEYS}|{f'webkit-qualification-{run}-1'}
    inventory=[{'name':name,'id':i+1,'expired':False,'size_in_bytes':1,'digest':'sha256:'+good,'workflow_run':{'id':run,'head_sha':h}}for i,name in enumerate(sorted(required))]
    assert set(successful_inventory(inventory,run,{h},mapping))==required
    reject(lambda:successful_inventory(inventory+[inventory[0]],run,{h},mapping))
    reject(lambda:successful_inventory(inventory[:-1],run,{h},mapping))
    reject(lambda:successful_inventory([{**inventory[0],'id':inventory[1]['id']},*inventory[1:]],run,{h},mapping))
    print('STATIC upload-only proof: frozen content, primary/recovery, exact ENOTFOUND first, partial/unknown/cancel/old attempt/duplicate evidence rejected.')

def proof():
    # Selection and immutable archive/marker proofs only; runner's existing
    # corrupt command/native launch/log/checkout/artifact/manifest proof remains.
    engines=list(ENGINES);head='a'*40;sha='b'*64; run=17
    j=lambda e,i,aid,attempt=1,conclusion='success':dict(name=f'Cross shard ({e}, shard {i})',id=aid,run_id=run,head_sha=head,run_attempt=attempt,status='completed',conclusion=conclusion)
    base=[j(e,i,10+4*k+i) for k,e in enumerate(engines) for i in range(4)]
    first=copy.deepcopy(base);first[1]['conclusion']='failure'
    newer=j(engines[0],1,51,2);good={1:first,2:[newer]}
    current=copy.deepcopy(base);current[1]=newer
    assert latest_jobs(good,current,run,{head},2)[(engines[0],1)][0]==2
    assert latest_jobs(good,current,run,{head},2)[(engines[1],0)][0]==1
    def rejected(fn):
        try:fn()
        except (AssertionError,KeyError,ValueError,zipfile.BadZipFile):return
        raise AssertionError('hostile input accepted')
    # Exact tuple identity still accepted; only the narrowly proven precise
    # full/step setup witness skew may qualify, never rounding or foreign data.
    import contextlib
    tf=f'GUIDE_CROSS_SETUP_BEGIN run={run} attempt=1 engine=webkit shard=2 head={head} pin=1.64.1'
    tt=SETUP_TIMEOUT_LINE
    full_ts=(f'2026-12-24T00:00:01.123Z {tf}\n'
             f'2026-12-24T00:15:01.456Z {tt}\n').encode()
    window=(api_timestamp('2026-12-24T00:00:01Z'),
            api_timestamp('2026-12-24T00:15:01Z')+NANOSECOND-1)
    expected=(timestamp_ns('2026-12-24T00:00:01','.123'),
              timestamp_ns('2026-12-24T00:15:01','.456'))
    assert bounded_timestamp_pair(full_ts,full_ts,tf,tt,window)==expected
    for changed in (full_ts.replace(b'.123Z',b'.123000000Z'),
                    full_ts.replace(b'.123Z',b'.124Z'),
                    full_ts.replace(b'.456Z',b'.455Z')):
        captured=io.StringIO()
        with contextlib.redirect_stdout(captured):
            try:
                bounded_timestamp_pair(full_ts,changed,tf,tt,window)
            except AssertionError as exc:
                assert str(exc)=='full/step marker timestamps differ'
            else:raise AssertionError('mismatched timestamp accepted')
        prefix='GUIDE_CROSS_SETUP_TIMESTAMP_MISMATCH '
        lines=captured.getvalue().splitlines()
        assert len(lines)==1 and lines[0].startswith(prefix)
        data=strict_json(lines[0][len(prefix):].encode())
        assert data=={
            'full_first':list(exact_timestamped_line(full_ts,tf)),
            'full_second':list(exact_timestamped_line(full_ts,tt)),
            'step_first':list(exact_timestamped_line(changed,tf)),
            'step_second':list(exact_timestamped_line(changed,tt)),
            'window_start_ns':window[0],'window_end_ns':window[1],
            'first_skew_ns':exact_timestamped_line(full_ts,tf)[1]-exact_timestamped_line(changed,tf)[1],
            'second_skew_ns':exact_timestamped_line(full_ts,tt)[1]-exact_timestamped_line(changed,tt)[1],
            'cap_ns':SETUP_MARKER_SKEW_NS,'timeout_tail_cap_ns':SETUP_TIMEOUT_TAIL_SKEW_NS,
            'timeout_tail_extended':False,'pair_match':False,
            'full_sha256':hashlib.sha256(full_ts).hexdigest(),
            'step_sha256':hashlib.sha256(changed).hexdigest()}
    # No parsed witness => no diagnostics claiming a pair; still reject.
    for changed in (full_ts.splitlines(keepends=True)[0],
                    full_ts+full_ts.splitlines(keepends=True)[1],
                    full_ts.replace(b'run=17 ',b'run=18 '),
                    full_ts.replace(b'attempt=1 ',b'attempt=2 '),
                    full_ts.replace(b'engine=webkit ',b'engine=firefox '),
                    full_ts.replace(b'shard=2 ',b'shard=3 '),
                    full_ts.replace(head.encode(),b'c'*40),
                    full_ts.replace(b'pin=1.64.1',b'pin=1.62.1')):
        captured=io.StringIO()
        with contextlib.redirect_stdout(captured):
            rejected(lambda c=changed:bounded_timestamp_pair(full_ts,c,tf,tt,window))
        assert not captured.getvalue()
    reversed_ts=b''.join(reversed(full_ts.splitlines(keepends=True)))
    rejected(lambda:bounded_timestamp_pair(reversed_ts,reversed_ts,tf,tt,window))
    rejected(lambda:bounded_timestamp_pair(full_ts,full_ts,tf,tt,
        (window[0]+NANOSECOND,window[1])))
    # Exact retained V6 timing strings as a pure future-policy case, not a
    # historical release receipt or retrospective authorization.
    def ts_pair(first_stamp,second_stamp,first=tf,second=tt):
        return f'{first_stamp} {first}\n{second_stamp} {second}\n'.encode()
    real_full=ts_pair('2026-12-30T23:18:49.8841639Z','2026-12-30T23:34:02.3803040Z')
    real_step=ts_pair('2026-12-30T23:18:49.8841627Z','2026-12-30T23:34:02.3803021Z')
    real_window=(api_timestamp('2026-12-30T23:18:49Z'),api_timestamp('2026-12-30T23:34:02Z')+NANOSECOND-1)
    captured=io.StringIO()
    with contextlib.redirect_stdout(captured):
        conservative=bounded_timestamp_pair(real_full,real_step,tf,tt,real_window)
        setup_timeout_bounds(*conservative,real_window)
    assert conservative==(exact_timestamped_line(real_full,tf)[1],exact_timestamped_line(real_step,tt)[1])
    actual_diag=strict_json(captured.getvalue().split(' ',1)[1].encode())
    assert actual_diag['first_skew_ns']==1200 and actual_diag['second_skew_ns']==1900
    assert actual_diag['cap_ns']==2000 and actual_diag['pair_match'] is True
    assert actual_diag['full_first'][0]=='2026-12-30T23:18:49.8841639Z'
    assert actual_diag['step_second'][0]=='2026-12-30T23:34:02.3803021Z'
    # The exact retained #643 V4 timing pair is a synthetic future-policy
    # witness only. It neither changes historical parent markers nor grants
    # authorization to rerun that attempt. Payload remains model run/scope.
    v4_full=ts_pair('2027-01-01T01:56:13.2898573Z','2027-01-01T02:11:25.7925685Z')
    v4_step=ts_pair('2027-01-01T01:56:13.2898555Z','2027-01-01T02:11:25.7925625Z')
    v4_window=(api_timestamp('2027-01-01T01:56:13Z'),api_timestamp('2027-01-01T02:11:25Z')+NANOSECOND-1)
    with contextlib.redirect_stdout(io.StringIO()) as v4_diag:
        v4_pair=bounded_timestamp_pair(v4_full,v4_step,tf,tt,v4_window)
        setup_timeout_bounds(*v4_pair,v4_window)
    v4_data=strict_json(v4_diag.getvalue().split(' ',1)[1].encode())
    assert (v4_data['first_skew_ns'],v4_data['second_skew_ns'])==(1800,6000)
    assert v4_data['cap_ns']==2000 and v4_data['timeout_tail_cap_ns']==6000
    assert v4_data['timeout_tail_extended'] is True and v4_data['pair_match'] is True
    assert v4_pair==(exact_timestamped_line(v4_full,tf)[1],exact_timestamped_line(v4_step,tt)[1])
    with contextlib.redirect_stdout(io.StringIO()):
        # Strictly above the measured cap, reverse >2us, insufficient
        # precision, and >2us BEGIN are still rejected. No cross-second
        # extension (the old 2001ns crossing tests below stay red).
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step.replace(b'.7925625Z',b'.792562499Z'),tf,tt,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_step,v4_full,tf,tt,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step.replace(b'.7925625Z',b'.792564Z'),tf,tt,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step.replace(b'.2898555Z',b'.289855299Z'),tf,tt,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step.replace(b'run=17 ',b'run=18 '),tf,tt,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step+v4_step.splitlines(keepends=True)[1],tf,tt,v4_window))
        existing_parent=f'GUIDE_CROSS_SETUP_TIMEOUT_PARENT run={run} attempt=1 aggregate=webkit engine=webkit shard=2 job=99 head={head} raw_sha256={sha} step_sha256={sha}'
        parent_full=v4_full.replace(tf.encode(),existing_parent.encode()).replace(tt.encode(),SETUP_PARENT_ERROR.encode())
        parent_step=v4_step.replace(tf.encode(),existing_parent.encode()).replace(tt.encode(),SETUP_PARENT_ERROR.encode())
        rejected(lambda:bounded_timestamp_pair(parent_full,parent_step,existing_parent,SETUP_PARENT_ERROR,v4_window))
        rejected(lambda:bounded_timestamp_pair(v4_full,v4_step,tf,tt,(v4_window[0],exact_timestamped_line(v4_full,tt)[1]-1)))
    # 2us inclusive, crossing a millisecond/second boundary without rounding.
    # The precise old low-fraction mismatch cases above still reject unchanged.
    edge_full=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:15:02.000000000Z')
    edge_step=ts_pair('2026-12-24T00:00:01.000002000Z','2026-12-24T00:15:01.999998000Z')
    edge_window=(api_timestamp('2026-12-24T00:00:01Z'),api_timestamp('2026-12-24T00:15:02Z')+NANOSECOND-1)
    with contextlib.redirect_stdout(io.StringIO()):
        pair=bounded_timestamp_pair(edge_full,edge_step,tf,tt,edge_window)
        setup_timeout_bounds(*pair,edge_window)
        rejected(lambda:bounded_timestamp_pair(edge_full,edge_step.replace(b'.000002000Z',b'.000002001Z'),tf,tt,edge_window))
        rejected(lambda:bounded_timestamp_pair(edge_full,edge_step.replace(b'.999998000Z',b'.999997999Z'),tf,tt,edge_window))
        # A stream on either side of the exact API window is independently red,
        # even when the other stream is inside and the difference is 1ns.
        rejected(lambda:bounded_timestamp_pair(edge_full,edge_full.replace(b'00:00:01.000000000Z',b'00:00:00.999999999Z'),tf,tt,edge_window))
        rejected(lambda:bounded_timestamp_pair(edge_full,edge_step,tf,tt,(edge_window[0]+1,edge_window[1])))
        rejected(lambda:bounded_timestamp_pair(edge_full,edge_step,tf,tt,(edge_window[0],exact_timestamped_line(edge_full,tt)[1]-1)))
        # Conservative latest BEGIN >30s and earliest timeout <900s cannot
        # be hidden by the other stream. Independently require full >=900s
        # from latest BEGIN, even if the API start itself was >900s ago.
        lo=edge_window[0]
        rejected(lambda:setup_timeout_bounds(lo+30*NANOSECOND+1,lo+940*NANOSECOND,edge_window))
        rejected(lambda:setup_timeout_bounds(lo,lo+900*NANOSECOND-1,edge_window))
        begin_at_limit=ts_pair('2026-12-24T00:00:31.000000000Z','2026-12-24T00:15:32.000000000Z')
        begin_strand_late=ts_pair('2026-12-24T00:00:31.000000001Z','2026-12-24T00:15:32.000000000Z')
        wide_window=(lo,api_timestamp('2026-12-24T00:15:32Z')+NANOSECOND-1)
        rejected(lambda:setup_timeout_bounds(*bounded_timestamp_pair(begin_at_limit,begin_strand_late,tf,tt,wide_window),wide_window))
        timeout_at_limit=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:15:01.000000000Z')
        timeout_strand_early=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:15:00.999999999Z')
        rejected(lambda:setup_timeout_bounds(*bounded_timestamp_pair(timeout_at_limit,timeout_strand_early,tf,tt,edge_window),edge_window))
        short_full=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:15:01.000000000Z')
        short_step=ts_pair('2026-12-24T00:00:01.000000001Z','2026-12-24T00:15:01.000000000Z')
        rejected(lambda:setup_timeout_bounds(*bounded_timestamp_pair(short_full,short_step,tf,tt,edge_window),edge_window))
        # Parent marker/error uses only the same exact authenticated purpose
        # and strict nonoverlap, not the install-duration requirement.
        parent=f'GUIDE_CROSS_SETUP_TIMEOUT_PARENT run={run} attempt=1 aggregate=webkit engine=webkit shard=2 job=99 head={head} raw_sha256={sha} step_sha256={sha}'
        pf=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:00:01.100000000Z',parent,SETUP_PARENT_ERROR)
        ps=ts_pair('2026-12-24T00:00:01.000000100Z','2026-12-24T00:00:01.099999900Z',parent,SETUP_PARENT_ERROR)
        assert bounded_timestamp_pair(pf,ps,parent,SETUP_PARENT_ERROR,edge_window)[1]>edge_window[0]
        of=ts_pair('2026-12-24T00:00:01.000000000Z','2026-12-24T00:00:01.000001000Z',parent,SETUP_PARENT_ERROR)
        overlap_step=ts_pair('2026-12-24T00:00:01.000001500Z','2026-12-24T00:00:01.000002000Z',parent,SETUP_PARENT_ERROR)
        rejected(lambda:bounded_timestamp_pair(of,overlap_step,parent,SETUP_PARENT_ERROR,edge_window))
        rejected(lambda:bounded_timestamp_pair(pf,ps,'arbitrary marker',SETUP_PARENT_ERROR,edge_window))
        for malformed in (edge_full.replace(b'.000000000Z',b'.0000000000Z',1),
                          edge_full.replace(b'2026-12-24T00:00:01.000000000Z ',b'',1),
                          edge_full+edge_full.splitlines(keepends=True)[0],
                          b''.join(reversed(edge_full.splitlines(keepends=True)))):
            rejected(lambda m=malformed:bounded_timestamp_pair(edge_full,m,tf,tt,edge_window))
    # Exercise the complete existing production policy with exact synthetic
    # authenticated endpoint functions; no network, replay authorization, or
    # weakening of original native/receipt/attempt identity.
    bad_key=('webkit',2)
    api_begin='2026-12-30T23:18:49Z';api_end='2026-12-30T23:34:02Z'
    def policy_model_step(name,i,conclusion='success'):
        return {'name':name,'number':i,'status':'completed','conclusion':conclusion,
                'started_at':api_begin,'completed_at':api_end}
    pre_names=('Check out exact PR merge candidate','Set up Python','Set up Node.js',
               'Build a fresh Pages artifact and verify exact command partition')
    setup_steps=[policy_model_step(name,i+1) for i,name in enumerate(pre_names)]
    setup_steps+=[policy_model_step(SETUP_STEP,5,'failure'),policy_model_step(NATIVE_STEP,6,'skipped')]
    setup_steps+=[policy_model_step(name,i+7,'skipped') for i,name in enumerate((*RECEIPT_STEPS,*QUALIFICATION_STEPS))]
    orig_bad=next(job for job in base if matrix_job_key(job)==bad_key)
    bad_job={**orig_bad,'conclusion':'failure','runner_id':81,'runner_name':'original runner',
             'started_at':'2026-12-30T23:18:40Z','completed_at':'2026-12-30T23:34:03Z','steps':setup_steps}
    def bad_full(job_id):assert job_id==bad_job['id'];return real_full
    def bad_step(job_id,number):assert (job_id,number)==(bad_job['id'],5);return real_step
    with contextlib.redirect_stdout(io.StringIO()):
        proof_witness=setup_timeout_witness(bad_job,bad_key,run,head,bad_full,bad_step)
        assert proof_witness=={'job':bad_job['id'],'full_sha256':hashlib.sha256(real_full).hexdigest(),
                               'step_sha256':hashlib.sha256(real_step).hexdigest()}
        for forbidden in (b'GUIDE_CROSS_SETUP_COMPLETE unexpected',
                          b'GUIDE_CROSS_SETUP_SLOW unexpected',
                          b'GUIDE_CROSS_ARTIFACT unexpected',
                          b'GUIDE_WEBKIT_QUALIFICATION_ARTIFACT unexpected',
                          b'START webkit shard=2 unexpected',b'pw:browser <launching> unexpected'):
            rejected(lambda line=forbidden:setup_timeout_witness(bad_job,bad_key,run,head,
                lambda _:real_full+line+b'\n',bad_step))
        native_red=[{**s,'conclusion':'failure'} if s['name']==NATIVE_STEP else s for s in setup_steps]
        rejected(lambda:setup_timeout_witness({**bad_job,'steps':native_red},bad_key,run,head,bad_full,bad_step))
        duplicate_step=setup_steps+[setup_steps[-1]]
        rejected(lambda:setup_timeout_witness({**bad_job,'steps':duplicate_step},bad_key,run,head,bad_full,bad_step))
    initial=[bad_job if matrix_job_key(job)==bad_key else job for job in base]
    def model_artifacts(attempt):
        names={f'cross-{run}-{2 if key==bad_key else 1}-{key[0]}-{key[1]}'
               for key in MATRIX_KEYS if key!=bad_key or attempt==2}
        names.add(f'webkit-qualification-{run}-1')
        return [dict(id=i+200,name=name,expired=False,size_in_bytes=1,digest='sha256:'+sha,
                     workflow_run=dict(id=run,head_sha=head)) for i,name in enumerate(sorted(names))]
    exact_setup_inventory(model_artifacts(1),run,{head},bad_key,1)
    rejected(lambda:exact_setup_inventory(model_artifacts(2),run,{head},bad_key,1))
    # Integrate the prospective tail rule into the complete attempt1 policy
    # with the original model job ID/run/head and corrected authenticated
    # API-window fixture. Both synthetic parents still must return typed RED.
    v4_steps=[{**s,'started_at':'2027-01-01T01:56:13Z','completed_at':'2027-01-01T02:11:25Z'}
              for s in setup_steps]
    v4_bad={**bad_job,'started_at':'2027-01-01T01:56:00Z',
            'completed_at':'2027-01-01T02:11:26Z','steps':v4_steps}
    v4_initial=[v4_bad if matrix_job_key(job)==bad_key else job for job in base]
    def v4_read_job(job_id):
        assert job_id==v4_bad['id'];return v4_full
    def v4_read_step(job_id,number):
        assert (job_id,number)==(v4_bad['id'],5);return v4_step
    with contextlib.redirect_stdout(io.StringIO()):
        v4_witness=setup_timeout_witness(v4_bad,bad_key,run,head,v4_read_job,v4_read_step)
    assert v4_witness=={'job':v4_bad['id'],'full_sha256':hashlib.sha256(v4_full).hexdigest(),
                        'step_sha256':hashlib.sha256(v4_step).hexdigest()}
    for engine in ENGINES:
        with contextlib.redirect_stdout(io.StringIO()) as v4_out:
            try:setup_recovery_policy({1:v4_initial},v4_initial,run,{head},head,1,engine,
                v4_read_job,v4_read_step,lambda:model_artifacts(1))
            except RuntimeError as exc:assert str(exc)=='verified setup-only platform timeout; native coverage incomplete'
            else:raise AssertionError('future missing native obtained release credit')
        assert setup_parent_marker(engine,bad_key,run,head,v4_witness) in v4_out.getvalue().splitlines()
    old_parents=[];full_parent={};step_parent={}
    for i,engine in enumerate(ENGINES):
        parent_job=dict(name=f'Smoke ({engine})',id=300+i,run_id=run,head_sha=head,run_attempt=1,
                        status='completed',conclusion='failure',started_at=api_begin,completed_at=api_end,
                        steps=[policy_model_step(n,k+1) for k,n in enumerate(('Check out exact PR merge candidate','Set up Python','Set up Node.js',
                               'Independently rebuild exact Pages artifact for receipt verification','Install independent pinned executable for attestation'))]
                        +[policy_model_step(AGGREGATE_STEP,6,'failure')])
        parent_marker=setup_parent_marker(engine,bad_key,run,head,proof_witness)
        full_parent[parent_job['id']]=ts_pair('2026-12-30T23:34:01.0000000Z','2026-12-30T23:34:01.4000000Z',parent_marker,SETUP_PARENT_ERROR)
        step_parent[parent_job['id']]=ts_pair('2026-12-30T23:34:01.0000001Z','2026-12-30T23:34:01.3999999Z',parent_marker,SETUP_PARENT_ERROR)
        old_parents.append(parent_job)
    def policy_full(job_id):
        return bad_full(job_id) if job_id==bad_job['id'] else full_parent[job_id]
    def policy_step_raw(job_id,number):
        if job_id==bad_job['id']:return bad_step(job_id,number)
        assert number==6;return step_parent[job_id]
    first_jobs=initial+old_parents
    with contextlib.redirect_stdout(io.StringIO()) as first_out:
        try:setup_recovery_policy({1:first_jobs},first_jobs,run,{head},head,1,'webkit',policy_full,policy_step_raw,lambda:model_artifacts(1))
        except RuntimeError as exc:assert str(exc)=='verified setup-only platform timeout; native coverage incomplete'
        else:raise AssertionError('original failed setup obtained release credit')
    assert setup_parent_marker('webkit',bad_key,run,head,proof_witness) in first_out.getvalue().splitlines()
    second=[{**job,'id':job['id']+400,'run_attempt':2,'conclusion':'success'} for job in initial]
    for job in second:
        if matrix_job_key(job)==bad_key:
            job.update(runner_id=82,runner_name='fresh runner',created_at='2026-12-30T23:34:04Z',started_at='2026-12-30T23:34:05Z')
    second_parents=[{**job,'id':job['id']+400,'run_attempt':2,'status':'in_progress','conclusion':None,
                     'created_at':'2026-12-30T23:34:04Z'} for job in old_parents]
    second_jobs=second+second_parents
    with contextlib.redirect_stdout(io.StringIO()):
        expected_attempts=setup_recovery_policy({1:first_jobs,2:second_jobs},second_jobs,run,{head},head,2,'webkit',policy_full,policy_step_raw,lambda:model_artifacts(2))
        assert expected_attempts=={key:2 if key==bad_key else 1 for key in MATRIX_KEYS}
        rejected(lambda:setup_recovery_policy({1:first_jobs,2:second_jobs},second_jobs,run,{head},head,3,'webkit',policy_full,policy_step_raw,lambda:model_artifacts(2)))
        twice_red=[{**job,'conclusion':'failure'} if matrix_job_key(job)==('firefox',0) else job for job in first_jobs]
        rejected(lambda:setup_recovery_policy({1:twice_red},twice_red,run,{head},head,1,'webkit',policy_full,policy_step_raw,lambda:model_artifacts(1)))
        stale=[{**job,'runner_id':81,'runner_name':'original runner'} if matrix_job_key(job)==bad_key else job for job in second_jobs]
        rejected(lambda:setup_recovery_policy({1:first_jobs,2:stale},stale,run,{head},head,2,'webkit',policy_full,policy_step_raw,lambda:model_artifacts(2)))
        # Missing/incorrect parent witness remains red even when setup probe
        # is valid and all current wrapper metadata looks successful.
        rejected(lambda:setup_recovery_policy({1:first_jobs,2:second_jobs},second_jobs,run,{head},head,2,'webkit',
            lambda job_id:policy_full(job_id).replace(b'verified setup-only platform timeout',b'unrelated failure') if job_id in full_parent else policy_full(job_id),
            policy_step_raw,lambda:model_artifacts(2)))
    for bad in (
        {1:first,2:[]}, {1:first,2:[newer,newer]},
        {1:first,2:[{**newer,'run_id':run+1}]},
        {1:first,2:[{**newer,'head_sha':'c'*40}]},
        {1:first,2:[{**newer,'run_attempt':1}]},
        {1:first,2:[{k:v for k,v in newer.items() if k!='run_attempt'}]},
        {1:first,2:[{**newer,'name':f'Cross shard ({engines[0]}, shard 4)'}]},
        {1:first[1:],2:[{**newer,'id':53,'name':first[0]['name']},newer]},
        {1:first,2:[{**newer,'status':'in_progress'}]},
        {1:first,2:[{**newer,'conclusion':'cancelled'}]},
        {1:first[1:],2:[newer]}, # missing shard zero
        {1:first,2:[newer],3:[j(engines[1],0,52,3,'failure')]},
    ): rejected(lambda b=bad:latest_jobs(b,current,run,{head},max(b)))
    # Independently fetched filter=latest must match every selected job exactly.
    for bad_view in (
        current[:-1], current+[current[0]],
        [*current[:1],{**current[1],'id':99},*current[2:]],
        [*current[:1],{**current[1],'run_attempt':1},*current[2:]],
        [*current[:1],{**current[1],'run_id':run+1},*current[2:]],
        [*current[:1],{**current[1],'head_sha':'c'*40},*current[2:]],
        [*current[:1],{**current[1],'status':'in_progress'},*current[2:]],
        [*current[:1],{**current[1],'conclusion':'failure'},*current[2:]],
        [*current[:1],{**current[1],'name':'Cross shard (firefox, shard 4)'},*current[2:]],
        [*current[:1],{k:v for k,v in current[1].items() if k!='run_attempt'},*current[2:]],
        [*current[:1],{**current[1],'id':current[0]['id']},*current[2:]],
    ): rejected(lambda b=bad_view:latest_jobs(good,b,run,{head},2))
    # Even if historical enumeration missed a later red rerun, filter=latest blocks it.
    late_red=j(engines[1],0,52,3,'failure')
    red_view=current.copy();red_view[4]=late_red
    rejected(lambda:latest_jobs({**good,3:[]},red_view,run,{head},3))
    rejected(lambda:latest_jobs({**good,3:[late_red]},red_view,run,{head},3))
    smoke=dict(name=f'Smoke ({engines[0]})',id=90,run_id=run,head_sha=head,run_attempt=2,status='in_progress',conclusion=None)
    assert running_aggregate([smoke],current+[smoke],run,{head},2,engines[0])==90
    # Positive aggregate-only retry: all eight native jobs retained, and a
    # genuine current aggregate is executing (not a stale successful check).
    aggregate_only={1:base,2:[smoke]}
    assert len(latest_jobs(aggregate_only,base+[smoke],run,{head},2))==8
    assert running_aggregate(aggregate_only[2],base+[smoke],run,{head},2,engines[0])==90
    for attempt_rows,latest_rows in (
        ([],current+[smoke]),([smoke],current),([smoke,smoke],current+[smoke]),
        ([{**smoke,'run_attempt':1}],current+[smoke]),
        ([{**smoke,'status':'completed','conclusion':'success'}],current+[smoke]),
        ([smoke],current+[{**smoke,'id':91}]),
        ([{k:v for k,v in smoke.items() if k!='run_attempt'}],current+[smoke]),
    ):rejected(lambda a=attempt_rows,l=latest_rows:running_aggregate(a,l,run,{head},2,engines[0]))
    step=lambda name,n:dict(name=name,number=n,status='completed',conclusion='success')
    upload=step('Upload complete or failed shard evidence',8)
    attest=step('Attest immutable receipt upload in job log',9)
    assert attestation_step({'steps':[upload,attest]})==9
    for steps in ([upload],[attest],[upload,attest,attest],[upload,{**attest,'conclusion':'failure'}],[upload,{**attest,'number':7}]):
        rejected(lambda ss=steps:attestation_step({'steps':ss}))
    # Actual shadow wrapper model: new public IDs and creation time, exact
    # prior execution metadata/bytes, and only the observed 0 -> null group ID.
    def execution_job(number,job_id,conclusion='success',group=0):
        return {**j(engines[0],1,job_id,number,conclusion),
            'workflow_name':'Guide cross-browser smoke','head_branch':'shadow',
            'run_url':'https://api.github.com/repos/owner/repo/actions/runs/17',
            'created_at':f'2026-12-24T00:0{number-1}:00Z',
            'started_at':'2026-12-24T00:00:01Z','completed_at':'2026-12-24T00:00:30Z',
            'runner_id':10001,'runner_name':'GitHub Actions 10001',
            'runner_group_id':group,'runner_group_name':'GitHub Actions',
            'labels':['ubuntu-24.04'],'steps':[
                {**upload,'started_at':'2026-12-24T00:00:20Z','completed_at':'2026-12-24T00:00:25Z'},
                {**attest,'started_at':'2026-12-24T00:00:25Z','completed_at':'2026-12-24T00:00:26Z'}]}
    o=execution_job(1,101)
    w=execution_job(2,102,group=None)
    w3=execution_job(3,103,group=None)
    m1=f'2026-12-24T00:00:25.123Z GUIDE_CROSS_ARTIFACT run={run} attempt=1 engine={engines[0]} shard=1 id=77 sha256={sha}\n'.encode()
    full1=b'ordinary authenticated job log line\n'+m1
    m2=m1.replace(b'attempt=1',b'attempt=2').replace(b'id=77',b'id=78')
    full2=b'genuine second execution\n'+m2
    full_logs={101:full1,102:full1,103:full1}
    step_logs={(101,9):m1,(102,9):m1,(103,9):m1}
    def resolve(history,latest,logs=full_logs,steps=step_logs):
        return resolve_execution(history,latest,run,{head},engines[0],1,
            lambda job_id:logs[job_id],lambda job_id,number:steps[(job_id,number)])
    def assert_execution(result,a,origin,n,wrapper,artifact):
        assert (result['attempt'],result['original_job_id'],result['wrapper_attempt'],result['wrapper_job_id'],result['artifact_id'])==(a,origin,n,wrapper,artifact)
    assert_execution(resolve({1:[o]},(1,o)),1,101,1,101,77)
    assert_execution(resolve({1:[o],2:[w]},(2,w)),1,101,2,102,77)
    result=resolve({1:[o],2:[w],3:[w3]},(3,w3))
    assert_execution(result,1,101,3,103,77)
    assert result['verified_job_ids_by_attempt']=={'1':101,'2':102,'3':103}
    assert set(result['attestation_step_sha256_by_attempt'])=={'1','2','3'}
    # A fresh later execution may supersede an earlier failed job; never
    # require the failed earlier job to have a usable receipt.
    real2=execution_job(2,102)
    real2['started_at']='2026-12-24T00:01:01Z'
    real2['completed_at']='2026-12-24T00:01:30Z'
    assert_execution(resolve({1:[{**o,'conclusion':'failure'}],2:[real2]},(2,real2),{102:full2},{(102,9):m2}),2,102,2,102,78)
    # A copied wrapper cannot hide an intervening red/new execution or
    # missing original, marker mismatch, byte mutation or unsupported step.
    for bad_history,bad_latest in (
        ({1:[{**o,'conclusion':'failure'}],2:[w]},(2,w)),
        ({1:[o],2:[{**w,'conclusion':'failure'}]},(2,{**w,'conclusion':'failure'})),
        ({1:[o],2:[],3:[w3]},(3,w3)),
        ({1:[o],2:[{**w,'conclusion':'failure'}],3:[w3]},(3,w3)),
        ({1:[o],2:[real2],3:[w3]},(3,w3)),
        ({1:[o,o],2:[w]},(2,w)),
        ({1:[],2:[w]},(2,w)),
        ({1:[{**o,'head_sha':'c'*40}],2:[w]},(2,w)),
        ({1:[o],2:[{**w,'runner_group_id':9}]},(2,{**w,'runner_group_id':9})),
        ({1:[o],2:[{**w,'created_at':'2026-12-24T00:00:00Z'}]},(2,{**w,'created_at':'2026-12-24T00:00:00Z'})),
        ({1:[o],2:[{**w,'runner_id':10002}]},(2,{**w,'runner_id':10002})),
        ({1:[o],2:[{**w,'completed_at':'2026-12-24T00:00:31Z'}]},(2,{**w,'completed_at':'2026-12-24T00:00:31Z'})),
        ({1:[o],2:[{**w,'steps':list(reversed(w['steps']))}]},(2,{**w,'steps':list(reversed(w['steps']))})),
        ({1:[o],2:[{**w,'unexpected_metadata':'not original'}]},(2,{**w,'unexpected_metadata':'not original'})),
    ):rejected(lambda h=bad_history,l=bad_latest:resolve(h,l))
    for bad_logs,bad_steps in (
        ({**full_logs,102:full1+b'one changed byte'},step_logs),
        ({**full_logs,101:full1+b'one changed byte'},step_logs),
        ({**full_logs,102:full1+m1},step_logs),
        ({**full_logs,102:full1.replace(b'attempt=1',b'attempt=0')},step_logs),
        (full_logs,{(101,9):m1}),
        (full_logs,{(102,9):m1}),
        (full_logs,{**step_logs,(102,9):m2}),
        (full_logs,{**step_logs,(101,9):m1+m1}),
        (full_logs,{**step_logs,(102,9):m1.replace(b'id=77',b'id=79')}),
    ):rejected(lambda logs=bad_logs,steps=bad_steps:resolve({1:[o],2:[w]},(2,w),logs,steps))
    # The independent filter=latest endpoint must agree not only on job ID
    # but also on complete execution and wrapper metadata.
    rejected(lambda:latest_jobs(good,[{**current[0],'unexpected_metadata':'changed'},*current[1:]],run,{head},2))
    text=f'GUIDE_CROSS_ARTIFACT run={run} attempt=2 engine={engines[0]} shard=1 id=77 sha256={sha}'
    assert marker('2026-12-24T00:00:00.000Z '+text,run,2,engines[0],1)==(77,sha)
    for bad in (text+'\n'+text,text.replace('attempt=2','attempt=1'),text.replace('run=17','run=18')):
        rejected(lambda b=bad:marker(b,run,2,engines[0],1))
    meta=dict(id=77,name=f'cross-{run}-2-{engines[0]}-1',expired=False,digest='sha256:'+sha,size_in_bytes=100,workflow_run=dict(id=run,head_sha=head))
    check_artifact(meta,run,{head},2,engines[0],1,77,sha)
    for field,wrong in [('id',78),('name',meta['name'].replace('-2-','-1-')),('digest','sha256:'+'0'*64),('expired',True),('size_in_bytes',0),('workflow_run',dict(id=run+1,head_sha=head))]:
        rejected(lambda f=field,w=wrong:check_artifact({**meta,f:w},run,{head},2,engines[0],1,77,sha))
    names={'receipt.json','http.log','1.log'}
    def make_zip(entries):
        stream=io.BytesIO()
        with warnings.catch_warnings():
            warnings.simplefilter('ignore',UserWarning)
            with zipfile.ZipFile(stream,'w') as z:
                for entry in entries:z.writestr(entry,'sample')
        raw=stream.getvalue();return raw,hashlib.sha256(raw).hexdigest()
    raw,digest=make_zip(sorted(names))
    assert set(archive_files(raw,digest,names,len(raw)))==names
    rejected(lambda:archive_files(raw+b'extra',digest,names,len(raw)+5))
    rejected(lambda:archive_files(raw,digest,names,len(raw)+1))
    rejected(lambda:strict_json(b'{"run_id":17,"run_id":18}'))
    rejected(lambda:strict_json(b'{"receipt":{"artifact":"a","artifact":"b"}}'))
    link=zipfile.ZipInfo('1.log');link.external_attr=(stat.S_IFLNK|0o777)<<16
    for entries in (
        ['receipt.json','http.log','1.log','1.log'],
        ['receipt.json','http.log','../1.log'],
        ['receipt.json','http.log','/1.log'],
        ['receipt.json','http.log','1.log','2.log'],
        ['receipt.json','http.log',link],
        ['receipt.json','http.log','foreign.txt'],
        ['receipt.json','http.log'],
    ):
        bad,dig=make_zip(entries)
        rejected(lambda:archive_files(bad,dig,names,len(bad)))
    # Supplemental evidence is separate and bound to the exact selected
    # successful execution, not a free-standing marker or copied wrapper.
    q=f'GUIDE_WEBKIT_QUALIFICATION_ARTIFACT run={run} attempt=2 engine=webkit shard=3 id=88 sha256={sha}'.encode()
    full=b'other job log\n'+q+b'\n'
    job_sha=hashlib.sha256(full).hexdigest()
    assert qualification_attestation(full,q,run,2,job_sha)==(88,sha)
    for bad in (q+ b'\n'+q,q.replace(b'attempt=2',b'attempt=1'),q.replace(b'run=17',b'run=18'),q.replace(b'id=88',b'id=0')):
        rejected(lambda b=bad:qualification_marker(b,run,2))
    rejected(lambda:qualification_attestation(full+b'changed',q,run,2,job_sha))
    rejected(lambda:qualification_attestation(full,q.replace(b'id=88',b'id=89'),run,2,job_sha))
    rejected(lambda:qualification_attestation(full,q,run,2,job_sha,(89,sha)))
    qsteps=[step(name,i+10) for i,name in enumerate(QUALIFICATION_STEPS)]
    assert qualification_step({'steps':qsteps})==12
    for bad in (qsteps[:-1],qsteps+[qsteps[-1]], [*qsteps[:-1],{**qsteps[-1],'conclusion':'failure'}],
                [*qsteps[:-1],{**qsteps[-1],'number':11}]):
        rejected(lambda b=bad:qualification_step({'steps':b}))
    qmeta={**meta,'id':88,'name':f'webkit-qualification-{run}-2'}
    check_artifact(qmeta,run,{head},2,'webkit',3,88,sha,qualification=True)
    rejected(lambda:check_artifact({**qmeta,'name':meta['name']},run,{head},2,'webkit',3,88,sha,qualification=True))
    rejected(lambda:check_artifact(qmeta,run,{head},2,'webkit',3,77,sha,qualification=True))
    qraw,qdig=make_zip(sorted(QUALIFICATION_NAMES))
    assert set(archive_files(qraw,qdig,QUALIFICATION_NAMES,len(qraw),qualification=True))==QUALIFICATION_NAMES
    qlink=zipfile.ZipInfo('probe.log');qlink.external_attr=(stat.S_IFLNK|0o777)<<16
    for entries in (sorted(QUALIFICATION_NAMES-{'probe.log'}),sorted(QUALIFICATION_NAMES)+['extra.log'],
                    sorted(QUALIFICATION_NAMES-{'probe.log'})+[qlink]):
        bad,bad_digest=make_zip(entries)
        rejected(lambda:archive_files(bad,bad_digest,QUALIFICATION_NAMES,len(bad),qualification=True))
    before=globals()['LIMIT'];globals()['LIMIT']=1
    try:rejected(lambda:archive_files(raw,digest,names,len(raw)))
    finally:globals()['LIMIT']=before
    before=globals()['FILE_LIMIT'];globals()['FILE_LIMIT']=1
    try:rejected(lambda:archive_files(raw,digest,names,len(raw)))
    finally:globals()['FILE_LIMIT']=before
    rejected(lambda:signed_download('http://example.invalid/not-used'))
    rejected(lambda:signed_download('https://user:password@example.invalid/not-used'))
    upload_proof()
    print('STATIC proof: exact initial eight, explicit attempt, latest API identity cross-check, malformed/missing/duplicate/red/wrong job, immutable archive ID/digest, stale marker and unproven copied execution rejected.')
if __name__=='__main__':
    if sys.argv[1:]==['proof']:proof()
    else:
        src,engine,checkout,art,module,dest=sys.argv[1:]
        aggregate(Path(src),engine,checkout,art,Path(module),Path(dest))
