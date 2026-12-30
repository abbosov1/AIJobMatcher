# AI Job Matcher · web

[Online demo](https://abbosov-ai-job-matcher.static.hf.space/) · [ML Studio](https://abbosov-ml-portfolio.static.hf.space/lab.html#jobs) · [GitHub](https://github.com/abbosov1/AIJobMatcher)

PDF yoki Word rezyumeni 853 ta vakansiya tavsifi bilan taqqoslang. Mos ko‘nikmalarni va CV’da uchramagan talablarni ko‘ring.

Match a PDF or Word CV against 853 job descriptions and inspect both overlapping and missing skills.

When a new CV file is being read, the previous matches, comparison and downloads are cleared. Only the newest CV upload or manual edit is used; an older file finishing later cannot overwrite it. If reading fails, retry the file or enter text. The CV upload protections do not change ranking. Use text-bearing PDF, DOCX or TXT CVs; image-only scans and OCR are not supported in this app. For a simple English negative-list paragraph followed by a clearly separated experience paragraph, the importer can preserve the boundary. Ordinary line wraps are not automatically independent clauses. Check and edit extracted PDF text before relying on the results; nearby lines, complex layouts, and comma-list negation can remain ambiguous.

A vacancy comparison can recognize an explicit `Required: Python, Docker` or `Talab qilinadi: Python, Docker` list when all list items are known skill names. Explicit optional and not-required headings are handled separately. Mixed, unknown or conflicting wording is not expanded into implied requirements; the existing direct evidence rules still apply. A skill absent from CV text is not proof that a person lacks it.

## Run the web app

Python 3.11+ and curl are sufficient. Run from the repository root.

```bash
./start-web.sh
```

Open http://127.0.0.1:8917/ in a recent browser. Ctrl+C stops this server. To change the port use `PORT=9000 ./start-web.sh`. Windows users can run `python serve_web.py`.

Large browser assets live outside Git. The launcher retrieves missing assets on demand from [the manifest](web-assets.json) and checks SHA-256. `./start-web.sh --prepare` downloads and verifies the declared files in advance. Third-party models, maps and voice services loaded directly by browser code can still require an internet connection. The server listens on loopback only. The demo processes inputs in the browser. Optional browser speech recognition can use the platform's voice service.

See [webapp/README.md](webapp/README.md) for deployment notes and credits.
