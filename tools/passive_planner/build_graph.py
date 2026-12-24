import collections as c, hashlib, json, pathlib, sys
PIN='1a72b08b75823aae3110523a81f164a99511e7e7'
SHA='568b170cc9eccdefd9a83aef051d8e047eafca1badd6016e0e77e22a839e4e9b'
raw=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()==SHA
s=json.loads(raw); source_nodes=s['nodes']; E={i:set() for i in source_nodes}
def order(ids): return sorted(ids,key=lambda x:(0,int(x)) if x.isdigit() else (1,x))
for i,n in source_nodes.items():
    for j in n['in']+n['out']+[edge['to'] for edge in n.get('connections',[])]:
        assert j in E,(i,j)
        if i==j: continue
        E[i].add(j); E[j].add(i)
C={}; A={}; O={}; owner={}
starts={n['ascendancyId']:i for i,n in source_nodes.items() if n.get('isAscendancyStart')}
assert len(starts)==36
start_for={}
for i,n in source_nodes.items():
    for idx in n.get('classStartIndex',[]):
        assert str(idx) not in start_for
        start_for[str(idx)]=i
assert len(start_for)==12
for index,class_row in enumerate(s['classes']):
    k=str(index)
    a_ids=[a['id'] for a in class_row['ascendancies']]
    C[k]={'id':k,'name':class_row['name'],'startId':start_for[k],
          'ascendancyIds':a_ids,'overridePairs':{i:str(j) for i,j in (class_row.get('overridePairs') or {}).items()},'previewStatus':'normal' if any(a.get('name') for a in class_row['ascendancies']) else 'unsupported'}
    for a in class_row['ascendancies']:
        id=a['id']; owner[id]=k; base=None; pairs={}
        if a.get('overridePairs'):
            pairs={i:str(j) for i,j in a['overridePairs'].items()}
            candidates={source_nodes[i]['ascendancyId'] for i in pairs}
            assert len(candidates)==1
            base=candidates.pop()
            assert len(set(pairs.values()))==len(pairs)
            for j in pairs.values():
                assert j not in E and s['skillOverrides'][j].get('ascendancyId') in (None,id)
        start=starts.get(base or id)
        assert start
        A[id]={'id':id,'name':a.get('name'),'classId':k,'startId':start,'rawStartName':source_nodes[start].get('name'),
               'previewStatus':'override-lineage' if pairs else ('normal' if a.get('name') else 'unsupported'),
               'baseAscendancyId':base,'overridePairs':pairs}
        if pairs:
            effective={pairs.get(i,i):set(pairs.get(j,j) for j in neigh) for i,neigh in E.items()}
            O[id]={i:order(neigh) for i,neigh in effective.items() if neigh!=E.get(i,set()) or i not in E}
            O[id].update({i:[] for i in pairs})
for id,start in starts.items():
    if id not in A:
        A[id]={'id':id,'name':None,'classId':None,'startId':start,'rawStartName':source_nodes[start].get('name'),
               'previewStatus':'unsupported','baseAscendancyId':None,'overridePairs':{}}
# Gameplay allocation network must not turn layout's shared root, incompatible ascendancy edges, or
# disconnected mastery/perk placeholders into traversal paths. Preserve all preview geometry separately.
def kind(n,i):
    if i=='root': return 'virtual-root'
    if 'classStartIndex' in n: return 'class-start'
    if n.get('isAscendancyStart'): return 'ascendancy-start'
    if not n.get('id') or not n.get('name'): return 'placeholder'
    if n.get('isMastery'): return 'mastery'
    if n.get('isMultipleChoiceOption'): return 'choice-option'
    if n.get('isBlighted'): return 'blighted'
    if n.get('isJewelSocket'): return 'jewel-socket'
    if n.get('isKeystone'): return 'keystone'
    if n.get('isNotable'): return 'notable'
    if n.get('isGenericAttribute'): return 'attribute'
    return 'small'
