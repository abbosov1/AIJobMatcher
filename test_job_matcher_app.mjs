import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {roleEvidence,extract} from './webapp/skills.mjs'
import {SourceTextModule,createContext} from 'node:vm'

const source=name=>readFileSync(new URL('./webapp/'+name,import.meta.url),'utf8')
const sample='Python, SQL, machine learning, data science, pandas va Docker bilan 2 yil tajriba.'
const skills=['python','sql','docker','machine learning','javascript','java','excel']
const items=[
 {title:'Python developer',company:'Fictional A',skills:['python','sql']},
 {title:'Java developer',company:'Fictional B',skills:['java']},
 {title:'Frontend developer',company:'Fictional C',skills:['javascript']},
 {title:'Data analyst',company:'Fictional D',skills:['excel','sql']}
]
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
async function app(catalog={skills,items}){
 const elements=new Map(),downloads=[],blobs=new Map()
 const $=selector=>{
  if(!elements.has(selector))elements.set(selector,{
   value:selector==='#cv'?sample:'',checked:false,disabled:false,textContent:'',innerHTML:'',className:'',listeners:{},dataset:{},
   tagName:['#sample','#match','#compare','#save','#planSave'].includes(selector)?'BUTTON':'INPUT',
   get innerText(){return this.innerHTML},replaceChildren(){this.textContent='';this.innerHTML=''},
   addEventListener(event,handler){this.listeners[event]=handler},insertAdjacentHTML(){}
  })
  return elements.get(selector)
 }
 const context=createContext({
  console:{warn(){}},Blob,URL:{createObjectURL(blob){const url='blob:'+blobs.size;blobs.set(url,blob);return url},revokeObjectURL(){}},
  document:{querySelector:$,createElement(){return {click(){downloads.push({name:this.download,blob:blobs.get(this.href)})}}}},
  setTimeout(){},fetch:async name=>{assert.equal(name,'jobs.json');return {ok:true,json:async()=>catalog}}
 })
 const modules=new Map(['app.js','tools.js','reader.js','skills.mjs'].map(name=>[name,new SourceTextModule(source(name),{context,identifier:name})]))
 const entry=modules.get('app.js');await entry.link(spec=>modules.get(spec.slice(2)));await entry.evaluate()
 const event=selector=>({target:$(selector),currentTarget:$(selector),preventDefault(){}})
 const upload=(gate,name='cv.txt')=>{ $('#file').files=[{name,size:100,text:()=>gate.promise}];return $('#file').onchange(event('#file'))}
 const input=(selector,value)=>{$(selector).value=value;$(selector).listeners.input?.()}
 const click=selector=>$(selector).onclick?.(event(selector))
 const search=()=>$('#form').onsubmit(event('#form'))
 return {$,upload,input,click,search,event,downloads}
}
test('the latest uploaded CV wins, regardless of completion order',async()=>{
 const a=await app(),old=deferred(),latest=deferred()
 const p=a.upload(old),q=a.upload(latest);latest.resolve('JavaScript');await q
 const current=a.$('#matches').innerHTML;assert.match(current,/Frontend developer/)
 old.resolve('Python');await p
 assert.equal(a.$('#cv').value,'JavaScript');assert.equal(a.$('#matches').innerHTML,current)
})
test('pending upload clears old results and disables export, comparison and search',async()=>{
 const a=await app(),gate=deferred();assert.match(a.$('#matches').innerHTML,/Python developer/)
 const p=a.upload(gate)
 try{
  assert.equal(a.$('#cv').value,'');assert.equal(a.$('#matches').innerHTML,'')
  for(const id of ['#save','#planSave','#compare','#match'])assert.equal(a.$(id).disabled,true,id)
  a.click('#save');a.click('#planSave');assert.equal(a.downloads.length,0)
 }finally{gate.resolve('JavaScript');await p}
 assert.equal(a.$('#match').disabled,false);assert.equal(a.$('#compare').disabled,false)
 assert.equal(a.$('#save').disabled,false);assert.match(a.$('#matches').innerHTML,/Frontend developer/)
 a.click('#save');assert.match(await a.downloads[0].blob.text(),/Frontend developer/)
})
test('manual CV changes supersede pending upload',async()=>{
 const a=await app(),gate=deferred(),p=a.upload(gate)
 a.input('#cv','Java');await a.search();const current=a.$('#matches').innerHTML
 gate.resolve('Python');await p
 assert.equal(a.$('#cv').value,'Java');assert.equal(a.$('#matches').innerHTML,current)
 assert.match(current,/Java developer/)
})
test('sample selection supersedes pending upload',async()=>{
 const a=await app(),gate=deferred(),p=a.upload(gate)
 await a.click('#sample');gate.resolve('JavaScript');await p
 assert.equal(a.$('#cv').value,sample);assert.match(a.$('#matches').innerHTML,/Python developer/)
})
test('old error cannot replace newer successful upload notice or results',async()=>{
 const a=await app(),old=deferred(),latest=deferred(),p=a.upload(old),q=a.upload(latest)
 latest.resolve('JavaScript');await q;const notice=a.$('#notice').textContent,current=a.$('#matches').innerHTML
 old.reject(Error('old read failed'));await p
 assert.equal(a.$('#notice').textContent,notice);assert.equal(a.$('#matches').innerHTML,current)
})
test('current failed read does not expose previous CV results or downloads',async()=>{
 const a=await app(),gate=deferred(),p=a.upload(gate)
 gate.reject(Error('current read failed'));await p
 assert.match(a.$('#notice').textContent,/current read failed/);assert.equal(a.$('#cv').value,'')
 assert.equal(a.$('#matches').innerHTML,'');assert.equal(a.$('#save').disabled,true)
 assert.equal(a.$('#match').disabled,false);a.click('#save');assert.equal(a.downloads.length,0)
})
test('filter changes during upload apply to the completed new CV',async()=>{
 const a=await app(),gate=deferred(),p=a.upload(gate)
 a.input('#title','Frontend');gate.resolve('JavaScript Python');await p
 assert.match(a.$('#matches').innerHTML,/Frontend developer/);assert.doesNotMatch(a.$('#matches').innerHTML,/Python developer/)
})
test('dismissing the file chooser does not disturb a valid result',async()=>{
 const a=await app(),current=a.$('#matches').innerHTML,notice=a.$('#notice').textContent
 a.$('#file').files=[];await a.$('#file').onchange(a.event('#file'))
 assert.equal(a.$('#matches').innerHTML,current);assert.equal(a.$('#notice').textContent,notice)
})
test('typed and uploaded equivalent CVs preserve the same ranking and evidence',async()=>{
 const a=await app(),b=await app(),gate=deferred()
 a.input('#cv','JavaScript Python SQL');await a.search()
 const p=b.upload(gate);gate.resolve('JavaScript Python SQL');await p
 for(const id of ['#matches','#skills','#gaps'])assert.equal(a.$(id).innerHTML,b.$(id).innerHTML,id)
 assert.equal(a.$('#summary').textContent,b.$('#summary').textContent)
 a.$('#target').value=b.$('#target').value='Python required, JavaScript optional'
 a.click('#compare');b.click('#compare');assert.equal(a.$('#diff').innerHTML,b.$('#diff').innerHTML)
})

