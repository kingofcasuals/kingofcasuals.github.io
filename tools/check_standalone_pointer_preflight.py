#!/usr/bin/env python3
"""Fast, non-native contract check for the standalone Tips pointer fixture.

Run after an ordinary build, BEFORE opening/updating a release PR:
  python -B tools/check_standalone_pointer_preflight.py . /path/to/built/site

This is deliberately scoped to the known fixture and the two actual standalone
destinations. It is not a browser launch, a substitute for the native tests, or
a general JavaScript linter.
"""
import argparse
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

FIXTURE = "tools/check_casual_copy_dec19_browser.cjs"
SOURCE_INDEX = "docs/poe2/index.html"
OPTIONS = "{viewport:{width,height:width<400?760:960},reducedMotion:'reduce'}"


class ContractError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise ContractError(message)


def one(source, anchor):
    require(source.count(anchor) == 1, f"Expected one exact fixture anchor: {anchor}")
    return source.index(anchor)


class ReferrerMeta(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.values = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and (a.get("name") or "").lower() == "referrer":
            self.values.append((a.get("content") or "").strip().lower())


def policies(html):
    parsed = ReferrerMeta()
    parsed.feed(html)
    return parsed.values


def check_policies(source, built, destinations):
    # Source + emitted guide preserve the existing privacy contract. Its
    # inactive NavigationHistoryEntry.url can be null even on the same origin.
    require(policies(source) == ["no-referrer"], "Guide source referrer policy changed")
    require(policies(built) == ["no-referrer"], "Emitted guide referrer policy changed")
    for url, html in destinations.items():
        require(not policies(html), f"Standalone {url} referrer policy changed; review exact next-entry URL contract")


def check_context(original_page, setup, cleanup):
    # This fixture creates its main page via Browser.newPage(), which owns a
    # context. Playwright forbids adding a sibling page to that owned context.
    # Use explicit context lifecycle (or isolated Browser.newPage + page.close).
    require(original_page == "const p=await b.newPage(" + OPTIONS + ");",
            "Main page factory changed; review owned context contract")
    if "p.context().newPage(" in setup:
        raise ContractError("Owned-context API misuse: Browser.newPage() page cannot add a context sibling")
    explicit = [
        "const pointerContext=await b.newContext(" + OPTIONS + ");",
        "try{",
        "const pointerPage=await pointerContext.newPage();",
    ]
    isolated = ["const pointerPage=await b.newPage(" + OPTIONS + ");", "try{"]
    require((setup == "\n".join(explicit) and cleanup == "await pointerContext.close();") or
            (setup == "\n".join(isolated) and cleanup == "await pointerPage.close();"),
            "Pointer factory/cleanup changed; require fresh context and same original viewport/reducedMotion")


FIRST = "assert.equal(arrived.index,origin.index+1);assert.equal(arrived.previous,origin.key);assert.equal(arrived.url,destination);"
OLD = "assert.equal(arrived.previousURL,origin.url);"
NEW = "assert.ok(arrived.previousURL===null||arrived.previousURL===origin.url,JSON.stringify({origin,arrived}));"
MODEL = r"""
const assert=require('node:assert/strict');
const clause=process.argv[1];
const check=new Function('assert','origin','arrived','destination',clause);
const origin={key:'tips-key',index:13,url:'http://127.0.0.1:8765/#page=tips'};
const destination='http://127.0.0.1:8765/crafting-basics/';
const exact={key:'crafting-key',index:14,previous:'tips-key',url:destination};
const run=(overrides)=>check(assert,origin,{...exact,...overrides},destination);
for(const previousURL of [null,origin.url]) run({previousURL});
for(const bad of [{previousURL:undefined},{previousURL:''},{previousURL:0},
    {previousURL:'http://127.0.0.1:8765/#page=classes'},
    {previous:'wrong-key'},{index:13},{url:origin.url}])
 assert.throws(()=>run({previousURL:null,...bad}),assert.AssertionError);
console.log('Arrival assertion model: 2 positives, 7 negatives PASS');
"""


def assertion_model(clause):
    # The extracted source is restricted to these exact known assertion
    # shapes, not arbitrary code; future edits require deliberate review.
    require(clause in (FIRST + OLD, FIRST + NEW), "Unreviewed arrival assertion shape")
    result = subprocess.run(["node", "-e", MODEL, clause], capture_output=True, text=True)
    require(result.returncode == 0, "Arrival assertion rejects a permitted inactive no-referrer URL or accepts a wrong identity")
    return result.stdout.strip()


FORWARD_HELPER = """function assertStandalonePointerForward(actual,arrived,destination,expectedHeading,expectedCanonical){
 assert.deepEqual([actual.key,actual.index],[arrived.key,arrived.index]);
 assert.deepEqual([actual.href,actual.documentURL],[destination,destination]);
 assert.ok(actual.ready==='interactive'||actual.ready==='complete',actual.ready);
 assert.deepEqual(actual.headings,[{text:expectedHeading,visible:true}]);
 assert.deepEqual(actual.canonicals,[expectedCanonical]);
 assert.equal(actual.scripts,0);
 assert.ok(actual.url===destination||actual.url===null,JSON.stringify(actual));
}"""
FORWARD_MODEL = r"""
const assert=require('node:assert/strict');
const helper=process.argv[1];
const assertStandalonePointerForward=new Function('assert',helper+'\nreturn assertStandalonePointerForward;')(assert);
for(const [slug,heading] of [['campaign-rewards','PoE 2 permanent campaign rewards'],['crafting-basics','PoE 2 crafting basics']]){
 const destination='http://127.0.0.1:8765/'+slug+'/',canonical='https://kingofcasuals.github.io/'+slug+'/';
 const arrived={key:'destination-key',index:14,url:destination};
 const good={key:arrived.key,index:arrived.index,url:destination,href:destination,documentURL:destination,ready:'complete',headings:[{text:heading,visible:true}],canonicals:[canonical],scripts:0};
 const check=overrides=>assertStandalonePointerForward({...good,...overrides},arrived,destination,heading,canonical);
 check({});check({url:null});check({ready:'interactive',url:null});
 for(const wrong of [{url:undefined},{url:''},{url:destination+'wrong'},{key:'other'},{index:13},{href:'http://127.0.0.1:8765/#page=tips'},{documentURL:'http://127.0.0.1:8765/#page=tips'},{ready:'loading'},{headings:[]},{headings:[{text:heading,visible:false}]},{headings:[{text:'Other',visible:true}]},{headings:[{text:heading,visible:true},{text:heading,visible:true}]},{canonicals:[]},{canonicals:[canonical+'wrong']},{canonicals:[canonical,canonical]},{scripts:1}])
  assert.throws(()=>check({url:null,...wrong}),assert.AssertionError);
}
console.log('Exact V8 Forward assertion model: 6 positive / 32 negative PASS');

"""


def forward_model(source):
    # Execute only the exact reviewed pure helper, never arbitrary fixture code.
    start = one(source, "function assertStandalonePointerForward(")
    end = source.index("\n}", start) + 2
    helper = source[start:end]
    require(helper == FORWARD_HELPER, "Unreviewed active-document Forward assertion")
    checked = subprocess.run(["node", "-e", FORWARD_MODEL, helper], capture_output=True, text=True)
    require(checked.returncode == 0, "Active-document Forward assertion model failed")
    return checked.stdout.strip()


def check_fixture(source):
    opening = "for(const [id,destination,nextText] of "
    start = one(source, opening)
    end = one(source, "// A canceled trusted click must not mint a marker")
    require(start < end, "Pointer arm scope changed")
    arm = source[start:end]
    head = arm[:one(arm, "await pointerPage.route(")]
    setup = "\n".join(line.strip() for line in head.splitlines()[1:] if line.strip())
    cleanup = re.findall(r"^\s*\}finally\{(await (?:pointerContext|pointerPage)\.close\(\);)\}\s*$", arm, re.M)
    require(len(cleanup) == 1, "Pointer context cleanup missing or ambiguous")
    main_factory = re.findall(r"^\s*(const p=await b\.newPage\([^\n]+\);)\s*$", source[:start], re.M)
    require(len(main_factory) == 1, "Original Browser.newPage factory missing or ambiguous")
    check_context(main_factory[0], setup, cleanup[0])
    # Check only this exact assertion block, not unrelated fixture text.
    a = one(arm, "const arrived=await pointerPage.evaluate(")
    z = one(arm, "for(let visit=0;visit<2;visit++)")
    require(a < z, "Arrival assertion ordering changed")
    lines = arm[a:z].splitlines()[1:]
    clause = "".join(line.strip() for line in lines if line.strip() and not line.strip().startswith("//"))
    arrival_result = assertion_model(clause)
    # Retain the actual index/key/url, strict Back, and independent active
    # standalone document witnesses on Forward (literal null entry URL only).
    for witness in [
        "assert.equal(origin.url,base+'#page=tips');assert.equal(origin.duplicates,1);",
        "entry.key===origin.key&&entry.index===origin.index&&entry.url===origin.url",
        "navigation.entries()[entry.index+1]?.key===arrived.key&&navigation.entries()[entry.index+1]?.index===arrived.index&&navigation.entries()[entry.index+1]?.url===arrived.url",
        "await pointerPage.goForward({waitUntil:'domcontentloaded'});await pointerPage.waitForURL(destination);",
        "key:e?.key,index:e?.index,url:e?.url,href:location.href,documentURL:document.URL,ready:document.readyState",
        "headings:[...document.querySelectorAll('h1')].map(h=>{const r=h.getBoundingClientRect(),style=getComputedStyle(h);return {text:h.innerText,visible:!!(r.width&&r.height&&style.visibility==='visible'&&style.display!=='none')};})",
        "canonicals:[...document.querySelectorAll('link[rel=canonical]')].map(link=>link.href),scripts:document.scripts.length",
        "const expectedHeading=id==='campaign-rewards-page'?'PoE 2 permanent campaign rewards':'PoE 2 crafting basics';",
        "const expectedCanonical=id==='campaign-rewards-page'?'https://kingofcasuals.github.io/campaign-rewards/':'https://kingofcasuals.github.io/crafting-basics/';",
        "assertStandalonePointerForward(forward,arrived,destination,expectedHeading,expectedCanonical);",
    ]:
        one(arm, witness)
    return arrival_result + "\n" + forward_model(source)


def self_test():
    def reject(fn, expected):
        try:
            fn()
        except ContractError as exc:
            require(expected in str(exc), f"Wrong rejection: {exc}")
        else:
            raise ContractError(f"Negative contract unexpectedly passed: {expected}")

    main = "const p=await b.newPage(" + OPTIONS + ");"
    setup = "\n".join(["const pointerContext=await b.newContext(" + OPTIONS + ");",
                       "try{", "const pointerPage=await pointerContext.newPage();"])
    check_context(main, setup, "await pointerContext.close();")
    check_context(main, "const pointerPage=await b.newPage(" + OPTIONS + ");\ntry{",
                  "await pointerPage.close();")
    reject(lambda: check_context(main, "const pointerPage=await p.context().newPage();\ntry{",
                                  "await pointerPage.close();"), "Owned-context")
    reject(lambda: check_context(main, setup, "await pointerPage.close();"), "factory/cleanup")
    good = '<meta name="referrer" content="no-referrer">'
    check_policies(good, good, {"campaign-rewards": "<html>", "crafting-basics": "<html>"})
    reject(lambda: check_policies("<html>", good, {}), "source referrer")
    reject(lambda: check_policies(good, "<meta name='referrer' content='origin'>", {}), "Emitted guide")
    reject(lambda: check_policies(good, good, {"crafting-basics": good}), "Standalone crafting-basics")
    reject(lambda: assertion_model(FIRST + OLD), "Arrival assertion")
    assertion_model(FIRST + NEW)
    forward_model(FORWARD_HELPER)
    reject(lambda: forward_model(FORWARD_HELPER.replace("assert.deepEqual([actual.href,actual.documentURL],[destination,destination]);", "")), "Unreviewed active-document")
    reject(lambda: forward_model(FORWARD_HELPER.replace("actual.url===destination||actual.url===null", "true")), "Unreviewed active-document")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("site", type=Path)
    args = parser.parse_args()
    try:
        self_test()
        fixture = args.source / FIXTURE
        subprocess.run(["node", "--check", str(fixture)], check=True)
        check_policies((args.source / SOURCE_INDEX).read_text(encoding="utf-8"),
                       (args.site / "index.html").read_text(encoding="utf-8"),
                       {name: (args.site / name / "index.html").read_text(encoding="utf-8")
                        for name in ("campaign-rewards", "crafting-basics")})
        print(check_fixture(fixture.read_text(encoding="utf-8")))
    except (ContractError, OSError, subprocess.CalledProcessError) as exc:
        print(f"Standalone pointer fixture preflight HOLD: {exc}", file=sys.stderr)
        return 1
    print("Standalone pointer fixture preflight PASS (static/model only; native release gate still required)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
