import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {extract} from './webapp/skills.mjs'
const cases=JSON.parse(readFileSync(new URL('./skill_cases.json',import.meta.url)))
const vocab=[...new Set([...cases.flatMap(([,expected])=>expected),'java','marketing'])]
for(const [text,expected] of cases) test(text,()=>assert.deepEqual(extract(text,vocab).sort(),expected))
