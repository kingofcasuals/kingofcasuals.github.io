"""Deterministic archived 1.0 selected-pick comparison, not a build converter."""
from pathlib import Path
import hashlib
import json

OLD_GRAPH = '367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5'
CURRENT_GRAPH = 'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'
OLD_MAP = 'map.672fd35402c2211d4de8069d51ae3a27d55ee917d86609db734a074d2b5e513b.js'
OLD_SHELL_SHA = 'd1e98ab4a1f799cd3f64a3510fa264179451cb61788eefacaece8e170e75001a'
REVIEW_DIGEST = 'b52fbf63b408e159c20632f05a656c164b447f0d545cf381bd6afda7d99fc03f'
SAFE_LINES = set('13333 1700 17025 17044 17057 21560 25763 31918 51728 61170 6505'.split())
SHARED_AFFECTED = set('635 722 1700 4534 4776 5084 5252 5284 6505 7040 8782 11366 13333 13511 13515 14363 15622 16433 17025 17044 17057 18086 19125 21560 24655 25763 27417 29398 30726 31918 32427 32905 33964 34817 35324 37084 38300 38813 39228 39640 39716 41573 42127 42781 43250 46300 47168 48699 51728 52774 53287 54911 55060 57141 57373 57710 58418 58815 61170 61338 62603 62844 62963 64295'.split())
def digest(b):
    return hashlib.sha256(b).hexdigest()
def checked(path, expected):
    assert path.is_file() and not path.is_symlink(), path
    b=path.read_bytes()
    assert digest(b)==expected, path
    return b
def exactly(b,a,c):
    assert b.count(a)==1, a[:100]
    return b.replace(a,c)
def projection(a,b):
    shared=a['nodes'].keys()&b['nodes'].keys()
    rd={i for i in shared if a['nodes'][i]!=b['nodes'][i]}
    ed={i for i in shared if a['commonNeighbors'].get(i)!=b['commonNeighbors'].get(i)}
    removed=a['nodes'].keys()-b['nodes'].keys()
    assert len(a['nodes'])==5606 and len(b['nodes'])==5643
    assert len(rd)==56 and len(ed)==10 and rd|ed==SHARED_AFFECTED
    assert removed=={'18849'} and len(b['nodes'].keys()-a['nodes'].keys())==38
    assert all(a[k]==b[k] for k in ('classEffects','overrideNeighbors','classes','ascendancies','unsupportedRules'))
    over=set().union(*(set(c['overridePairs']) for c in a['classes'].values()))
    refs={str(v) for c in a['classes'].values() for v in c['overridePairs'].values()}
    x,y=a['sourceEffects'],b['sourceEffects']
    effect_changes={i for i in x.keys()|y.keys() if x.get(i)!=y.get(i)}
    assert not effect_changes&refs and len(over)==158 and (rd|ed)&over=={'42781'}
    def flags(n,i):
        if not n:return []
        out=[]
        for k in ['unsupported','variants','constraint','choiceOptionIds','grantedSkill']:
            if n[k]:out.append(k)
        if n['kind'] in ('attribute','mastery','jewel-socket'):out.append(n['kind'])
        if i in over:out.append('class-effect-slot')
        if not n['allocatable']:out.append('not-ordinary-allocatable')
        return out
    rows=[]
    for i in sorted(rd|ed|removed,key=int):
        x=a['nodes'][i];y=b['nodes'].get(i)
        fields=[] if not y else sorted(k for k in x if x[k]!=y.get(k))
        row={'id':i,'oldName':x['name'],'newName':y and y['name'],'fields':fields,
             'oldScope':flags(x,i),'newScope':flags(y,i),'kind':x['kind'],'removed':y is None}
        if i in ed or y is None:
            row['neighbors']=[a['commonNeighbors'].get(i,[]),b['commonNeighbors'].get(i,[])]
        if i in SAFE_LINES:
            assert y and fields==['stats'] and not row['oldScope'] and not row['newScope'] and i not in ed
            assert x['rawMetadataId']==y['rawMetadataId']
            assert x['name']==y['name'] and x['stats']!=y['stats']
            row['lines']=[x['stats'],y['stats']]
        if i=='27417':
            assert x['name']=="Prospero's Pact" and y['name']=='Explosives Expert' and b['nodes']['9609']['name']==x['name'] and '9609' not in a['nodes']
            row['context']={'currentNameAtDifferentId':'9609','note':'Name appears at another current ID; no migration inferred'}
        if i in ('18849','39640'):
            assert a['nodes']['18849']['name']=='Shaper of Winter' and '18849' not in b['nodes']
            assert b['nodes']['39640']['name']=='Shaper of Storms' and '39640' in rd&ed
            row['context']={'relatedCurrentId':'39640','note':'Related exported record differs; no migration or replacement inferred'}
        rows.append(row)
    obj={'schema':1,'old':OLD_GRAPH,'current':CURRENT_GRAPH,'coverage':{'oldNodes':5606,'currentNodes':5643,
         'sharedAffected':64,'removed':1,'newOnly':38,'classEffectsRecordDiff':0,'overrideNeighborsDiff':0,
         'sourceEffectsReferencedDiff':0,'unsupportedSemanticComparison':False},'records':rows}
    payload=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert len(payload)<=25*1024 and digest(payload)==REVIEW_DIGEST
    return payload
