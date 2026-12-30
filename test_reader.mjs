import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {SourceTextModule,createContext} from 'node:vm'

const source=readFileSync(new URL('./webapp/reader.js',import.meta.url),'utf8')
async function reader(pdfPages=[]){
 const context=createContext({Uint8Array})
 const requests=[]
 let destroyed=false
 context.pdfPages=pdfPages
 context.onDestroy=()=>{destroyed=true}
 // Exercise reader's PDF routing/lifecycle using a deterministic PDF.js boundary.
 // Real PDF/DOCX extraction is separately exercised in staged Chromium.
 const pdf=new SourceTextModule(`
 export const GlobalWorkerOptions={}
 export function getDocument(){return {promise:Promise.resolve({
  numPages:pdfPages.length,
  async getPage(n){return {getTextContent:async()=>({items:pdfPages[n-1].map(item=>typeof item==='string'?{str:item}:item)}),cleanup(){}}},
  async destroy(){onDestroy()}
 })}}
 `,{context,identifier:'pdf.min.mjs'})
 await pdf.link(()=>{throw Error('Unexpected import')});await pdf.evaluate()
 const module=new SourceTextModule(source,{context,identifier:'reader.js',
  importModuleDynamically:async spec=>{requests.push(spec);assert.equal(spec,'./pdf.min.mjs');return pdf}})
 await module.link(()=>{throw Error('Unexpected static import')});await module.evaluate()
 return {read:module.namespace.read,requests,destroyed:()=>destroyed}
}
const f=(name,text='')=>({name,size:100,text:async()=>text,arrayBuffer:async()=>new ArrayBuffer(0)})
test('plain text still uses original content, without imports',async()=>{
 const r=await reader();const parts=await r.read(f('cv.txt','Fictional Python CV'))
 assert.equal(parts[0].text,'Fictional Python CV');assert.deepEqual(r.requests,[])
 await assert.rejects(r.read(f('empty.txt',' ')),/matn topilmadi/)
})
test('text-bearing PDF remains readable with or without requested OCR language',async()=>{
 for(const lang of [null,'uz']){
  const r=await reader([['Fictional','SQL']]);const parts=await r.read(f('cv.pdf'),lang)
  assert.equal(parts[0].text,'Fictional SQL');assert.deepEqual(r.requests,['./pdf.min.mjs']);assert.equal(r.destroyed(),true)
 }
})
test('unsupported OCR is explicit and never imports absent code',async()=>{
 const r=await reader([[]])
 await assert.rejects(r.read(f('scan.pdf'),'uz'),/OCR mavjud emas/)
 assert.deepEqual(r.requests,['./pdf.min.mjs']);assert.equal(r.destroyed(),true)
 const image=await reader()
 await assert.rejects(image.read(f('scan.png'),'uz'),/OCR mavjud emas/)
 assert.deepEqual(image.requests,[])
 await assert.rejects(image.read(f('scan.png')),/Fayl turi mos kelmadi/)
})
test('textless PDF without OCR stays unavailable and safely closes PDF',async()=>{
 const r=await reader([[]]);await assert.rejects(r.read(f('scan.pdf')),/matn topilmadi/)
 assert.equal(r.destroyed(),true)
})

test('PDF only separates a clear denial and ensuing experience paragraph, not wraps',async()=>{
 const item=(str,y,hasEOL=true)=>({str,hasEOL,height:12,transform:[12,0,0,12,50,y]})
 for(const [items,expected] of [
  [[item('No experience with Python or Docker',720),item('Built a tool with Git.',688)],'No experience with Python or Docker\nBuilt a tool with Git.'],
  [[item('No experience with Python or',720),item('Docker.',688)],'No experience with Python or Docker.'],
  [[item('No experience with Python,',720),item('Docker.',688)],'No experience with Python, Docker.'],
  [[item('No experience with Python or Docker',720),item('Built a tool with Git.',706)],'No experience with Python or Docker Built a tool with Git.'],
  [[item('No experience with Python or Docker',720,false),item('Built a tool with Git.',688)],'No experience with Python or Docker Built a tool with Git.'],
  [[item('No experience with Python.',720),item('Built a tool with Docker.',688)],'No experience with Python. Built a tool with Docker.'],
 ]){
  const r=await reader([items]);const parts=await r.read(f('cv.pdf'))
  assert.equal(parts[0].text,expected)
 }
})
