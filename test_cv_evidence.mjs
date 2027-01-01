import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {extract,cvEvidence,lexicalScore} from './webapp/skills.mjs'
const {roles,cases}=JSON.parse(readFileSync(new URL('./cv_evidence_cases.json',import.meta.url)))
const vocab=[...new Set(roles.flatMap(r=>r.skills))]
function evaluate(clean) {
 let ndcg=0,recall=0
 for(const c of cases){
  const q=clean?cvEvidence(c.query,vocab):c.query
  const user=new Set(extract(q,vocab))
  if(clean)assert.deepEqual([...user].sort(),c.expected)
  const ranked=roles.map(r=>({...r,score:lexicalScore(q,user,r)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,3)
  const hits=ranked.map(r=>Number(c.relevant.includes(r.id)))
  const dcg=hits.reduce((s,h,k)=>s+h/Math.log2(k+2),0)
  const ideal=Array.from({length:Math.min(3,c.relevant.length)},(_,k)=>1/Math.log2(k+2)).reduce((a,b)=>a+b,0)
  ndcg+=dcg/ideal;recall+=hits.reduce((a,b)=>a+b,0)/c.relevant.length
 }
 return {ndcg:ndcg/cases.length,recall:recall/cases.length}
}
test('explicit negative declarations and mixed affirmation, synthetic ranking fixture',()=>{
 const before=evaluate(false),after=evaluate(true)
 console.log({before,after})
 assert.ok(after.ndcg>before.ndcg)
 assert.equal(after.ndcg,1);assert.equal(after.recall,1)
 assert.equal(cvEvidence('Python, SQL',vocab),'Python, SQL')
 assert.equal(cvEvidence('no Java experience',vocab),'')
})

const lists=JSON.parse(readFileSync(new URL('./cv_negative_list_cases.json',import.meta.url)))
test('closed denied skill lists before punctuation flattening, affirmative clauses stay',()=>{
 for(const c of lists.targets){
  const cleaned=cvEvidence(c.query,lists.vocabulary)
  assert.deepEqual(extract(cleaned,lists.vocabulary).sort(),c.expected,c.query)
 }
 for(const c of lists.controls){
  assert.equal(cvEvidence(c.query,lists.vocabulary),c.evidence,c.query)
  assert.deepEqual(extract(c.evidence,lists.vocabulary).sort(),c.expected,c.query)
 }
 const role={title:'Engineer',skills:['docker']}
 const scores=[...lists.targets.slice(0,3),...lists.targets.slice(10,13)].map(c=>{
  const q=cvEvidence(c.query,lists.vocabulary)
  return lexicalScore(q,new Set(extract(q,lists.vocabulary)),role)
 })
 assert.deepEqual(scores,[0,0,0,0,0,0])
 const positive=cvEvidence(lists.controls[0].query,lists.vocabulary)
 assert.equal(lexicalScore(positive,new Set(extract(positive,lists.vocabulary)),role),.85/Math.sqrt(2))
})

const continuations=JSON.parse(readFileSync(new URL('./cv_line_continuation_cases.json',import.meta.url)))
test('explicit closed denial continuation after one line break, not ambiguous wraps',()=>{
 for(const c of continuations.targets)assert.deepEqual(extract(cvEvidence(c.query,continuations.vocabulary),continuations.vocabulary).sort(),c.expected,c.query)
 for(const c of continuations.controls){
  assert.equal(cvEvidence(c.query,continuations.vocabulary),c.evidence,c.query)
  assert.deepEqual(extract(c.evidence,continuations.vocabulary).sort(),c.expected,c.query)
 }
})
