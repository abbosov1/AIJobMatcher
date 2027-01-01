"""Local multilingual CV-to-description retrieval with skill evidence."""

import csv
import re
from functools import lru_cache
from pathlib import Path

import numpy as np


D = Path(__file__).parent / "data"
SKILLS = "python|java|sql|mysql|javascript|typescript|c#|c++|excel|sales|analysis|recruiting|figma|marketing|accounting|finance|customer service|leadership|communication|testing|aws|azure|docker|kubernetes|linux|git|react|node.js|java spring|spring|go|machine learning|ai|deep learning|tableau|power bi|postgresql|design|analytics|security|management|data science|cloud|product management|engineering|devops|software|django|fastapi|nlp|pandas|tensorflow|pytorch|spark|hadoop".split(
    "|"
)


ALIASES = {
    "machine learning": ["ml", "mashinali o'qitish", "mashinaviy o'rganish", "машинное обучение"],
    "ai": ["sun'iy intellekt", "искусственный интеллект"],
    "data science": ["data-science", "ma'lumotlar ilmi"],
    "analysis": ["tahlil", "анализ"],
    "sales": ["sotuv", "savdo", "продажи"],
    "accounting": ["buxgalteriya", "бухгалтерия"],
    "finance": ["moliya", "финансы"],
    "customer service": ["mijozlarga xizmat", "обслуживание клиентов"],
    "javascript": ["js"], "typescript": ["ts"], "node.js": ["nodejs", "node js"],
    "postgresql": ["postgres"], "react": ["reactjs", "react.js"], "go": ["golang"],
    "python": ["питон"], "power bi": ["powerbi"], "c#": ["c sharp"], "c++": ["cpp"],
}


def skills(s):
    s = re.sub(r"[’‘ʻʼ`]", "'", s.lower())
    s = re.sub(r"[^\w+#.']+|_", " ", s)
    s = re.sub(r"\.(?!\w)", " ", s)
    s = " " + " ".join(s.split()) + " "
    s = s.replace(" node js ", " node.js ")
    result = set()
    for term in SKILLS:
        for phrase in (term, *ALIASES.get(term, ())):
            if " " + phrase.replace("-", " ") + " " in s:
                result.add(term)
                break
    return result



def cv_evidence(text):
    """Exclude only explicit negative declarations; do not infer proficiency."""
    def normal(value):
        value = re.sub(r"[’‘ʻʼ`]", "'", value.lower())
        value = re.sub(r"[^\w+#.']+|_", " ", value)
        value = re.sub(r"\.(?!\w)", " ", value)
        return " " + " ".join(value.split()) + " "

    initial = normal(text)
    # Preserve original clause boundaries before normalizing. Only a closed
    # list of distinct known skills with a direct negative cue is removed.
    clauses = re.split(r"([;\n!?]|\.(?=\s|$))", text)

    def is_closed_denial(clause, ending):
        if ending == "?" or not re.fullmatch(r"[\w+#.'’‘ʻʼ`\s,-]+", clause) or "_" in clause:
            return False
        value = ", ".join(normal(item).strip() for item in clause.split(","))
        match = re.fullmatch(
            r"(?:no experience (?:with|in|of)|never used|not familiar with|нет опыта (?:с|в)|не знаю|не использовал|не использовала) (.+)", value
        ) or re.fullmatch(
            r"(.+?) (?:bo'yicha tajribam yo'q|tajribam yo'q|bilmayman|bo'yicha tajribam yoq)", value
        )
        if not match:
            return False
        body = match[1]
        parts = re.split(r" (?:or|and|или|и|yoki|va) ", body)
        if "," in body:
            # Preserve ambiguous comma-only clauses. Require at least three
            # complete items with a final explicit conjunction.
            commas = [item.strip() for item in body.split(",")]
            tail = re.fullmatch(r"(?:(.+) )?(?:or|and|или|и|yoki|va) (.+)", commas.pop())
            if not tail:
                return False
            parts = [*commas, *([tail[1]] if tail[1] else []), tail[2]]
            if len(parts) < 3:
                return False
        if len(parts) < 2:
            return False
        keys = [[skill for skill in SKILLS if any(
            normal(alias).strip() == part for alias in (skill, *ALIASES.get(skill, ()))
        )] for part in parts]
        return all(len(matches) == 1 for matches in keys) and len({matches[0] for matches in keys}) == len(keys)

    # Only a single explicit newline after a conjunction and a completely
    # known closed denial list can be consumed. Keep comma-only/ambiguous
    # line breaks separate, as before.
    for i in range(0, len(clauses) - 2, 2):
        if clauses[i + 1] != "\n" or not re.search(r" (?:or|and|или|и|yoki|va)$", normal(clauses[i]).strip()):
            continue
        ending = clauses[i + 3] if i + 3 < len(clauses) else None
        if is_closed_denial(clauses[i] + " " + clauses[i + 2], ending):
            clauses[i] = clauses[i + 2] = ""
    for i in range(0, len(clauses), 2):
        ending = clauses[i + 1] if i + 1 < len(clauses) else None
        if is_closed_denial(clauses[i], ending):
            clauses[i] = ""
    value = normal("".join(clauses))
    phrases = sorted({term.replace("-", " ") for skill in SKILLS
                      for term in (skill, *ALIASES.get(skill, ()))}, key=len, reverse=True)
    for phrase in phrases:
        word = re.escape(phrase)
        rules = [
            r"(?:no experience (?:with|in|of)|never used|not familiar with|нет опыта (?:с|в)|не знаю|не использовал|не использовала) " + word,
            "no " + word + " experience",
            word + r" (?:bo'yicha tajribam yo'q|tajribam yo'q|bilmayman|bo'yicha tajribam yoq)",
        ]
        for rule in rules:
            value = re.sub(r"(?<= )" + rule + r"(?= )", " ", value)
    return text if value == initial else " ".join(value.split())

