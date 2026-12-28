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
   value:selector==='#cv'?sample:'',checked:false,disabled:false,textContent:'',innerHTML:'',className:'',listeners:{},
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
 ["question","Required: Python, Docker?",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker"]}],
 ["alternative","Required: Python or Docker",{"required":["python"],"optional":[],"not_required":[],"unspecified":["docker"]}],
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
