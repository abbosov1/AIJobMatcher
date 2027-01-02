// Use the catalog vocabulary as canonical keys for ranking and skill gaps.
export function normal(text) {
  return ' '+text.toLowerCase().replace(/[’‘ʻʼ`]/gu,"'")
    .replace(/[^\p{L}\p{N}+#.']+/gu,' ').replace(/\.(?![\p{L}\p{N}])/gu,' ')
    .replace(/\s+/g,' ').trim()+' '
}
const aliases = {
  "machine learning": [
    "ml",
    "mashinali o'qitish",
    "mashinaviy o'rganish",
    "машинное обучение"
  ],
  "ai": [
    "sun'iy intellekt",
    "искусственный интеллект"
  ],
  "data science": [
    "data-science",
    "ma'lumotlar ilmi"
  ],
  "analysis": [
    "tahlil",
    "анализ"
  ],
  "sales": [
    "sotuv",
    "savdo",
    "продажи"
  ],
  "accounting": [
    "buxgalteriya",
    "бухгалтерия"
  ],
  "finance": [
    "moliya",
    "финансы"
  ],
  "customer service": [
    "mijozlarga xizmat",
    "обслуживание клиентов"
  ],
  "javascript": [
    "js"
  ],
  "typescript": [
    "ts"
  ],
  "node.js": [
    "nodejs",
    "node js"
  ],
  "postgresql": [
    "postgres"
  ],
  "react": [
    "reactjs",
    "react.js"
  ],
  "go": [
    "golang"
  ],
  "python": [
    "питон"
  ],
  "power bi": [
    "powerbi"
  ],
  "c#": [
    "c sharp"
  ],
  "c++": [
    "cpp"
  ]
}
export function extract(text, vocabulary) {
  const value=normal(text).replaceAll(' node js ',' node.js ')
  return vocabulary.filter(skill=>[skill,...(aliases[skill]||[])].some(
    phrase=>value.includes(' '+normal(phrase).trim()+' ')
  ))
}

// Explicit negative declarations in a CV are not affirmative skill evidence.
// These intentionally narrow patterns do not infer proficiency or parse all negation.
export function cvEvidence(text, vocabulary) {
  const initial=normal(text)
  // Before flattening punctuation, discard only whole clauses containing a
  // closed list of distinct known skills under an explicit negative cue.
  // Unknown/qualified prose is left to the existing narrow single-skill rules.
  const prefix=/^(?:no experience (?:with|in|of)|never used|not familiar with|нет опыта (?:с|в)|не знаю|не использовал|не использовала) (.+)$/u
  const suffix=/^(.+?) (?:bo'yicha tajribam yo'q|tajribam yo'q|bilmayman|bo'yicha tajribam yoq)$/u
  const clauses=text.split(/([;\n!\?]|\.(?=\s|$))/u)
  const isClosedDenial=(clause,ending)=>{
    if(ending==='?'||! /^[\p{L}\p{N}+#.'’‘ʻʼ\x60\s,-]+$/u.test(clause))return false
    const value=clause.split(',').map(item=>normal(item).trim()).join(', ')
    const body=(prefix.exec(value)||suffix.exec(value))?.[1]
    if(!body)return false
    let parts=body.split(/ (?:or|and|или|и|yoki|va) /u)
    if(body.includes(',')){
      // Preserve ambiguous two-item comma-only clauses. Require a complete
      // enumerated list with a final conjunction and at least three items.
      const commas=body.split(',').map(item=>item.trim())
      const last=commas.pop()
      const tail=/^(?:(.+) )?(?:or|and|или|и|yoki|va) (.+)$/u.exec(last)
      if(!tail) return false
      parts=[...commas,...(tail[1]?[tail[1]]:[]),tail[2]]
      if(parts.length<3)return false
    }
    if(parts.length<2)return false
    const keys=parts.map(part=>vocabulary.filter(skill=>
      [skill,...(aliases[skill]||[])].some(alias=>normal(alias).trim()===part)))
    return keys.every(matches=>matches.length===1)&&new Set(keys.map(matches=>matches[0])).size===keys.length
  }
  // A single explicit line break after a conjunction can be a closed
  // denial-list continuation (e.g. Word's w:br). Preserve the raw CV for
  // review and remove ONLY a joined, complete, known-skill denial.
  const continuation=/ (?:or|and|или|и|yoki|va)$/u
  for(let i=0;i+2<clauses.length;i+=2){
    if(clauses[i+1]!=='\n'||!continuation.test(normal(clauses[i]).trim()))continue
    if(isClosedDenial(clauses[i]+' '+clauses[i+2],clauses[i+3])){
      clauses[i]='';clauses[i+2]=''
    }
  }
  const withoutLists=clauses.map((clause,i)=>
    i%2||!isClosedDenial(clause,clauses[i+1])?clause:''
  ).join('')
  let value=normal(withoutLists)
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const phrases=[...new Set(vocabulary.flatMap(skill=>[skill,...(aliases[skill]||[])])
    .map(phrase=>normal(phrase).trim()))].sort((a,b)=>b.length-a.length)
  for(const phrase of phrases){
    const word=escape(phrase)
    const rules=[
      '(?:no experience (?:with|in|of)|never used|not familiar with|нет опыта (?:с|в)|не знаю|не использовал|не использовала) '+word,
      'no '+word+' experience',
      word+" (?:bo'yicha tajribam yo'q|tajribam yo'q|bilmayman|bo'yicha tajribam yoq)"
    ]
    for(const rule of rules)value=value.replace(new RegExp('(?<= )'+rule+'(?= )','gu'),' ')
  }
  return value===initial?text:value.replace(/\s+/g,' ').trim()
}

export function lexicalScore(q,user,role,terms=new Set(normal(q).split(' ').filter(w=>w.length>2))) {
  const yes=role.skills.filter(k=>user.has(k)).length
  const text=new Set(normal(role.title).split(' ').filter(t=>terms.has(t))).size
  return .85*yes/Math.sqrt(Math.max(1,user.size*role.skills.length))+.15*Math.min(text/2,1)
}

// Deliberately narrow contextual evidence, not a general requirements parser.
// A bare skill mention or conflicting cues stay unspecified.
const roleCues={
  not_required:['not required','not necessary','не требуется','не обязателен','не обязательна',"shart emas","talab qilinmaydi"],
  optional:['optional','preferred','nice to have','желательно','необязательно','afzal',"ixtiyoriy"],
  required:['required','mandatory','must have','требуется','обязателен','обязательна','shart','majburiy','talab qilinadi']
}
export function roleEvidence(text,vocabulary) {
  const result={required:[],optional:[],not_required:[],unspecified:[]}
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const cues=Object.entries(roleCues).flatMap(([group,words])=>words.map(word=>[word,group]))
      .sort((a,b)=>b[0].length-a[0].length)
  const cueMap=new Map(cues), pattern=cues.map(([word])=>escape(word)).join('|')
  // A closed OR list describes an alternative, not individual requirements.
  // Recognize only exact adjacent known skills with an explicit required cue.
  // Keep separate clauses authoritative and leave other prose to existing rules.
  const requiredAlternatives=new Set()
  const prefix=new RegExp('^('+pattern+') (.+)$','u')
  const suffix=new RegExp('^(.+?)(?: is| are)? ('+pattern+')$','u')
  // Inspect original sentence/line boundaries before commas and slashes are
  // erased. A qualified/question clause cannot prove an individual skill's
  // level; still retain its mentions in the final unspecified group.
  const segments=text.split(/([;\n!?]|\.(?=\s|$))/u)
  const qualifier=/(?:^| )(?:if|unless|provided that|only for|only when|agar|faqat .+ uchun|если|только для|только если)(?= |$)| only$/u
  const hasCue=new RegExp('(?:^| )('+pattern+')(?= |$)','u')
  const isClosedSlashAlternative=raw=>{
    if(!/\band\s*\/\s*or\b/iu.test(raw))return false
    const value=normal(raw.replace(/\band\s*\/\s*or\b/giu,' or ')).trim()
    const before=prefix.exec(value),after=suffix.exec(value)
    const body=before&&cueMap.get(before[1])==='required'?before[2]:
      after&&cueMap.get(after[2])==='required'?after[1]:null
    if(!body)return false
    const parts=body.split(/ (?:or|yoki|или) /u)
    const keys=parts.map(part=>vocabulary.filter(skill=>
      [skill,...(aliases[skill]||[])].some(alias=>normal(alias).trim()===part)))
    // One exact known item plus a single-token unknown alternative still
    // cannot prove the known item mandatory. Do not interpret unknown prose.
    const closed=keys.every((matches,i)=>matches.length===1||
      (matches.length===0&&/^[\p{L}\p{N}+#.'-]+$/u.test(parts[i])))
    return keys.length>=2&&closed&&keys.some(matches=>matches.length===1)&&
      new Set(keys.map((matches,i)=>matches[0]??'#unknown:'+parts[i])).size>=2
  }
  for(let i=0;i<segments.length;i+=2){
    const raw=segments[i],value=normal(raw).trim()
    if(!hasCue.test(value)||!extract(raw,vocabulary).length)continue
    if(segments[i+1]==='?'||qualifier.test(value)||isClosedSlashAlternative(raw)){
      segments[i]=''
      if(segments[i+1]==='?')segments[i+1]=';'
    }
  }
  const evidenceText=segments.join('')
  const clauses=evidenceText.split(/[;\n,]|\.(?=\s|$)/u).map(normal)
  for(const clause of clauses){
    const value=clause.trim()
    const before=prefix.exec(value), after=suffix.exec(value)
    const body=before&&cueMap.get(before[1])==='required'?before[2]:
      after&&cueMap.get(after[2])==='required'?after[1]:null
    if(!body)continue
    const parts=body.split(/ (?:or|yoki|или) /u)
    if(parts.length<2)continue
    const keys=parts.map(part=>vocabulary.filter(skill=>
      [skill,...(aliases[skill]||[])].some(alias=>normal(alias).trim()===part)))
    if(keys.some(matches=>matches.length!==1)||new Set(keys.map(matches=>matches[0])).size<2)continue
    requiredAlternatives.add(clause)
  }
  // Extend only explicit cue headings with a closed list of known skill names.
  // A mixed or unknown item invalidates the whole list; normal direct evidence
  // still applies, and conflicting groups are resolved as unspecified below.
  const explicit=new Map()
  const blocks=evidenceText.split(new RegExp('(?:;|\\.(?=\\s|$)|\\n(?=[\\t ]*(?:'+pattern+')\\s*:))','giu'))
  const heading=new RegExp('^('+pattern+')\\s*:\\s*([\\s\\S]+)$','iu')
  for(const block of blocks){
    const match=heading.exec(block.trim())
    if(!match)continue
    const group=cueMap.get(normal(match[1]).trim())
    if(!group)continue
    const parts=match[2].split(/[,\n]/u).map(item=>item.trim().replace(/^[-•*]\s+/u,''))
    if(!parts.length)continue
    const keys=[]
    for(const part of parts){
      if(!part||!/^[\p{L}\p{N}+#.'’‘ʻʼ\x60 -]+$/u.test(part))break
      const normalized=normal(part).trim()
      const matches=vocabulary.filter(skill=>[skill,...(aliases[skill]||[])].some(alias=>normal(alias).trim()===normalized))
      if(matches.length!==1)break
      keys.push(matches[0])
    }
    if(keys.length!==parts.length)continue
    for(const key of keys){
      if(!explicit.has(key))explicit.set(key,new Set())
      explicit.get(key).add(group)
    }
  }
  for(const skill of extract(text,vocabulary)){
    const phrase=[skill,...(aliases[skill]||[])].map(p=>escape(normal(p).trim()))
        .sort((a,b)=>b.length-a.length).join('|')
    const classes=new Set(explicit.get(skill)||[])
    for(const clause of clauses){
      if(requiredAlternatives.has(clause))continue
      for(const match of clause.matchAll(new RegExp('(?:^| )('+pattern+') (?:'+phrase+')(?= |$)','gu')))
        classes.add(cueMap.get(match[1]))
      for(const match of clause.matchAll(new RegExp('(?:^| )(?:'+phrase+')(?: is| are)? ('+pattern+')(?= |$)','gu')))
        classes.add(cueMap.get(match[1]))
    }
    const group=classes.size===1?[...classes][0]:'unspecified'
    result[group].push(skill)
  }
  return result
}

export function eligibleResult(role,titleFilter) {
  return role.score>0 && role.title.toLowerCase().includes(titleFilter.trim().toLowerCase())
}
