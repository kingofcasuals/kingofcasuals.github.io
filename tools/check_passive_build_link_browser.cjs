async function checkVersion(archive){
const a=require('node:assert/strict'), {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
return (async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:900}}), req=[], errors=[];
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('permission denied')}}}));
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>req.push(r.url()));
 const map=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href;
 await p.goto(map+'?unused=private-placeholder');await p.locator('#planner-class').selectOption('1');
 await p.locator('#planner-ascendancy').selectOption('Witch2');
 await p.locator('#planner-apply').press('Enter');
 async function allocate(id){await p.locator('#query').fill(id);await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');await p.locator('#planner-allocate').press('Enter');}
 await allocate('44871');await allocate('56216');await allocate('56216');await allocate('8415');
 const picks=()=>p.locator('#planner-summary .planner-pick').count();
 a.equal(await picks(),3);a.equal(new URL(p.url()).hash,'');
 await p.locator('#planner-copy-build').press('Enter');await p.getByText('Copy this link manually.',{exact:true}).waitFor();
 const saved=await p.locator('#planner-build-url').inputValue();
 a.equal(new URL(saved).search,'');a.match(new URL(saved).hash,/^#build=2\.[0-9a-f]{64}\./);
 await p.goto(saved);await p.getByText((archive?'Linked build loaded · GGG 1.0 preview.':'Linked build loaded · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
 a.equal(await p.locator('#planner-class').inputValue(),'1');a.equal(await p.locator('#planner-ascendancy').inputValue(),'Witch2');
 a.equal(await p.locator('#planner-base-budget').count(),0);a.equal(await picks(),3);
 await p.locator('#planner-summary details[data-key=picked] summary').click();
 await p.locator('#planner-summary').getByText('Sanguimancy',{exact:true}).first().waitFor();
 await p.locator('#planner-summary').getByText('+5 to Dexterity',{exact:true}).first().waitFor();
 a.equal(await p.locator('#node h2').textContent(),'Witch starting point');
 await p.evaluate(()=>location.hash='waypoint');a.equal(await picks(),3);
 a.ok(!req.some(url=>url.includes('#build=')||url.includes(saved.split('#')[1])));
 await p.evaluate(()=>localStorage.removeItem(location.pathname.endsWith('/preview-1.0.0.html')?'kingofcasuals.passive-planner.draft.v1':'kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'));
 const version=new URL(saved).hash.replace(/\.[0-9a-f]{64}\./,'.'+'f'.repeat(64)+'.');
 await p.goto(map+'?fresh='+width+version);await p.getByText(archive?'This link uses a different passive-tree preview. No build was loaded.':'This link uses a different passive-tree version. No build was loaded.',{exact:true}).waitFor();
 a.equal(await p.locator('#planner-class').inputValue(),'');a.equal(await picks(),0);
 const raw=new URL(saved).hash.split('.');raw[2]=Buffer.from(JSON.stringify(['1','Witch2',2,['4739','65535']])).toString('base64url');
 await p.goto(map+'?invalid='+width+raw.join('.'));await p.getByText(/No build was loaded/).waitFor();
 a.equal(await picks(),0);a.equal(await p.locator('#planner-class').inputValue(),'');
 a.deepEqual(errors,[]);console.log('PASS build link copy fallback, roundtrip, exactly two pools, graph mismatch & atomic rejection, '+width);
 await p.close();
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