DETAILS = b'''<details id="archived-pick-review" class="planner-controls" hidden>
<summary id="archived-pick-review-toggle" style="padding:.55rem 0;min-block-size:44px;cursor:pointer;color:#f0db9a;font-weight:650;overflow-wrap:anywhere">Review selected picks against 1.0.1</summary>
<p>Compares old and current tree files. It does not convert your build or confirm mechanics.</p>
<p id="archived-pick-review-status" role="status"></p><ul id="archived-pick-review-list" style="overflow-wrap:anywhere"></ul>
</details>
'''
SCOPE = b'''  archivedReviewScope(s,id){
   const n=raw.nodes[id],classEffect=Object.hasOwn(raw.classes[s.classId]?.overridePairs||{},id);
   const unknown=!n||classEffect||Boolean(n.unsupported.length||n.variants.length||n.constraint||
    n.choiceOptionIds.length||n.grantedSkill||['attribute','mastery','jewel-socket'].includes(n.kind)||!n.allocatable);
   return {unknown,classEffect};
  },
'''
def archived_review_outputs(public, source):
    a=json.loads(checked(public/f'planner-graph.{OLD_GRAPH}.json',OLD_GRAPH))
    b=json.loads(checked(public/f'planner-graph.{CURRENT_GRAPH}.json',CURRENT_GRAPH))
    assert a['source']['commit']=='73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18'
    assert a['source']['sha256']=='765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966'
    assert b['source']['commit']=='1a72b08b75823aae3110523a81f164a99511e7e7'
    assert b['source']['sha256']=='568b170cc9eccdefd9a83aef051d8e047eafca1badd6016e0e77e22a839e4e9b'
    data=projection(a,b);name=f'archived-pick-review.{REVIEW_DIGEST}.json'
    old=checked(public/OLD_MAP,OLD_MAP.split('.')[1])
    shell=checked(source/'archive-review-shell.html',OLD_SHELL_SHA)
    runtime=(source/'archive-review.js').read_bytes()
    assert not (source/'archive-review.js').is_symlink()
    runtime=exactly(runtime,b'@ARCHIVED_REVIEW_FILE@',name.encode())
    # No edits to old planner allocation, navigation, storage, controllers or current files.
    sync=b" }\n paint();\n}\nconst nearRoute="
    sync_new=b" }\n syncArchivedReview();\n paint();\n}\nconst nearRoute="
    entry=b"  render(container,s,handlers){"
    start=b"void open();\n\nfunction initReleaseStreamerPromo"
    start_new=runtime+b"\n"+start
    script=exactly(exactly(exactly(old,sync,sync_new),entry,SCOPE+entry),start,start_new)
    assert exactly(exactly(exactly(script,start_new,start),SCOPE+entry,entry),sync_new,sync)==old
    alias=f'map.{digest(script)}.js'
    slot=b'</div><details><summary>About this preview and sources</summary>'
    html=exactly(exactly(shell,slot,DETAILS+slot),OLD_MAP.encode(),alias.encode())
    assert exactly(exactly(html,alias.encode(),OLD_MAP.encode()),DETAILS+slot,slot)==shell
    return {name:data,alias:script,'preview-1.0.0.html':html}
