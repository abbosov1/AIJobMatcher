function xml(data){
 const doc=new DOMParser().parseFromString(fflate.strFromU8(data),'application/xml')
 if(doc.querySelector('parsererror,doctype')||doc.doctype)throw Error('Office fayl formati noto‘g‘ri')
 return doc
}
const tags=(e,k)=>[...e.getElementsByTagNameNS('*',k)]
// In Word, tabs and explicit line breaks are run children, not text runs.
// Keep adjacent styled text runs contiguous; ignore tab-stop definitions
// (w:pPr/w:tabs/w:tab) and non-Word controls in other namespaces.
const wordNamespaces=new Set(['http://schemas.openxmlformats.org/wordprocessingml/2006/main','http://purl.oclc.org/ooxml/wordprocessingml/main'])
function wordParagraph(p){
 return [...p.getElementsByTagName('*')].map(e=>{
  if(e.localName==='t')return e.textContent
  if(!wordNamespaces.has(e.namespaceURI)||e.parentNode?.namespaceURI!==e.namespaceURI||e.parentNode?.localName!=='r')return ''
  return e.localName==='tab'?' ':['br','cr'].includes(e.localName)?'\n':''
 }).join('')
}
function office(buf){
 let size=0,blocked=false
 const files=fflate.unzipSync(buf,{filter:f=>{
  if(!/^(word\/document|xl\/sharedStrings|xl\/worksheets\/sheet[0-9]+)\.xml$/.test(f.name))return false
  size+=f.originalSize
  if(!Number.isFinite(size)||size>18e6||size<0){blocked=true;return false}
  return true
 }})
 if(blocked)throw Error('Office hujjatining hajmi katta.')
 if(files['word/document.xml']){
  const doc=xml(files['word/document.xml'])
  return [tags(doc,'p').map(wordParagraph).join('\n')]
 }
 const strings=files['xl/sharedStrings.xml']?tags(xml(files['xl/sharedStrings.xml']),'si').map(x=>x.textContent):[]
 return Object.entries(files).filter(([k])=>k.includes('worksheets/')).sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true})).map(([,f])=>tags(xml(f),'row').map(row=>tags(row,'c').map(c=>{
  let v=tags(c,'v')[0]?.textContent??tags(c,'t')[0]?.textContent??''
  return c.getAttribute('t')==='s'?(strings[Number(v)]||''):v
 }).join(' · ')).join('.\n'))
}
// PDF.js hasEOL is a visual line break, including soft wraps. Preserve only
// clearly separated English denial-to-experience blocks; don't split list continuations.
function pdfText(items){
 let text='',prev=null,ended=false
 for(const item of items){
  if(typeof item.str!=='string')continue
  if(item.str.trim()){
   let separator=' '
   const a=prev?.transform,b=item.transform
   const scale=Math.max(prev?.height||0,item.height||0)
   const horizontal=t=>Array.isArray(t)&&t.length===6&&t.every(Number.isFinite)&&t[0]>0&&t[3]>0&&Math.abs(t[1])<.01&&Math.abs(t[2])<.01
   if(ended&&scale>0&&horizontal(a)&&horizontal(b)&&Math.abs(a[4]-b[4])<=scale&&a[5]-b[5]>=2*scale&&
      /^\s*(?:(?:Built|Developed|Created|Implemented)\s+(?:a|an|the)\s+|Worked\s+(?:with|on)\s+)/u.test(item.str)&&
      /(?:^|[\n.!?;]\s*)(?:no experience (?:with|in|of)|never used|not familiar with)\s+[^\n.!?;]+$/iu.test(text)&&
      !/(?:[,;:]|\b(?:or|and|или|и|yoki|va))\s*$/iu.test(text)&&
      !/^\s*(?:[,;:]|(?:or|and|или|и|yoki|va)\s)/iu.test(item.str)){
    separator='\n'
   }
   text+=(text?separator:'')+item.str
   prev=item;ended=false
  }
  if(item.hasEOL)ended=true
 }
 return text.trim()
}
export async function read(f,lang=null,progress=()=>{}){
 if(!f||f.size>15*1024*1024)throw Error('Har bir fayl 15 MB gacha bo‘lsin.')
 const ext=f.name.split('.').at(-1).toLowerCase(),out=[]
 let left=180000
 const push=(v,page=1)=>{const text=v.slice(0,left);left-=text.length;if(text.trim())out.push({title:f.name,page,text})}
 const unsupportedOCR=()=>{throw Error('OCR mavjud emas. Matnli PDF, DOCX yoki TXT tanlang.')}
 if(ext==='pdf'){
  const pdfjs=await import('./pdf.min.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs'
  const doc=await pdfjs.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,stopAtErrors:true,maxImageSize:16000000}).promise
  try{
   for(let i=1;i<=Math.min(40,doc.numPages)&&left>0;i++){
    progress(f.name+' · '+i+' / '+doc.numPages)
    const page=await doc.getPage(i)
    const text=pdfText((await page.getTextContent()).items)
    if(!text&&lang)unsupportedOCR()
    push(text,i);page.cleanup()
   }
  }finally{await doc.destroy()}
 }else if(['docx','xlsx'].includes(ext)){
  office(new Uint8Array(await f.arrayBuffer())).forEach((s,i)=>push(s,i+1))
 }else if(['txt','csv','md'].includes(ext))push(await f.text())
 else if(lang&&['png','jpg','jpeg','webp'].includes(ext))unsupportedOCR()
 else throw Error('Fayl turi mos kelmadi')
 if(!out.length)throw Error(f.name+' ichida matn topilmadi. Matnli PDF yoki TXT tanlang.')
 return out
}
