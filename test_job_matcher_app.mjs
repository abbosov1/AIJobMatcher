import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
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
async function app(){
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
  setTimeout(){},fetch:async name=>{assert.equal(name,'jobs.json');return {ok:true,json:async()=>({skills,items})}}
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
