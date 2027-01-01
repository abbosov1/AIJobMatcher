# AI Job Matcher

[Intervyu sahifasi](https://abbosov-ml-portfolio.static.hf.space/lab.html#jobs) · [Web ilova](https://abbosov-ai-job-matcher.static.hf.space/) · [Kod](jobs.py)

853 vakansiya tavsifini E5 orqali indekslaydi. Rezyumega yaqin namunalarni topib, qaysi ko‘nikmalar uchrashini ko‘rsatadi. Test faqat 5 ta yozilgan so‘rovdan iborat. Ball ishga qabul ehtimolini anglatmaydi. Aktiv vakansiya API’si ulanmagan. Model va tokenizer data/ papkasida.

## 2026-yil 22-dekabr

| Ko‘rsatkich | Qiymat |
|---|---:|
| records | 853 |
| probe_queries | 5 |
| title_hit_at_5 | 1 |

## Ishga tushirish

[Web demo](https://abbosov-ai-job-matcher.static.hf.space/) · [Terminal qo‘llanmasi](WEB.md) · [Model va datasetlar](sources.json)

Match a PDF or Word CV against 853 job descriptions and inspect both overlapping and missing skills.

```bash
./start-web.sh
```

## Python tajribasi

Linux va Python 3.12. Katta fayllar birinchi ishga tushishda yuklanadi. Natija `runs/report.json` ichiga yoziladi.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python experiment.py
```

## Manbalar

- [data/jobs.csv](https://huggingface.co/datasets/jacob-hugging-face/job-descriptions/resolve/main/training_data.csv)
- [data/e5.onnx](https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/onnx/model_quantized.onnx)
- [data/tokenizer.json](https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/tokenizer.json)

## Uch tilda ko‘nikmalarni ajratish

CV yoki vakansiyaga `Python, mashinali o‘qitish, Postgres` yozing. Qidiruv bularni Python, machine learning va PostgreSQL bilan bog‘laydi. Python va brauzer uchun bir xil 16 ta sinov bor. `Node.js` alohida JavaScript mosligini qo‘shmaydi.

Sinovlar ko‘nikma ajratilishini o‘lchaydi. 853 ta tavsifdagi E5 reytingi uchun avvalgi 5 ta so‘rov yetarli baho bermaydi. Qisqartmalar kontekstga qarab boshqa ma’no berishi mumkin.

```bash
python -m unittest test_skills && node --test test_skills.mjs
```

### Yopiq vergulli inkor ro‘yxati

`No experience with Python, Docker, or SQL. Built a tool with Git.` kabi kamida uchta alohida tanilgan ko‘nikma va yakuniy bog‘lovchili aniq inkor ro‘yxatida faqat Git dalili qoladi (EN/UZ/RU). Noaniq yoki vergullardan iborat ro‘yxat, savol va murakkab matn avvalgi qoida bilan qoladi; keyingi ijobiy dalil saqlanadi. Bu umumiy til tahlili emas, model o‘zgarmadi.

### Word CV ichidagi tab va satr chegaralari

DOCX faylda tab yordamida ajratilgan ko‘nikmalar, aniq satr uzilishi (Word break/carriage return) va oddiy abzatslar tahrirlanadigan matnda saqlanadi. Bir so‘zning uslubi turlicha bo‘lgan qo‘shni matn qismlari birlashtirilgan holda qoladi. DOCX’dan olingan matnni ham asl hujjat bilan solishtiring. Aniq inkor ro‘yxati bitta satr uzilishidan oldin bog‘lovchi bilan tugasa va keyingi qator bilan faqat tanilgan ko‘nikmalardan iborat yopiq ro‘yxat hosil qilsa, bu ko‘nikmalar ijobiy dalil sifatida olinmaydi. Noaniq vergulli qatorlar, savollar va keyingi alohida ijobiy gaplar avvalgi qoidaga ko‘ra saqlanadi. Bu hujjat importi va tor matn dalili tuzatishi, model yoki haqiqiy CV aniqligi bahosi emas. `python verify_docx_boundaries_browser.py` (Playwright, Chrome va oldingi Git ref) haqiqiy brauzerda yaratilgan test DOCX’larini tekshiradi.
