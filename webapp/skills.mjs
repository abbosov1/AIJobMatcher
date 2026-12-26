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
