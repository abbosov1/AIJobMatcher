"""Native PDF import regression, authored PDFs only; no E5 or real CVs."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import urllib.request
from urllib.parse import urlsplit
import zipfile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
BASE = "a8e7595aaed0300e50b3fd7478093fcf4149e0a4"
HF = "5992a7b6e0ccc6484b9d44b47ed4c9b0228e15ae"
PDF_SHA = {
    "pdf.min.mjs": "5f1177175790dcf5b5b0a888205f132bea690c35194e4613099d421a16423d0b",
    "pdf.worker.min.mjs": "f499515a0dc93d97787d693a75218a439675719283f56812067c036dcae1f8d5",
}
ROLES = {"skills": ["python", "docker", "git"], "items": [
    {"title": "Engineer", "company": "Fictional Docker", "skills": ["docker"]},
    {"title": "Analyst", "company": "Fictional Git", "skills": ["git"]},
]}
# ASCII PDF built from explicit text positions, no external generator or resume.
def pdf(lines):
    content = "\n".join(f"BT /F1 12 Tf 1 0 0 1 50 {y} Tm ({line}) Tj ET" for y,line in lines).encode()
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n"%len(content)+content+b"\nendstream",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i,obj in enumerate(objects,1):
        offsets.append(len(out));out.extend(f"{i} 0 obj\n".encode()+obj+b"\nendobj\n")
    xref = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:out.extend(f"{offset:010d} 00000 n \n".encode())
    out.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(out)

DENIED = "No experience with Python or Docker"
POSITIVE = "Built a tool with Git."
CASES = [
    ("paragraphs", [(720,DENIED),(688,POSITIVE)], ["docker","git"], ["git"]),
    ("soft-wrap", [(720,"No experience with Python or"),(706,"Docker."),(674,POSITIVE)], ["git"], ["git"]),
    ("large-gap-continuation", [(720,"No experience with Python or"),(688,"Docker."),(656,POSITIVE)], ["git"], ["git"]),
    ("comma-wrap", [(720,"No experience with Python,"),(706,"Docker."),(674,POSITIVE)], ["docker","git"], ["docker","git"]),
    ("explicit-positive", [(720,"No experience with Python."),(688,"Built a tool with Docker and Git.")], ["docker","git"], ["docker","git"]),
    ("same-spacing-ambiguous", [(720,DENIED),(706,POSITIVE)], ["docker","git"], ["docker","git"]),
]

def docx():
    data=io.BytesIO()
    with zipfile.ZipFile(data,"w") as z:
        z.writestr("word/document.xml",'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+''.join(f"<w:p><w:r><w:t>{t}</w:t></w:r></w:p>" for t in [DENIED,POSITIVE])+'</w:body></w:document>')
    return data.getvalue()

def exercise(page, before=False):
    expect(page.locator("#match")).to_be_enabled()
    assert not page.locator("#e5").is_checked()
    results={}
    def upload(name, mime, payload, expected, text=None):
        page.locator("#file").set_input_files({"name":name,"mimeType":mime,"buffer":payload})
        expect(page.locator("#summary")).to_contain_text("ta natija")
        expect(page.locator("#match")).to_be_enabled()
        actual=sorted(page.locator("#skills .badge").all_text_contents())
        assert actual==sorted(expected),(name,actual,expected,page.locator("#cv").input_value())
        if text is not None:assert page.locator("#cv").input_value()==text
        titles=page.locator("#matches article h3").all_text_contents()
        assert ("Engineer" in titles)==("docker" in expected),(name,titles)
        page.locator("#target").fill("Docker required")
        page.locator("#compare").click()
        expect(page.locator("#diff")).to_contain_text("1 / 1" if "docker" in expected else "0 / 1")
        results[name]={"text":page.locator("#cv").input_value(),"skills":actual,"roles":titles}
    for name,lines,old,new in CASES:
        expected=old if before else new
        text=(DENIED+(" " if before else "\n")+POSITIVE) if name=="paragraphs" else None
        upload(name+".pdf","application/pdf",pdf(lines),expected,text)
    upload("control.txt","text/plain",(DENIED+"\n"+POSITIVE).encode(),["git"],DENIED+"\n"+POSITIVE)
    upload("control.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document",docx(),["git"],DENIED+"\n"+POSITIVE)
    return results

def assets(web):
    out={}
    for name, sha in PDF_SHA.items():
        file=web/name
        if file.exists():data=file.read_bytes()
        else:
            # Exactly the public demo's existing, checksum-pinned loader files.
            with urllib.request.urlopen(f"https://huggingface.co/spaces/abbosov/ai-job-matcher/resolve/{HF}/{name}",timeout=30) as response:
                data=response.read(4*1024*1024+1)
        assert len(data)<=4*1024*1024 and hashlib.sha256(data).hexdigest()==sha,name
        out[name]=data
    return out

def run(browser,web,reader,loader,before):
    page=browser.new_page()
    errors=[];external=[];workers=[];loaded=[];fallback=[]
    page.on("worker",lambda w:workers.append(w.url))
    page.on("console",lambda m:fallback.append(m.text) if "fake worker" in m.text.lower() else None)
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        url=urlsplit(r.request.url);path=url.path.lstrip("/") or "index.html"
        if url.hostname!="pinned.local":
            external.append(r.request.url);return r.abort()
        if path=="jobs.json":return r.fulfill(body=json.dumps(ROLES),content_type="application/json")
        if path=="reader.js":return r.fulfill(body=reader,content_type="text/javascript")
        if path in loader:
            loaded.append(path);return r.fulfill(body=loader[path],content_type="text/javascript")
        if path=="favicon.ico":return r.fulfill(status=204,body="")
        if path not in ("index.html","app.js","tools.js","skills.mjs","common.css","finish.css","assist.js","fflate.js"):
            external.append(path);return r.abort()
        return r.fulfill(body=(web/path).read_bytes(),content_type="text/html" if path.endswith(".html") else "text/css" if path.endswith(".css") else "text/javascript")
    page.route("**/*",route)
    try:
        page.goto("http://pinned.local/",wait_until="networkidle")
        result=exercise(page,before)
        assert not errors and not external and not fallback,(errors,external,fallback)
        assert set(PDF_SHA)<=set(loaded),loaded
        assert len(workers)>=len(CASES) and all(urlsplit(u).path.endswith('/pdf.worker.min.mjs') for u in workers),workers
        print(json.dumps({'before':before,'native_pdf_worker_events':len(workers),'worker_url':workers[0],'verified_loader_requests':sorted(set(loaded)),'fake_worker_warnings':fallback}))
        return result
    finally:page.close()

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--web",type=Path,default=ROOT/"webapp")
    args=parser.parse_args()
    old=subprocess.check_output(["git","show",BASE+":webapp/reader.js"],cwd=ROOT)
    assert hashlib.sha1(b"blob %d\0"%len(old)+old).hexdigest()=="9a181026cf4436579549352b59231573632b7a48"
    loader=assets(args.web)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True)
        try:
            before=run(browser,args.web,old,loader,True)
            after=run(browser,args.web,(args.web/"reader.js").read_bytes(),loader,False)
            assert all(before[k]==after[k] for k in before if k!="paragraphs.pdf")
        finally:browser.close()
    print(json.dumps({"before":before,"after":after,"pdfjs_sha256":PDF_SHA,"no_e5":True},ensure_ascii=False))
