const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(process.argv[2],'utf8');
const start=html.indexOf('const AMENDMENT_REVIEW_KEY='),end=html.indexOf('function initWatchlist(){',start);
assert.ok(start>=0&&end>start,'review functions not found');
const ledger=JSON.parse(html.match(/^const DATA = (\{.*\});$/m)[1]);
const vmContext=vm.createContext({entries:ledger.entries,
 isFullReleaseVersion: v=>/^1\./.test(v),isChecked:e=>/^(Checked|Confirmed)/.test(e.source_status),comparePatchVersions:(a,b)=>b.ver.localeCompare(a.ver)
});
vm.runInContext(html.slice(start,end),vmContext);
const result=vm.runInContext(`(()=>{
 const rows=reviewedAmendmentRows(entries);
 const first=rows[0];
 const saved=JSON.stringify(rows.map(r=>[r.id,reviewedAmendmentSignature(r)]));
 const seen=parseAmendmentReviews(saved);
 const changed={...first,delta:first.delta+' revised'};
 const renamed={...first,entity:first.entity+' renamed'};
 const editorial={...first,plain:'editorial only'};
 const draft={...first,source_status:'Draft'};
 return JSON.stringify({
  real:rows.length, blank:pendingAmendmentReviews(rows,parseAmendmentReviews(null)).length,
  caughtUp:pendingAmendmentReviews(rows,seen).length,
  sameDayChange:pendingAmendmentReviews([changed],seen).length,renamed:pendingAmendmentReviews([renamed],seen).length,
  editorial:pendingAmendmentReviews([editorial],seen).length,draft:reviewedAmendmentRows([draft]).length,
  malformed:parseAmendmentReviews('{invalid').size,invalidType:parseAmendmentReviews('[["x",2]]').size
 });
})()`,vmContext);
const r=JSON.parse(result);
assert.ok(r.real>0);
assert.equal(r.blank,r.real);
assert.equal(r.caughtUp,0);assert.equal(r.sameDayChange,1);assert.equal(r.renamed,1);
for(const k of ['editorial','draft','malformed','invalidType'])assert.equal(r[k],0);
console.log('PASS: amendment history handles first visit, review, same-day changes and renames; ignores draft and copy-only edits, tolerates corrupt storage. '+r.real+' verified source amendments in this fixture.');

function element(){
 return {hidden:false,children:[],attributes:new Map(),events:new Map(),textContent:'',
  setAttribute(k,v){this.attributes.set(k,v);},getAttribute(k){return this.attributes.get(k);},
  addEventListener(k,v){this.events.set(k,v);},append(x){this.children.push(x);},replaceChildren(){this.children=[];}};
}
const elements=new Map();
for(const key of ['reviewed-amendments','reviewed-amendments-summary','reviewed-amendments-list','reviewed-amendments-all','reviewed-amendments-storage','reviewed-amendments-mark','reviewed-amendments-reset'])elements.set(key,element());
const ui=vm.createContext({
 DATA:ledger,isFullReleaseVersion:v=>/^1\./.test(v),isChecked:e=>/^(Checked|Confirmed)/.test(e.source_status),
 comparePatchVersions:(a,b)=>b.ver.localeCompare(a.ver),watchMatchesEntry:()=>false,
 document:{createElement:element,getElementById:id=>elements.get(id)},
 localStorage:{getItem(){return null;},setItem(){throw Error('Storage disabled');}}
});
vm.runInContext(html.slice(start,end)+'\ninitAmendmentReviews();',ui);
const button=elements.get('reviewed-amendments-mark');
button.events.get('click')({currentTarget:button});
assert.equal(button.getAttribute('aria-disabled'),'true');
assert.match(elements.get('reviewed-amendments-storage').textContent,/didn.t save/);
assert.match(elements.get('reviewed-amendments-summary').textContent,/amendment.*to review/);
assert.ok(elements.get('reviewed-amendments-list').children.length>0);
console.log('PASS: denied storage leaves useful visible amendment links and never reports a successful save.');
