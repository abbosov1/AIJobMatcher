"""Paired actual DOCX import with authored Word XML fixtures; no E5 or real CVs."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
from urllib.request import urlopen
from urllib.parse import urlsplit
import zipfile
from xml.sax.saxutils import escape

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parent
BASE="e43f8c3d1bf475135fb764bc4f810f8f60dfe237"
HF="ed6b01eb397339f26751062cc6c489ff6164012f"
PINS={"reader.js":"77b1674152c0cc7577a6a165ff1cd242366e1579","skills.mjs":"069b1ce6b765f5ba2aee6136d7ed7b847d024fa9"}
CATALOG_SHA="ff6f81176580382749902806b3bef34c5c9a3c77093484abdb0f85f93e1ab700"
WORD="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
STRICT="http://purl.oclc.org/ooxml/wordprocessingml/main"
FIX=json.loads((ROOT/"cv_line_continuation_cases.json").read_text())
TINY={"skills":FIX["vocabulary"]+["fastapi"],"items":[
    {"title":"Engineer","company":"Fictional Docker","skills":["docker"]},
    {"title":"Analyst","company":"Fictional Git","skills":["git","sql"]},
    {"title":"Developer","company":"Fictional Python","skills":["python","fastapi","docker"]},
]}
def text(v):
    return '<w:t xml:space="preserve">'+escape(v)+'</w:t>'

def para(*parts):
    return "<w:p><w:r>"+"".join(parts)+"</w:r></w:p>"

def docx(body, namespace=WORD):
    data=io.BytesIO()
    with zipfile.ZipFile(data,"w",compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        rel="http://purl.oclc.org/ooxml/officeDocument/relationships/" if namespace==STRICT else "http://schemas.openxmlformats.org/officeDocument/2006/relationships/"
        z.writestr("_rels/.rels",'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/document.xml",'<w:document xmlns:w="'+namespace+'"><w:body>'+body+'</w:body></w:document>')
    return data.getvalue()

# Each fixture records exact authored visible text before/after and expected
# recognized skill tags, independent from the application implementation.
DENIAL="No experience with Python or Docker"
POSITIVE="Built a tool with Git."
CASES=[
    ("tab",para(text("Python"),"<w:tab/>",text("Docker")),WORD,"PythonDocker","Python Docker",[],["docker","python"]),
    ("break",para(text("Python"),"<w:br/>",text("Docker")),WORD,"PythonDocker","Python\nDocker",[],["docker","python"]),
    ("carriage",para(text("SQL"),"<w:cr/>",text("Git")),WORD,"SQLGit","SQL\nGit",[],["git","sql"]),
    ("denial-positive",para(text(DENIAL+" "),"<w:br/>",text(POSITIVE)),WORD,DENIAL+" "+POSITIVE,DENIAL+" \n"+POSITIVE,["docker","git"],["git"]),
    ("closed-continuation",para(text("No experience with Python or"),"<w:br/>",text("Docker. "+POSITIVE)),WORD,"No experience with Python orDocker. "+POSITIVE,"No experience with Python or\nDocker. "+POSITIVE,["git"],["git"]),
    ("comma-continuation",para(text("No experience with Python, Docker, or "),"<w:br/>",text("SQL. "+POSITIVE)),WORD,"No experience with Python, Docker, or SQL. "+POSITIVE,"No experience with Python, Docker, or \nSQL. "+POSITIVE,["git"],["git"]),
    ("later-positive",para(text("No experience with Python or "),"<w:cr/>",text("Docker. Later used Docker and Git.")),WORD,"No experience with Python or Docker. Later used Docker and Git.","No experience with Python or \nDocker. Later used Docker and Git.",["docker","git"],["docker","git"]),
    ("styled",'<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs></w:pPr><w:r>'+text("Fast")+'</w:r><w:r><w:rPr><w:b/></w:rPr>'+text("API")+'</w:r></w:p>',WORD,"FastAPI","FastAPI",["fastapi"],["fastapi"]),
    ("strict-tab",para(text("Python"),"<w:tab/>",text("SQL")),STRICT,"PythonSQL","Python SQL",[],["python","sql"]),
    ("paragraphs",para(text(DENIAL))+para(text(POSITIVE)),WORD,DENIAL+"\n"+POSITIVE,DENIAL+"\n"+POSITIVE,["git"],["git"]),
]
MIME="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
def prior(path):
    raw=subprocess.check_output(["git","show",BASE+":webapp/"+path],cwd=ROOT)
    assert hashlib.sha1(b"blob %d\0"%len(raw)+raw).hexdigest()==PINS[path]
    return raw

def catalogue():
    with urlopen(f"https://huggingface.co/spaces/abbosov/ai-job-matcher/resolve/{HF}/jobs.json",timeout=30) as r:
        assert urlsplit(r.url).hostname=="huggingface.co"
        raw=r.read(2_000_001)
    assert len(raw)<=2_000_000 and hashlib.sha256(raw).hexdigest()==CATALOG_SHA
    assert len(json.loads(raw)["items"])==853
    return raw

def run(browser, web, catalog, sources, baseline):
    page=browser.new_page(accept_downloads=True,viewport={"width":1280 if baseline else 390,"height":844})
    errors=[];outside=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=urlsplit(r.request.url);path=u.path.lstrip("/") or "index.html"
        if u.hostname!="pinned.local":
            outside.append(r.request.url);return r.abort()
        if path=="jobs.json":return r.fulfill(body=catalog,content_type="application/json")
        if path in sources:return r.fulfill(body=sources[path],content_type="text/javascript")
        if path=="favicon.ico":return r.fulfill(status=204,body="")
        if path not in ("index.html","app.js","tools.js","common.css","finish.css","assist.js","fflate.js"):
            outside.append(path);return r.abort()
        mime="text/html" if path.endswith(".html") else "text/css" if path.endswith(".css") else "text/javascript"
        return r.fulfill(body=(web/path).read_bytes(),content_type=mime)
    page.route("**/*",route)
    def download(button):
        if page.locator(button).is_disabled():return None
        with page.expect_download() as dl:page.locator(button).click()
        return Path(dl.value.path()).read_bytes()
    def ready():
        expect(page.locator("#match")).to_be_enabled()
        expect(page.locator("#summary")).to_contain_text("ta natija")
    def snapshot(raw,expected):
        ready()
        assert page.locator("#cv").input_value()==raw,(page.locator("#cv").input_value(),raw)
        assert sorted(page.locator("#skills .badge").all_text_contents())==expected,(raw,expected,page.locator("#skills").inner_text())
        page.locator("#target").fill("Docker required")
        page.locator("#compare").click()
        expect(page.locator("#diff")).to_contain_text("1 / 1" if "docker" in expected else "0 / 1")
        role_list=page.locator("#matches article").all_text_contents()
        role_bytes=download("#save");plan_bytes=download("#planSave")
        if role_bytes is None:assert not role_list
        else:assert role_list and "CV’da va matnda uchraydi" in role_bytes.decode()
        return (role_list,page.locator("#gaps").inner_text(),role_bytes,plan_bytes,page.locator("#diff").inner_text())
    def upload(name,mime,payload):
        page.locator("#file").set_input_files({"name":name,"mimeType":mime,"buffer":payload})
        ready()
    def paste(raw):
        page.locator("#cv").fill(raw)
        page.locator("#match").click()
        ready()
    try:
        page.goto("http://pinned.local/",wait_until="networkidle")
        ready()
        docs={}
        for name,body,ns,old,new,before,after in CASES:
            raw,skills=(old,before) if baseline else (new,after)
            upload(name+".docx",MIME,docx(body,ns))
            observed=snapshot(raw,skills)
            paste(raw)
            assert snapshot(raw,skills)==observed,(name,"editable/pasted equivalent")
            docs[name]=observed
            print("DOCX_NATIVE",name,"baseline" if baseline else "candidate",repr(raw),skills,flush=True)
        pasted={}
        for i,case in enumerate(FIX["targets"]+FIX["controls"]):
            raw=case["query"];skills=case.get("before",case["expected"]) if baseline else case["expected"]
            paste(raw)
            observed=snapshot(raw,skills)
            upload("control.txt","text/plain",raw.encode())
            assert snapshot(raw,skills)==observed,raw
            pasted[i]=observed
        # An alternate requirement remains unspecified on both arms.
        paste("Docker")
        page.locator("#target").fill("Required: Python or Docker")
        page.locator("#compare").click()
        expect(page.locator("#diff")).to_contain_text("Talab darajasi noaniq")
        expect(page.locator("#diff")).not_to_contain_text("Aniq majburiy")
        # Invalid empty DOCX clears prior displayed and downloadable evidence.
        page.locator("#file").set_input_files({"name":"empty.docx","mimeType":MIME,"buffer":docx(para("<w:tab/>","<w:br/>"))})
        expect(page.locator("#summary")).to_contain_text("Fayl o‘qilmadi")
        expect(page.locator("#save")).to_be_disabled()
        expect(page.locator("#planSave")).to_be_disabled()
        expect(page.locator("#skills")).to_be_empty()
        assert not errors and not outside and not page.locator("#e5").is_checked(),(errors,outside)
        return docs,pasted
    finally:page.close()

def main():
    old={path:prior(path) for path in PINS}
    web=ROOT/"webapp"
    new={path:(web/path).read_bytes() for path in PINS}
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True)
        try:
            for label,cat in [("tiny",json.dumps(TINY).encode()),("pinned853",catalogue())]:
                before,old_paste=run(browser,web,cat,old,True)
                after,new_paste=run(browser,web,cat,new,False)
                for name in ("styled","paragraphs"):
                    assert before[name]==after[name],(label,name)
                for i in range(len(FIX["targets"]),len(FIX["targets"])+len(FIX["controls"])):
                    assert old_paste[i]==new_paste[i],(label,i)
                print("PASS_DOCX_BOUNDARIES",label,len(CASES),"paired native imports, editable/paste parity and exact same-input exports; closed-list controls preserved",flush=True)
        finally:browser.close()
    print("PASS prior styled and paragraph controls; no E5, real CV or new model accuracy claim.",flush=True)

if __name__=="__main__":
    main()