nodes={}
for i,n in source_nodes.items():
    k=kind(n,i); aid=n.get('ascendancyId')
    flags={key:value for key,value in n.items() if key.startswith('is') or key in ('hideConnection','multipleChoiceParent','grantedPassivePoints','passivePointsGranted','weaponPassivePointsGranted')}
    reasons=[]
    if k in {'mastery','choice-option','blighted','placeholder','virtual-root'}: reasons.append(k)
    if aid and A[aid]['previewStatus']!='normal': reasons.append('unlisted-ascendancy')
    if not E[i]: reasons.append('disconnected')
    if 'unlockConstraint' in n: reasons.append('constraint-evaluation-unverified')
    if any(x in flags for x in ('isFree','hideConnection','isMultipleChoice','isMultipleChoiceVariant','grantedPassivePoints','passivePointsGranted','weaponPassivePointsGranted')): reasons.append('special-allocation-semantics-unverified')
    if k=='attribute': reasons.append('attribute-choice-default-unverified')
    pool='none' if k in {'class-start','ascendancy-start','virtual-root','placeholder','mastery','choice-option','blighted'} else ('ascendancy' if aid else 'passive')
    cost_eligible=pool!='none' and not reasons
    nodes[i]={'id':i,'rawMetadataId':n.get('id'),'name':n.get('name'),'kind':k,'pool':pool,
              'allocatable':cost_eligible,'ascendancyId':aid,'flags':flags,'unsupported':reasons,
              'constraint':n.get('unlockConstraint'),'stats':n.get('stats',[]),'variants':n.get('variantEffects',[]),
              'choiceOptionIds':order(j for j in E[i] if source_nodes[j].get('multipleChoiceParent')==n.get('skill') and source_nodes[j].get('isMultipleChoiceOption')),
              'grantedSkill':n.get('grantedSkill')}
for aid,a in A.items():
    for i,j in a['overridePairs'].items():
        n=s['skillOverrides'][j]
        nodes[j]={'id':j,'rawMetadataId':n.get('id'),'name':n.get('name'),'kind':kind(n,j),
                  'pool':'ascendancy','allocatable':False,'ascendancyId':aid,'flags':{k:v for k,v in n.items() if k.startswith('is')},
                  'unsupported':['override-lineage-not-playability-validated'],'constraint':n.get('unlockConstraint'),
                  'stats':n.get('stats',[]),'variants':n.get('variantEffects',[]),'choiceOptionIds':[],
                  'grantedSkill':n.get('grantedSkill'),'baseNodeId':i}
graph={}
for i,n in nodes.items():
    nk=n['kind']; aid=n['ascendancyId']
    graph[i]=order(j for j in E.get(i,[]) if nk!='virtual-root' and nodes[j]['kind']!='virtual-root' and aid==nodes[j]['ascendancyId'])
    assert all(j in nodes for j in graph[i])
for i,jj in graph.items():
    assert all(i in graph[j] for j in jj)
for aid,nn in O.items():
    base=A[aid]['baseAscendancyId']
    effective={i:js for i,js in nn.items() if nodes[i]['ascendancyId'] in (aid,base)}
    O[aid]={i:[j for j in js if nodes[j]['ascendancyId'] in (aid,base)] for i,js in effective.items()}
    replaced=A[aid]['overridePairs']
    assert len(replaced)==13 and all(not O[aid][i] for i in replaced)
    assert all(u in O[aid].get(v,graph[v]) for u,vs in O[aid].items() for v in vs)
    assert all(v in s['skillOverrides'] for v in replaced.values())
assert sum(a['previewStatus']=='normal' for a in A.values())==26
assert sum(len(r['overridePairs']) for r in C.values())==223
assert sum(bool(r['overridePairs']) for r in C.values())==8
assert all(j in s['skillOverrides'] for r in C.values() for j in r['overridePairs'].values())
assert {(k,i) for k,r in C.items() for i in r['overridePairs'] if i not in source_nodes}=={('11','55194'),('11','19680')}
assert C['1']['overridePairs']['4739']=='17306'
assert len(nodes)==5643 and len(E)==5630
assert len({x['startId'] for x in C.values()})==6
assert sum(x['constraint'] is not None for x in nodes.values())==225
assert sum(len(x["variants"]) for x in nodes.values())==60
assert nodes['34566']['choiceOptionIds']==['37','1718','49874']
assert sum(n['flags'].get('isGenericAttribute',False) for n in nodes.values())==305
for i in nodes:
    assert not nodes[i]['allocatable'] or nodes[i]['pool'] in ('passive','ascendancy')
