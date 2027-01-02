"""Offline native Chromium, paired exact predecessor and candidate pasted comparison."""
import json
from hashlib import sha1
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parent
WEB=ROOT/"webapp"
BASE="e4411c6fb89ce4b02148fa99dd43b4348222cf48"
OLD="932a5aa36f54c0a13ca2281ee10afba006ee511c"
FIX=json.loads((ROOT/"role_qualified_cases.json").read_text())
ROLES={"skills":FIX["vocabulary"],"items":[
    {"title":"Engineer","company":"Fictional A","skills":["python","docker"]},
    {"title":"Analyst","company":"Fictional B","skills":["docker","sql"]}
]}
LABELS={"required":"Aniq majburiy deb yozilgan","optional":"Ixtiyoriy yoki afzal",
        "not_required":"Talab qilinmaydi deb yozilgan","unspecified":"Talab darajasi noaniq"}

def run(browser,source,key):
    page=browser.new_page(accept_downloads=True)
    errors=[];external=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=urlsplit(r.request.url);path=u.path.lstrip("/") or "index.html"
        if u.hostname!="pinned.local":
            external.append(r.request.url);return r.abort()
        if path=="jobs.json":
            return r.fulfill(status=200,body=json.dumps(ROLES),content_type="application/json")
        if path=="skills.mjs":
            return r.fulfill(status=200,body=source,content_type="text/javascript")
        if path in ("e5.bundle.js","jobs.bin"):
            external.append(path);return r.abort()
        if path=="favicon.ico":return r.fulfill(status=204,body="")
        if path not in ("index.html","app.js","tools.js","reader.js","common.css","finish.css","assist.js","fflate.js"):
            return r.abort()
        f=WEB/path
        m="text/html" if path.endswith(".html") else "text/css" if path.endswith(".css") else "text/javascript"
        return r.fulfill(status=200,body=f.read_bytes() if f.exists() else b"",content_type=m)
    page.route("**/*",route)
    try:
        page.goto("http://pinned.local/",wait_until="networkidle")
        page.locator("#cv").fill("Docker");page.locator("#match").click()
        expect(page.locator("#summary")).to_contain_text("2 ta natija")
        ranking=[page.locator(s).inner_text() for s in ("#summary","#matches","#skills","#gaps")]
        def exports():
            values=[]
            for selector in ("#save","#planSave"):
                with page.expect_download() as downloaded:page.locator(selector).click()
                values.append(Path(downloaded.value.path()).read_bytes())
            return values
        saved=exports()
        comparisons=[]
        for case in FIX["cases"]:
            page.locator("#target").fill(case["text"]);page.locator("#compare").click()
            expected=case[key]
            sections=page.locator("#diff section")
            assert sections.locator("h3").all_text_contents()==[LABELS[g] for g in LABELS if expected[g]],case
            for group,keys in expected.items():
                if not keys:continue
                section=sections.filter(has=page.locator("h3",has_text=LABELS[group]))
                yes=keys if group=="not_required" else [s for s in keys if s=="docker"]
                assert section.locator(".badge").all_text_contents()==yes,(case,group)
                if group!="not_required":
                    missing=[s for s in keys if s!="docker"]
                    expect(section).to_contain_text(f"{len(yes)} / {len(keys)}")
                    expect(section).to_contain_text("CV’da uchramadi · "+(", ".join(missing) or "—"))
            comparisons.append(page.locator("#diff").inner_text())
        assert [page.locator(s).inner_text() for s in ("#summary","#matches","#skills","#gaps")]==ranking
        assert exports()==saved
        assert not errors and not external,(errors,external)
        return ranking,saved,comparisons
    finally:page.close()

if __name__=="__main__":
    old=subprocess.check_output(["git","show",BASE+":webapp/skills.mjs"],cwd=ROOT)
    assert sha1(b"blob %d\0"%len(old)+old).hexdigest()==OLD
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True)
        try:
            before=run(browser,old,"before")
            after=run(browser,(WEB/"skills.mjs").read_bytes(),"after")
        finally:browser.close()
    assert before[:2]==after[:2]
    for case,a,b in zip(FIX["cases"],before[2],after[2]):
        assert (a!=b)==(case["before"]!=case["after"]),case
    print(json.dumps({"paired_cases":len(FIX["cases"]),"changed":sum(a!=b for a,b in zip(before[2],after[2])),"unchanged_ranking_and_exports":True,"no_e5":True}))