@lru_cache
def encoder():
    from e5 import E5

    e = E5(D)
    e.tokenizer.enable_truncation(max_length=112)
    return e


@lru_cache
def corpus():
    with open(D / "jobs.csv", encoding="utf-8-sig") as f:
        rows = {
            (r["company_name"], r["position_title"], r["job_description"]): None
            for r in csv.DictReader(f)
            if r.get("job_description") and r.get("position_title")
        }
    return [
        dict(
            company=c,
            title=t,
            skills=sorted(skills(s + " " + t)),
            excerpt=" ".join(s.split())[:180],
        )
        for c, t, s in rows
    ]


@lru_cache
def vectors():
    return np.load(D / "jobs.npy")


def match(q, k=6, *, title_filter=""):
    if len(q.strip()) < 4:
        raise ValueError("Ko‘nikmalarni yozing")
    q = cv_evidence(q[:6000])
    if not q:
        return []
    found = skills(q)
    items = corpus()
    sim = vectors() @ encoder().encode([q], query=True)[0]

    def rank(i):
        overlap = found.intersection(items[i]["skills"])
        return float(sim[i]) + 0.14 * len(overlap) / max(1, len(found))

    title_filter = title_filter.strip().lower()
    eligible = (i for i in range(len(items)) if title_filter in items[i]["title"].lower())
    top = sorted(eligible, key=rank, reverse=True)[:k]
    return [
        dict(
            **items[i],
            score=round(rank(i), 4),
            matched=sorted(found.intersection(items[i]["skills"])),
            missing=sorted(set(items[i]["skills"]) - found),
        )
        for i in top
    ]


def train():
    rows = corpus()
    np.save(
        D / "jobs.npy",
        encoder().encode(
            [
                r["title"] + ". " + ", ".join(r["skills"]) + ". " + r["excerpt"]
                for r in rows
            ]
        ),
    )
    vectors.cache_clear()
    queries = {
        "Python machine learning data science SQL": "data|machine learning|scientist|analytics",
        "Javascript developer React HTML": "developer|software|web|front.end|engineer",
        "Sales customer management enterprise accounts": "sales|account",
        "marketing campaigns social media": "marketing|social",
        "Accounting and finance Excel": "account|financ",
    }
    cases = [
        dict(query=q, titles=[x["title"] for x in match(q, 5)], pattern=pat)
        for q, pat in queries.items()
    ]
    return dict(
        metrics=dict(
            records=len(rows),
            probe_queries=len(cases),
            title_hit_at_5=sum(
                any(re.search(c["pattern"], t, re.I) for t in c["titles"])
                for c in cases
            )
            / len(cases),
        ),
        cases=cases,
    )
