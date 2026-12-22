"""Local multilingual CV-to-description retrieval with skill evidence."""

import csv
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
from e5 import E5

D = Path(__file__).parent / "data"
SKILLS = "python|java|sql|mysql|javascript|typescript|c#|c++|excel|sales|analysis|recruiting|figma|marketing|accounting|finance|customer service|leadership|communication|testing|aws|azure|docker|kubernetes|linux|git|react|node.js|java spring|spring|go|machine learning|ai|deep learning|tableau|power bi|postgresql|design|analytics|security|management|data science|cloud|product management|engineering|devops|software|django|fastapi|nlp|pandas|tensorflow|pytorch|spark|hadoop".split(
    "|"
)


def skills(s):
    return {
        w for w in SKILLS if re.search(r"(?<!\w)" + re.escape(w) + r"(?!\w)", s, re.I)
    }


@lru_cache
def encoder():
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


def match(q, k=6):
    if len(q.strip()) < 4:
        raise ValueError("Ko‘nikmalarni yozing")
    q = q[:6000]
    found = skills(q)
    items = corpus()
    sim = vectors() @ encoder().encode([q], query=True)[0]

    def rank(i):
        overlap = found.intersection(items[i]["skills"])
        return float(sim[i]) + 0.14 * len(overlap) / max(1, len(found))

    top = sorted(range(len(items)), key=rank, reverse=True)[:k]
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
