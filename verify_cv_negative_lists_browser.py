"""Native offline Chromium with authored tiny CV-role corpus, no E5 or real CVs."""
import json
from hashlib import sha1
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parent
WEB=ROOT/"webapp"
BASE="9cb648824e4eb875e0cdcf3deec494950cf7267d"
OLD="063152a9959961f6d57aaf8eaeeba4b3c01fb4bc"
FIX=json.loads((ROOT/"cv_negative_list_cases.json").read_text())
ROLES={"skills":FIX["vocabulary"],"items":[
    {"title":"Engineer","company":"Fictional Docker","skills":["docker"]},
    {"title":"Developer","company":"Fictional Mixed","skills":["git","docker"]},
    {"title":"Analyst","company":"Fictional Git","skills":["git"]}
]}

def run(browser,source,before):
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
        if not f.exists():return r.fulfill(status=200,body="",content_type="text/css" if path.endswith(".css") else "text/javascript")
        m="text/html" if path.endswith(".html") else "text/css" if path.endswith(".css") else "text/javascript"
        return r.fulfill(status=200,body=f.read_bytes(),content_type=m)
    page.route("**/*",route)
    try:
        page.goto("http://pinned.local/",wait_until="networkidle")
        expect(page.locator("#match")).to_be_enabled()
        def search(q):
            page.locator("#cv").fill(q);page.locator("#match").click()
            expect(page.locator("#summary")).to_contain_text("ta natija")
            return sorted(page.locator("#skills .badge").all_text_contents()),page.locator("#matches article h3").all_text_contents(),page.locator("#gaps").inner_text()
        results=[]
        for case in FIX["targets"]:
            tags,titles,gaps=search(case["query"])
            assert tags==case["before" if before else "expected"],(case,tags)
            results.append((tags,titles,gaps))
        for i in [0,1,2,10,11,12]:
            tags,titles,gaps=search(FIX["targets"][i]["query"])
            if before:
                assert "Engineer" in titles and "docker" not in gaps,(titles,gaps)
            else:
                assert "Engineer" not in titles and "docker" in gaps,(titles,gaps)
            page.locator("#target").fill("Docker required")
            page.locator("#compare").click()
            expect(page.locator("#diff")).to_contain_text("1 / 1" if before else "0 / 1")
            if not before:
                with page.expect_download() as downloaded:page.locator("#planSave").click()
                assert "[ ] docker" in Path(downloaded.value.path()).read_text()
        controls=[]
        for case in FIX["controls"]:
            tags,titles,gaps=search(case["query"])
            assert tags==case["expected"],case
            controls.append((tags,titles,gaps))
        for case in [*FIX["targets"][6:9],FIX["targets"][13]]:
            tags,titles,gaps=search(case["query"])
            assert "docker" in tags and "Engineer" in titles
        assert not errors and not external,(errors,external)
        return results,controls
    finally:page.close()

if __name__=="__main__":
    old=subprocess.check_output(["git","show",BASE+":webapp/skills.mjs"],cwd=ROOT)
    assert sha1(b"blob %d\0"%len(old)+old).hexdigest()==OLD
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True)
        try:
            before,old_controls=run(browser,old,True)
            after,new_controls=run(browser,(WEB/"skills.mjs").read_bytes(),False)
            assert old_controls==new_controls
        finally:browser.close()
    print(json.dumps({"target_count":len(after),"unchanged_controls":len(new_controls),"synthetic_before":before[:3],"synthetic_after":after[:3],"no_e5":True},ensure_ascii=False))
