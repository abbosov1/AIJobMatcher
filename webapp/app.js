import {$,html,esc,load,notice,save,bar} from './tools.js'
import {read} from './reader.js'
const {items,skills}=await load('jobs.json')
const sample='Python, SQL, machine learning, data science, pandas va Docker bilan 2 yil tajriba.'
html('#work',`<div class="split"><div class="stack">
<form class="stack panel" id="form"><div class="between"><h2>Rezyume</h2><button type="button" id="sample" class="light sm">Namuna</button></div>
<label>PDF, DOCX yoki TXT<input id="file" type="file" accept=".pdf,.docx,.txt"></label>
<label>Tajriba va ko‘nikmalar<textarea id="cv" required rows="5" maxlength="6000">${sample}</textarea></label><small>6 000 belgigacha. Kontaktlarni kiritish shart emas. PDF’dan olingan matnni tekshiring: satr va abzats chegaralari har doim ham aniq tiklanmaydi.</small>
<label>Lavozim filtri<input type="search" id="title" placeholder="Masalan, analyst"></label>
<label><input type="checkbox" id="e5"> E5 semantik tahlili · 150 MB</label><button id="match">Mos lavozimlarni topish →</button></form>
<aside id="skills" class="panel"></aside><div class="panel stack"><h2>O‘z vakansiyangiz</h2><label>Vakansiya talablarini joylang<textarea id="target" rows="4" placeholder="Python, ML, SQL, Kubernetes…"></textarea></label><button class="light" id="compare">CV bilan solishtirish</button><div id="diff"></div></div></div>
<div class="panel"><div class="between"><h2>Mos lavozimlar</h2><button class="sm light" id="save">TXT ↓</button></div><small id="summary"></small><div id="matches"></div></div></div>`)
import {normal,extract,cvEvidence,lexicalScore,roleEvidence,eligibleResult} from './skills.mjs'
const find=t=>extract(t,skills)
let revision=0,uploadRevision=0,uploading=false,matching=false
let vec,results=[],resultTexts=[]
const tags=list=>list.map(k=>`<span class="badge">${esc(k)}</span>`).join('')||'—'
function roleText(role,user,i){
 const yes=role.skills.filter(k=>user.has(k)),no=role.skills.filter(k=>!user.has(k))
 return [`${i+1} · ${role.company??''}`,role.title??'','CV’da va matnda uchraydi',
  `${yes.length} / ${role.skills.length}`,yes.join(', ')||'—',
  'CV’da uchramadi · '+(no.join(', ')||'—')].join('\n')
}
function compare(keys,user){
 let yes=keys.filter(k=>user.has(k)),no=keys.filter(k=>!user.has(k))
 return `${bar('CV’da va matnda uchraydi',yes.length/Math.max(1,keys.length),yes.length+' / '+keys.length)}${tags(yes)}<small>CV’da uchramadi · ${esc(no.join(', ')||'—')}</small>`
}

$('#skills').insertAdjacentHTML('afterend','<section id="plan" class="panel stack"><h2>Qaysi ko‘nikma ko‘proq kerak?</h2><small>Mos tavsiflarda bor, CV matnida uchramagan ko‘nikmalar. Bu majburiy talab yoki amalda yo‘q ko‘nikma degani emas.</small><div id="gaps"></div><button class="compact" id="planSave">Rejani olish · TXT</button></section>')
function learningPlan(user){
 const gap=new Map()
 for(const r of results)for(const k of new Set(r.skills)){
  if(!user.has(k))gap.set(k,(gap.get(k)||0)+1)
 }
 const list=[...gap.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6)
 html('#gaps',list.map(([k,n])=>bar(esc(k),n/results.length,n+' / '+results.length)).join('')||(results.length?'Qo‘shimcha talab aniqlanmadi.':'Avval mos lavozimni toping.'))
 $('#planSave').disabled=!list.length
 $('#planSave').onclick=()=>save('skills.txt',list.map(([k,n])=>`[ ] ${k} · ${n} / ${results.length}\n    Amaliy misol ____________________`).join('\n'))
}
function syncControls(){
 $('#match').disabled=uploading||matching
 $('#compare').disabled=uploading
}
function clearResults(summary){
 results=[];resultTexts=[];$('#matches').dataset.roleExportFirst='';$('#diff').replaceChildren();$('#skills').replaceChildren()
 $('#planSave').disabled=true;$('#planSave').onclick=null;$('#save').disabled=true
 $('#gaps').textContent='Qayta qidiring.'
 $('#summary').textContent=summary;$('#matches').replaceChildren()
}
function invalidate(summary='Ma’lumot o‘zgardi. Qayta qidiring.'){
 revision++;matching=false;clearResults(summary);syncControls()
}
function cancelUpload(){
 uploadRevision++;uploading=false;$('#file').value=''
}
$('#cv').addEventListener('input',()=>{
 cancelUpload();invalidate();notice('')
})
for(const selector of ['#title','#e5'])$(selector).addEventListener('input',()=>{
 invalidate(uploading?'Fayl o‘qilmoqda…':undefined)
 if(!uploading)notice('')
})

