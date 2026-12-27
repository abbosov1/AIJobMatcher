import test from 'node:test'
import assert from 'node:assert/strict'
import {extract,roleEvidence,eligibleResult} from './webapp/skills.mjs'
const vocab=['python','sql','docker','kubernetes','postgresql','node.js']
const cases=[
 ['Python is required; Docker is not required; SQL preferred; Kubernetes',
  {required:['python'],optional:['sql'],not_required:['docker'],unspecified:['kubernetes']}],
 ['Python shart; Docker shart emas; Postgres afzal; Kubernetes',
  {required:['python'],optional:['postgresql'],not_required:['docker'],unspecified:['kubernetes']}],
 ['Требуется Python; Docker не требуется; SQL желательно; Kubernetes',
  {required:['python'],optional:['sql'],not_required:['docker'],unspecified:['kubernetes']}],
 ['Required: Python; optional SQL. Node.js not required; Python preferred',
  {required:[],optional:['sql'],not_required:['node.js'],unspecified:['python']}],
 ['Not required Docker; SQL mandatory; Kubernetes not necessary',
  {required:['sql'],optional:[],not_required:['docker','kubernetes'],unspecified:[]}],
 ['Python required; Docker nice to have; SQL; Kubernetes not required',
  {required:['python'],optional:['docker'],not_required:['kubernetes'],unspecified:['sql']}]
]
for(const [input,expected] of cases) test(input,()=>{
  const old=extract(input,vocab)
  assert.ok(old.includes(expected.not_required[0]))
  const actual=roleEvidence(input,vocab)
  for(const key of Object.keys(expected)) assert.deepEqual(actual[key].sort(),expected[key].sort())
  assert.deepEqual(Object.values(actual).flat().sort(),old.sort())
})
test('literal title constraint is applied regardless of higher score',()=>{
  assert.equal(eligibleResult({title:'Data Scientist',score:1},'developer'),false)
  assert.equal(eligibleResult({title:'Web Developer',score:.1},' DEVELOPER '),true)
  assert.equal(eligibleResult({title:'Developer',score:0},'developer'),false)
})
