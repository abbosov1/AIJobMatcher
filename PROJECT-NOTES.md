# Loyiha yangiliklari

## 2027-01-01 · O*NET sinovi talqinining chegarasi

`onet_role_probe.json` faylida 12 so‘rov va 12 turli mo‘ljallangan kasb kodi bor. Har bir tilda to‘rt so‘rov, lekin tillar orasida bir xil kasb kodi yo‘q: shu sabab til ta’sirini kasb va vazifa murakkabligidan alohida baholab bo‘lmaydi. Oldingi natijalar saqlangan: umumiy recall@3 11/12, o‘zbekcha 3/4; hit@1 mos ravishda 10/12 va 2/4. E5 va ko‘nikma ustamasining alohida natijalari o‘lchanmagan. Fayldagi `queries[].language` bo‘yicha `relevant` kodlarini guruhlab kesishmani tekshirish mumkin; har bir juftlikda 0. [ROLE_EVIDENCE_REPORT.md](ROLE_EVIDENCE_REPORT.md) keyingi mustaqil, bir xil vazifalarning uch tildagi baholash rejasini izohlaydi. Yangi inferensiya, model, ma’lumot yoki yorliq yo‘q; ishga qabul ehtimoli baholanmagan. Mahalliy HTML reviziyasi tekshirilmagan.

## 2026-12-31 · Vergulli aniq inkor ro‘yxati

`No experience with Python, Docker, or SQL. Built a tool with Git.` endi faqat Git dalilini qoldiradi. O‘zbek va rus tillarida ham yakuniy bog‘lovchisi bor kamida uchta noyob tanilgan ko‘nikmadan iborat yopiq inkor ro‘yxati chiqarib tashlanadi. Ikki elementli vergulli ro‘yxat, noma’lum element, savol, murakkab gap yoki satr oralig‘i avvalgi qoida bilan qoladi. Keyingi alohida ijobiy dalil saqlanadi. `python -m unittest test_cv_evidence` va `node --test test_cv_evidence.mjs`, `python verify_cv_negative_lists_browser.py` sintetik regressiya. E5, vaznlar va haqiqiy CV aniqligi o‘zgargani haqida da’vo yo‘q; mahalliy HTML reviziyasi tekshirilmagan.

## 2026-12-30 · PDF matnidagi inkor va keyingi abzats

Matnli PDF’da `No experience with Python or Docker` alohida abzatsdan keyin `Built a tool with Git.` bo‘lsa, satr oralig‘i va aniq keyingi ibora mavjud bo‘lganda abzats chegarasi saqlanadi. Oddiy satr o‘rami va ro‘yxat davomi bo‘linmaydi. PDF’dan chiqqan matnni tekshiring: yaqin satrlar, murakkab maket va vergulli inkor ro‘yxati avtomatik tarzda to‘liq tushunilmaydi. `node --experimental-vm-modules --test test_reader.mjs` va `python verify_pdf_paragraphs_browser.py` (Playwright, Chrome, oldingi Git ref va SHA-256 bilan tekshirilgan PDF.js fayllari) sinovlari; haqiqiy CV yoki E5 bahosi emas. Mahalliy HTML reviziyasini chiqarish hali tekshirilmagan.

## 2026-12-26 · Uch tilda ko‘nikmalarni ajratish

CV yoki vakansiyaga `Python, mashinali o‘qitish, Postgres` yozing. Qidiruv bularni Python, machine learning va PostgreSQL bilan bog‘laydi. Python va brauzer uchun bir xil 16 ta sinov bor. `Node.js` alohida JavaScript mosligini qo‘shmaydi.

Tekshirish uchun `python -m unittest test_skills && node --test test_skills.mjs` buyrug‘ini bajaring. Sinovlar ko‘nikma ajratilishini o‘lchaydi. 853 ta tavsifdagi E5 reytingi uchun avvalgi 5 ta so‘rov yetarli baho bermaydi. Qisqartmalar kontekstga qarab boshqa ma’no berishi mumkin.

## 2026-12-22 · Amaliy sinov

CV matnini kiriting. Mos vakansiyalarda ko‘p uchraydigan, CV’da yozilmagan oltitagacha ko‘nikmani toping va tayyorgarlik rejasini yuklang.

Brauzerda 320, 390 va 1 300 px kengliklarda sinov o‘tdi. Model qayta o‘qitilmadi.