async function match(){
 if(uploading)return
 const token=++revision
 matching=true;clearResults('Hisoblanmoqda…');syncControls();notice('')
 try{
 const original=$('#cv').value.trim(),q=cvEvidence(original,skills),user=new Set(find(q)),title=$('#title').value.toLowerCase().trim()
 if(!original)throw Error('Matn kiriting')
 let query,method='Ko‘nikma va kalit so‘z'
 html('#skills','<h2>CV’da uchragan ko‘nikmalar</h2>'+tags([...user]))
 if($('#e5').checked&&q){
  notice('E5 yuklanmoqda. Dastlabki hisob biroz vaqt oladi…')
  try{
   const encoder=await import('./e5.bundle.js')
   if(!vec){let data=await(await fetch('jobs.bin')).arrayBuffer();vec={s:new Float32Array(data,0,items.length),v:new Int8Array(data,4*items.length)}}
   query=await encoder.encode(q.slice(0,1200),true);if(token!==revision)return;method='E5 va ko‘nikmalar';notice('')
  }catch(e){if(token!==revision)return;$('#e5').checked=false;notice('E5 yuklanmadi. Kalit so‘zlar bo‘yicha natijalar chiqdi.',true)}
 }
 const terms=new Set(normal(q).split(' ').filter(w=>w.length>2))
 results=items.map((r,i)=>{
  let yes=r.skills.filter(k=>user.has(k)).length
  let score=lexicalScore(q,user,r,terms)
  if(query){let v=0;for(let j=0;j<384;j++)v+=vec.v[i*384+j]*query[j];score=v*vec.s[i]+.14*yes/Math.max(1,user.size)}
  return {...r,score}
 }).filter(r=>eligibleResult(r,title)).sort((a,b)=>b.score-a.score).slice(0,12)
 learningPlan(user)
 $('#summary').textContent=method+' · '+results.length+' ta natija'
 html('#matches',results.map((r,i)=>`<article class="result"><small>${i+1} · ${esc(r.company)}</small><h3>${esc(r.title)}</h3>${compare(r.skills,user)}</article>`).join('')||'<p>Moslik yo‘q. Ko‘nikmalarni aniqlashtiring yoki E5’ni tanlang.</p>')
 resultTexts=results.map((r,i)=>roleText(r,user,i))
 $('#matches').dataset.roleExportFirst=resultTexts[0]||''
 $('#save').disabled=!resultTexts.length
 }catch(e){
  if(token===revision){clearResults('Qayta qidiring.');notice(e.message||String(e),true)}
 }finally{
  if(token===revision){matching=false;syncControls()}
 }
}
$('#file').onchange=async e=>{
 const file=e.target.files?.[0]
 if(!file)return // Dismissing the chooser does not begin a new upload.
 const upload=++uploadRevision
 uploading=true;$('#cv').value=''
 invalidate('Fayl o‘qilmoqda…');notice('Fayl o‘qilmoqda…')
 try{
  const parts=await read(file,null,msg=>{if(upload===uploadRevision)notice(msg)})
  if(upload!==uploadRevision)return
  $('#cv').value=parts.map(x=>x.text).join('\n').slice(0,6000)
  uploading=false;syncControls();await match()
 }catch(e){
  if(upload!==uploadRevision)return
  uploading=false;$('#file').value='';syncControls();clearResults('Fayl o‘qilmadi. Qayta urinib ko‘ring.')
  notice(e.message||String(e),true)
 }
}
$('#form').onsubmit=async e=>{e?.preventDefault();if(!uploading&&!matching)await match()}
$('#sample').onclick=async()=>{
 cancelUpload();$('#cv').value=sample;$('#title').value='';await match()
}
$('#target').oninput=()=>$('#diff').replaceChildren()
$('#compare').onclick=()=>{
 if(uploading)return
 const groups=roleEvidence($('#target').value,skills),user=new Set(find(cvEvidence($('#cv').value,skills)))
 const labels={required:'Aniq majburiy deb yozilgan',optional:'Ixtiyoriy yoki afzal',not_required:'Talab qilinmaydi deb yozilgan',unspecified:'Talab darajasi noaniq'}
 html('#diff',Object.entries(groups).filter(([,keys])=>keys.length).map(([group,keys])=>
   '<section><h3>'+labels[group]+'</h3>'+(group==='not_required'?tags(keys):compare(keys,user))+'</section>'
 ).join('')||'Ro‘yxatdan tanish ko‘nikma topilmadi.')
}
$('#save').onclick=()=>{if(!$('#save').disabled&&resultTexts.length)save('roles.txt',resultTexts.join('\n'))}
await match()
