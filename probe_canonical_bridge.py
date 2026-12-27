"""Preregistered single canonical-alias bridge experiment, no production changes."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
from statistics import mean
from unittest.mock import patch
import jobs


def canonical_bridge(text):
    # Input is already sanitized by jobs.cv_evidence in the actual match entrypoint.
    value = re.sub(r"[’‘ʻʼ`]", "'", text.lower())
    value = re.sub(r"[^\w+#.']+|_", " ", value)
    value = re.sub(r"\.(?!\w)", " ", value)
    value = " " + " ".join(value.split()) + " "
    additions = sorted(k for k in jobs.skills(text)
                       if k in jobs.ALIASES and " " + k + " " not in value)
    return text + "\nSkills: " + ", ".join(additions) if additions else text


class QueryEncoder:
    def __init__(self, encoder):
        self.encoder = encoder
    def encode(self, texts, query=False):
        return self.encoder.encode([canonical_bridge(t) for t in texts] if query else texts, query=query)


def results(cases):
    def metrics(items):
        return dict(queries=len(items), ndcg_at_3=mean(x["ndcg"] for x in items),
                    recall_at_3=mean(x["recall"] for x in items),
                    hit_at_1=mean(x["hit1"] for x in items))
    return {"overall":metrics(cases), **{k:metrics([x for x in cases if x["language"]==k])
                                       for k in ("uz","en","ru")}}


def gate(baseline, candidate):
    tol=1e-9
    if candidate["uz"]["ndcg_at_3"] - baseline["uz"]["ndcg_at_3"] < .05-tol:
        return False
    for lang in ("uz","en","ru"):
        for key in ("ndcg_at_3","recall_at_3","hit_at_1"):
            if candidate[lang][key] < baseline[lang][key]-tol:
                return False
    return candidate["overall"]["recall_at_3"] >= baseline["overall"]["recall_at_3"]-tol


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--split",choices=["development","evaluation"],required=True)
    parser.add_argument("--dev-result",type=Path)
    args=parser.parse_args()
    fixture_file=Path(__file__).with_name("bridge_probe_fixture.json")
    fixture_sha=hashlib.sha256(fixture_file.read_bytes()).hexdigest()
    if args.split=="evaluation":
        if not args.dev_result:
            parser.error("A passing locked development result is required")
        dev=json.loads(args.dev_result.read_text())
        if dev.get("split")!="development" or dev.get("fixture_sha")!=fixture_sha or not dev.get("gate_pass"):
            parser.error("Development gate not passed for this fixture")
    fixture=json.loads(fixture_file.read_text())[args.split]
    from experiment import materialize
    for key in ("data/e5.onnx","data/tokenizer.json"):
        materialize(key,check=True)
    rows=[dict(id=r["id"], company="O*NET-SOC taxonomy",title=r["title"],
               skills=sorted(jobs.skills(r["title"]+" "+r["description"])),
               excerpt=r["description"][:180]) for r in fixture["roles"]]
    enc=jobs.encoder()
    vectors=enc.encode([r["title"]+". "+", ".join(r["skills"])+". "+r["excerpt"] for r in rows])
    def measure(use_bridge):
        cases=[]
        wrapper=QueryEncoder(enc) if use_bridge else enc
        with patch.object(jobs,"corpus",return_value=rows),patch.object(jobs,"vectors",return_value=vectors),patch.object(jobs,"encoder",return_value=wrapper):
            for q in fixture["queries"]:
                top=[r["id"] for r in jobs.match(q["query"],3)]
                rel=set(q["relevant"])
                dcg=sum(1/math.log2(i+2) for i,code in enumerate(top) if code in rel)
                ideal=sum(1/math.log2(i+2) for i in range(min(3,len(rel))))
                changed=canonical_bridge(jobs.cv_evidence(q["query"]))!=jobs.cv_evidence(q["query"])
                cases.append(dict(language=q["language"],ndcg=dcg/ideal,
                    recall=len(rel.intersection(top))/len(rel),hit1=int(bool(top and top[0] in rel)),
                    changed=changed))
        return results(cases),sum(c["changed"] for c in cases)
    baseline,n=measure(False)
    candidate,changed=measure(True)
    print(json.dumps(dict(split=args.split,fixture_sha=fixture_sha,model=enc.model_name,
                          roles=len(rows),changed_queries=changed,baseline=baseline,candidate=candidate,
                          gate_pass=gate(baseline,candidate)),indent=2,allow_nan=False))

if __name__=="__main__":main()