class_effects={k:{} for k in C}
plain_fields={'id','skill','name','icon','stats','isNotable','grantedStrength','grantedDexterity','grantedIntelligence','flavourText'}
for k,cl in C.items():
    for slot,effect_id in cl['overridePairs'].items():
        src=s['skillOverrides'][effect_id]
        base=nodes.get(slot)
        effect_kind='notable' if src.get('isNotable') else 'small'
        issues=[]
        if not base: issues.append('source-slot-missing')
        elif not base['allocatable'] or base['pool']!='passive': issues.append('source-slot-not-ordinary-candidate')
        elif base['kind']!=effect_kind: issues.append('allocation-role-change-unverified')
        if set(src)-plain_fields: issues.append('source-effect-has-nonlocal-fields')
        if (str(src.get('skill'))!=effect_id or not src.get('id') or not src.get('name') or not src.get('icon')
            or not src.get('stats') or not all(isinstance(value,str) for value in src['stats'])):
            issues.append('source-effect-incomplete')
        class_effects[k][slot]={
            'id':slot,'effectId':effect_id,'rawMetadataId':src.get('id'),'name':src.get('name'),
            'stats':src.get('stats',[]),'icon':src.get('icon'),'kind':effect_kind,
            'supported':not issues,'unsupported':issues
        }
first_slots={}
for k,cl in C.items():
    if cl['previewStatus']!='normal': continue
    first=graph[cl['startId']]
    assert len(first)==2,(k,first)
    assert all(nodes[i]['allocatable'] and (i not in class_effects[k] or class_effects[k][i]['supported']) for i in first),(k,first)
    first_slots[k]=first
assert sum(i in class_effects[k] for k,first in first_slots.items() for i in first)==12
assert class_effects['1']['4739']['name']=='Spell and Minion Damage'
assert class_effects['7'].get('4739') is None
assert class_effects['11']['55194']['unsupported']==['source-slot-missing']
payload={'schemaVersion':1,'source':{'commit':PIN,'sha256':SHA,'dataUrl':f'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/{PIN}/data.json','status':'official-1.0.1-export-not-client-validation','tree':s['tree']},
          'classes':C,'ascendancies':A,'nodes':nodes,'commonNeighbors':graph,'overrideNeighbors':O,
         'sourceEffects':s['skillOverrides'],'classEffects':class_effects,
         'unsupportedRules':['budgets and campaign bonus points are not proven by this export','gate evaluation is not confirmed; retain raw clauses','generic attribute choices retained by source fields but allocation semantics unsupported','free/choice/hidden/weapon-set/access events not simulated','class effects project verified same-slot metadata only; unknown or changed allocation roles stay unavailable','alternative lineage visual projection does not certify playability','client ordering, refunds and equipment-derived paths not proven']}
path=pathlib.Path(sys.argv[2]);path.mkdir(parents=True,exist_ok=True)
body=json.dumps(payload,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()
digest=hashlib.sha256(body).hexdigest()
name=f'planner-graph.{digest}.json'
(path/name).write_bytes(body)
(path/'manifest.json').write_text(json.dumps({'schemaVersion':1,'filename':name,'sha256':digest,'commit':PIN},indent=2)+'\n')
print(json.dumps({'path':str(path/name),'bytes':len(body),'classes':len(C),'supportedClasses':sum(r['previewStatus']=='normal' for r in C.values()),'namedBaseAscendancies':sum(a['previewStatus']=='normal' for a in A.values()),'raw':len(E),'nodes':len(nodes),'retainedExactGateCount':225,'variantEffects':60,'allocatableCandidates':sum(r['allocatable'] for r in nodes.values()),'safeClassEffects':sum(x['supported'] for rows in class_effects.values() for x in rows.values()),'heldClassEffects':sum(not x['supported'] for rows in class_effects.values() for x in rows.values()),'firstSlots':first_slots},indent=2))