// Vocabulary from the published 112595-byte jobs.json snapshot at HF commit
// 042be52e3bc976d6ea17a588388903fa1247092a (SHA-256
// ff6f81176580382749902806b3bef34c5c9a3c77093484abdb0f85f93e1ab700).
// Tests remain offline and contain no personal CV or live vacancy claims.
const fullVocabulary=["python","java","sql","mysql","javascript","typescript","c#","c++","excel","sales","analysis","recruiting","figma","marketing","accounting","finance","customer service","leadership","communication","testing","aws","azure","docker","kubernetes","linux","git","react","node.js","java spring","spring","go","machine learning","ai","deep learning","tableau","power bi","postgresql","design","analytics","security","management","data science","cloud","product management","engineering","devops","software","django","fastapi","nlp","pandas","tensorflow","pytorch","spark","hadoop"]
const requirementTargets=[
 ["en-live","Fictional backend vacancy. Required: Python, FastAPI, PostgreSQL, Docker, Kubernetes. Git experience helpful.",{"required":["python","fastapi","postgresql","docker","kubernetes"],"unspecified":["git"]}],
 ["en-explicit","Required: Python, Docker, Postgres. Preferred: Git, SQL.",{"required":["python","docker","postgresql"],"optional":["git","sql"]}],
 ["en-headings","Vacancy overview\nMandatory:\n- Python\n- Node.js\n- Git\nOptional:\n- Docker\n- SQL",{"required":["python","node.js","git"],"optional":["docker","sql"]}],
 ["en-negated","Required: Python, Docker. Not required: Kubernetes, Git.",{"required":["python","docker"],"not_required":["kubernetes","git"]}],
 ["uz-explicit","Majburiy: Python, PostgreSQL, FastAPI. Ixtiyoriy: Git, Docker.",{"required":["python","postgresql","fastapi"],"optional":["git","docker"]}],
 ["uz-headings","Vacansiya tavsifi\nTalab qilinadi:\n• Python\n• SQL\n• Django\nAfzal:\n• Docker\n• Git",{"required":["python","sql","django"],"optional":["docker","git"]}],
 ["uz-negated","Shart: Python, Docker. Shart emas: Kubernetes, Git.",{"required":["python","docker"],"not_required":["kubernetes","git"]}],
 ["ru-explicit","Требуется: Python, PostgreSQL, FastAPI. Желательно: Git, Docker.",{"required":["python","postgresql","fastapi"],"optional":["git","docker"]}],
 ["ru-headings","Описание вакансии\nОбязателен:\n- Python\n- SQL\n- Django\nЖелательно:\n- Docker\n- Git",{"required":["python","sql","django"],"optional":["docker","git"]}],
 ["ru-negated","Требуется: Python, Docker. Не требуется: Kubernetes, Git.",{"required":["python","docker"],"not_required":["kubernetes","git"]}],
 ["mixed-conflict","Required: Python, Docker; Optional: Docker, Git.",{"required":["python"],"optional":["git"],"unspecified":["docker"]}]
]
const requirementControls=[
 ["bare","Python, Docker, SQL",{"required":[],"optional":[],"not_required":[],"unspecified":["python","sql","docker"]}],
 ["mixed-inline","Required: Python, Docker optional, Git",{"required":["python"],"optional":["docker"],"not_required":[],"unspecified":["git"]}],
 ["mixed-inline-negated","Required: Python, Docker not required, Git",{"required":["python"],"optional":[],"not_required":["docker"],"unspecified":["git"]}],
 ["prose","Required: Python, Docker is helpful, Git",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker","git"]}],
 ["mixed-list-unrecognized","Required: Python, Docker and company-specific tooling",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker"]}],
 ["semicolon","Python required; Docker optional; Git not required",{"required":["python"],"optional":["docker"],"not_required":["git"],"unspecified":[]}],
 ["near-heading","We discussed the required: Python, Docker",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker"]}],
 ["question","Required: Python, Docker?",{"required":[],"optional":[],"not_required":[],"unspecified":["python","docker"]}],
 ["alternative","Required: Python or Docker",{"required":[],"optional":[],"not_required":[],"unspecified":["python","docker"]}],
 ["negated-heading","Not required: Python is helpful, Docker",{"required":[],"optional":[],"not_required":["python"],"unspecified":["docker"]}],
 ["untagged","Skills: Python, Docker, Git",{"required":[],"optional":[],"not_required":[],"unspecified":["python","docker","git"]}],
 ["postfix","Python is required, Docker is preferred",{"required":["python"],"optional":["docker"],"not_required":[],"unspecified":[]}],
 ["conflict","Python required; Python optional; Docker",{"required":[],"optional":[],"not_required":[],"unspecified":["python","docker"]}],
 ["ru-single","Python требуется; Docker желательно; SQL не требуется",{"required":["python"],"optional":["docker"],"not_required":["sql"],"unspecified":[]}],
 ["uz-single","Python shart; Docker afzal; Git shart emas",{"required":["python"],"optional":["docker"],"not_required":["git"],"unspecified":[]}],
 ["negative-cv","Python is not required; Docker optional; SQL",{"required":[],"optional":["docker"],"not_required":["python"],"unspecified":["sql"]}],
 ["explicit-semicolon-bound","Required: Python; Docker; Git",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker","git"]}],
 ["mixed-newline","Required:\nPython\nDocker optional\nGit",{"required":[],"optional":["docker"],"not_required":[],"unspecified":["python","git"]}],
 ["quoted","The phrase 'Required: Python, Docker' is an example.",{"required":[],"optional":[],"not_required":[],"unspecified":["python"]}],
 ["body-prefix","Required qualifications include Python and Docker. Git is helpful.",{"required":[],"optional":[],"not_required":[],"unspecified":["python","docker","git"]}]
]
function canonicalGroups(value){
 return Object.fromEntries(['required','optional','not_required','unspecified'].map(group=>[group,[...(value[group]||[])].sort()]))
}
for(const [id,text,expected] of requirementTargets)test('explicit list: '+id,()=>{
 const actual=roleEvidence(text,fullVocabulary)
 assert.deepEqual(canonicalGroups(actual),canonicalGroups(expected))
 assert.deepEqual(Object.values(actual).flat().sort(),extract(text,fullVocabulary).sort())
})
for(const [id,text,expected] of requirementControls)test('requirement evidence control: '+id,()=>{
 assert.deepEqual(roleEvidence(text,fullVocabulary),expected)
})
test('own vacancy clearly shows the missing mandatory skill using the actual vocabulary',async()=>{
 const a=await app({skills:fullVocabulary,items})
 a.input('#cv','Fictional profile: backend developer. Python, FastAPI, Django, PostgreSQL, REST APIs, Docker, Git. Built a toy inventory API and wrote unit tests. No contact details.')
 await a.search()
 const results=a.$('#matches').innerHTML
 a.$('#target').value=requirementTargets[0][1]
 a.click('#compare')
 const groups=a.$('#diff').innerHTML.split('</section>')
 assert.match(groups[0],/Aniq majburiy deb yozilgan/)
 assert.match(groups[0],/4 \/ 5/)
 for(const key of ['python','docker','postgresql','fastapi'])assert.match(groups[0],new RegExp('>'+key+'<'))
 assert.match(groups[0],/CV’da uchramadi · kubernetes/)
 assert.doesNotMatch(groups[0],/>git</)
 assert.match(groups[1],/Talab darajasi noaniq/)
 assert.match(groups[1],/>git</)
 assert.equal(a.$('#matches').innerHTML,results)
})
test('bounded repeated list delimiters remain deterministic and conservative',()=>{
 const malformed='Required: Python,'+','.repeat(5982)
 const repeated=('Required: Python, Docker; ').repeat(220)
 assert.deepEqual(roleEvidence(malformed,fullVocabulary),{required:['python'],optional:[],not_required:[],unspecified:[]})
 assert.deepEqual(roleEvidence(repeated,fullVocabulary),{required:['python','docker'],optional:[],not_required:[],unspecified:[]})
})


// Actual public sample result rows observed at revision 413bb136 (read-only
// browser, no personal CV). Fixture retains matched/missing order as displayed;
// tests are offline and do not assert this historical catalog is current jobs.
const exportRows=[
 [
  "Tempus",
  "Engineering Lead - Analytics Platform",
  "data science, docker, machine learning, python",
  "ai, analysis, analytics, aws, design, engineering, software"
 ],
 [
  "StrongArm Technologies",
  "Senior Data Analyst",
  "python, sql",
  "analysis, analytics, design, engineering, excel, security, tableau"
 ],
 [
  "Intel",
  "System Software Development Engineer - Entry Level",
  "docker, machine learning, python",
  "cloud, design, engineering, java, kubernetes, linux, management, software, testing"
 ],
 [
  "Springboard",
  "Career Coach Waitlist (Part-time/Contract/US Remote)",
  "data science, machine learning",
  "communication, customer service, design, recruiting"
 ],
 [
  "Segrera Associates",
  "Senior Full Stack Software Engineer- Remote",
  "docker, python, sql",
  "aws, cloud, communication, design, django, engineering, finance, git, javascript, postgresql, react, software, testing, typescript"
 ],
 [
  "Brains Workgroup",
  "Programmer Analyst with R Consultant",
  "sql",
  "testing"
 ],
 [
  "Facebook App",
  "Analytics Manager",
  "python, sql",
  "analysis, analytics, engineering, leadership, management, recruiting, testing"
 ],
 [
  "Hired",
  "Software Engineer",
  "docker, sql",
  "azure, communication, engineering, git, go, java, javascript, marketing, security, software"
 ],
 [
  "Publicis Groupe",
  "Front-End Engineer/UI Developer",
  "docker, sql",
  "aws, cloud, communication, design, git, javascript, marketing, react, testing, typescript"
 ],
 [
  "Hughes Private Capital LLC",
  "Software Engineer",
  "docker, python",
  "aws, communication, design, engineering, java, javascript, leadership, linux, management, recruiting, security, software, spring, testing"
 ],
 [
  "eclaro",
  "Systems Programmer",
  "sql",
  "design, management, security"
 ],
 [
  "Dispatch",
  "Software Engineer - Reno, NV",
  "python",
  "engineering, java, react, software"
 ]
]
const roleRows=exportRows.map(([company,title,yes,no])=>({company,title,skills:[...yes.split(', '),...no.split(', ')]}))
const expectedExport=exportRows.map(([company,title,yes,no],i)=>[
 `${i+1} · ${company}`,title,'CV’da va matnda uchraydi',
 `${yes.split(', ').length} / ${yes.split(', ').length+no.split(', ').length}`,yes,'CV’da uchramadi · '+no
].join('\n'))
test('role TXT and top copy preserve boundaries for all 12 observed public sample roles; plan unchanged',async()=>{
 const a=await app({skills:fullVocabulary,items:roleRows})
 assert.equal(a.$('#summary').textContent,'Ko‘nikma va kalit so‘z · 12 ta natija')
 a.click('#save');a.click('#planSave')
 assert.equal(a.downloads[0].name,'roles.txt')
 assert.equal(await a.downloads[0].blob.text(),expectedExport.join('\n'))
 assert.equal(a.$('#matches').dataset.roleExportFirst,expectedExport[0])
 assert.equal(a.downloads[1].name,'skills.txt')
 assert.equal(await a.downloads[1].blob.text(),[['design',8],['engineering',8],['software',6],['testing',6],['communication',5],['aws',4]].map(([k,n])=>`[ ] ${k} · ${n} / 12\n    Amaliy misol ____________________`).join('\n'))
})
test('role export single/missing-none and no matched skill; search/cv/failed results invalidate snapshot',async()=>{
 const catalog={skills,items:[{title:'Python',company:'Fictional',skills:['python']},{title:'Python manager',company:'Fictional 2',skills:['java']}]}
 const a=await app(catalog)
 a.click('#save')
 assert.equal(await a.downloads[0].blob.text(),'1 · Fictional\nPython\nCV’da va matnda uchraydi\n1 / 1\npython\nCV’da uchramadi · —\n2 · Fictional 2\nPython manager\nCV’da va matnda uchraydi\n0 / 1\n—\nCV’da uchramadi · java')
 a.input('#title','manager')
 assert.equal(a.$('#matches').dataset.roleExportFirst,'')
 assert.equal(a.$('#save').disabled,true)
 a.click('#save');assert.equal(a.downloads.length,1)
 await a.search()
 assert.equal(a.$('#matches').dataset.roleExportFirst,'1 · Fictional 2\nPython manager\nCV’da va matnda uchraydi\n0 / 1\n—\nCV’da uchramadi · java')
 a.input('#cv','')
 assert.equal(a.$('#matches').dataset.roleExportFirst,'')
 await a.search();a.click('#save')
 assert.equal(a.$('#save').disabled,true)
 assert.equal(a.downloads.length,1)
 a.input('#cv','Python')
 a.input('#title','nonexistent')
 await a.search();a.click('#save')
 assert.equal(a.$('#matches').dataset.roleExportFirst,'')
 assert.equal(a.$('#save').disabled,true)
 assert.equal(a.downloads.length,1)
})

test('closed required alternatives in EN UZ RU are not individual mandatory skills',()=>{
 const cases=[
  ["Required: Django or FastAPI.",[],["django","fastapi"]],
  ["Shart: Django yoki FastAPI.",[],["django","fastapi"]],
  ["Требуется: Django или FastAPI.",[],["django","fastapi"]],
  ["Django or FastAPI required.",[],["django","fastapi"]],
  ["Required: Python or Docker or Git.",[],["python","docker","git"]],
  ["Required: Python. Required: Python or Docker.",["python"],["docker"]],
  ["Required: Python or Docker; Docker required.",["docker"],["python"]],
  ["Required: Python. For serving, Django or FastAPI.",["python"],["django","fastapi"]],
  ["Required: Django, FastAPI.",["django","fastapi"],[]],
  ["Required: PostgreSQL or Postgres.",["postgresql"],[]],
  ["Required: Django/FastAPI.",["django"],["fastapi"]],
  ["Required: Django or FastAPI and internal tooling.",["django"],["fastapi"]],
  ["Required: Python, Docker or Git.",["python"],["docker","git"]]
 ]
 for(const [text,required,unspecified] of cases)
  assert.deepEqual(roleEvidence(text,fullVocabulary),{required,optional:[],not_required:[],unspecified},text)
 assert.deepEqual(roleEvidence("Docker not required; Python required.",fullVocabulary),
  {required:["python"],optional:[],not_required:["docker"],unspecified:[]})
 assert.deepEqual(roleEvidence("Optional: Django or FastAPI.",fullVocabulary),
  {required:[],optional:["django"],not_required:[],unspecified:["fastapi"]})
 assert.deepEqual(roleEvidence("Not required: Django or FastAPI.",fullVocabulary),
  {required:[],optional:[],not_required:["django"],unspecified:["fastapi"]})
})
test('Docker-only fictional CV does not show a false mandatory Python gap for an OR clause',async()=>{
 const a=await app({skills:fullVocabulary,items})
 a.input('#cv','Docker');await a.search()
 const results=a.$('#matches').innerHTML
 a.$('#target').value='Required: Python or Docker'
 a.click('#compare')
 assert.doesNotMatch(a.$('#diff').innerHTML,/Aniq majburiy deb yozilgan/)
 assert.match(a.$('#diff').innerHTML,/Talab darajasi noaniq/)
 assert.equal(a.$('#matches').innerHTML,results)
 a.$('#target').value='Required: Python, Docker'
 a.click('#compare')
 assert.match(a.$('#diff').innerHTML,/Aniq majburiy deb yozilgan/)
 assert.match(a.$('#diff').innerHTML,/1 \/ 2/)
 assert.match(a.$('#diff').innerHTML,/CV’da uchramadi · python/)
})

const qualified=JSON.parse(readFileSync(new URL('./role_qualified_cases.json',import.meta.url)))
test('raw qualified clauses stay unspecified while separate definite evidence survives',()=>{
 for(const c of qualified.cases){
  const actual=roleEvidence(c.text,qualified.vocabulary)
  assert.deepEqual(actual,c.after,c.text)
  assert.deepEqual(Object.values(actual).flat().sort(),extract(c.text,qualified.vocabulary).sort(),c.text)
 }
})
test('pasted qualified evidence changes the comparison only, not role ranking or exports',async()=>{
 const a=await app({skills:qualified.vocabulary,items:[
  {title:'Engineer',company:'Fictional A',skills:['docker','python']},
  {title:'Analyst',company:'Fictional B',skills:['docker','sql']}
 ]})
 a.input('#cv','Docker');await a.search()
 const baseline=[a.$('#skills').innerHTML,a.$('#matches').innerHTML,a.$('#gaps').innerHTML]
 a.click('#save');a.click('#planSave')
 assert.equal(a.downloads.length,2)
 const saved=await Promise.all(a.downloads.map(d=>d.blob.text()))
 for(const c of qualified.cases){
  a.$('#target').value=c.text
  a.click('#compare')
  const d=a.$('#diff').innerHTML
  for(const [group,label] of Object.entries({required:'Aniq majburiy deb yozilgan',optional:'Ixtiyoriy yoki afzal',not_required:'Talab qilinmaydi deb yozilgan',unspecified:'Talab darajasi noaniq'})){
   const section=d.split('</section>').find(s=>s.includes(label))
   assert.equal(Boolean(section),Boolean(c.after[group].length),c.text+' '+group)
   if(section)for(const skill of c.after[group])assert.ok(section.includes(skill),c.text+' '+skill)
  }
  assert.deepEqual([a.$('#skills').innerHTML,a.$('#matches').innerHTML,a.$('#gaps').innerHTML],baseline)
 }
 a.click('#save');a.click('#planSave')
 assert.deepEqual(await Promise.all(a.downloads.slice(2).map(d=>d.blob.text())),saved)
})
