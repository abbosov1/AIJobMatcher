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
  let value=normal(text)
  const initial=value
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
