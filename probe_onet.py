"""Small public taxonomy retrieval diagnostic; never a CV or hiring benchmark."""
import json
import math
from pathlib import Path
from unittest.mock import patch
from statistics import mean
import jobs

def main():
    from experiment import materialize
    for key in ("data/e5.onnx", "data/tokenizer.json"):
        materialize(key, check=True)
    fixture=json.loads(Path(__file__).with_name("onet_role_probe.json").read_text())
    rows=[dict(id=r["id"], company="O*NET-SOC taxonomy", title=r["title"],
               skills=sorted(jobs.skills(r["title"]+" "+r["description"])),
               excerpt=r["description"][:180]) for r in fixture["roles"]]
    enc=jobs.encoder()
    vectors=enc.encode([r["title"]+". "+", ".join(r["skills"])+". "+r["excerpt"] for r in rows])
    evaluated=[]
    # Same public match entrypoint, same fixed scoring; only the corpus is substituted.
    with patch.object(jobs,"corpus",return_value=rows), patch.object(jobs,"vectors",return_value=vectors):
        for q in fixture["queries"]:
            top=[r["id"] for r in jobs.match(q["query"],3)]
            rel=set(q["relevant"])
            dcg=sum(1/math.log2(i+2) for i,code in enumerate(top) if code in rel)
            ideal=sum(1/math.log2(i+2) for i in range(min(3,len(rel))))
            evaluated.append(dict(language=q["language"], expected=q["relevant"], top=top,
                                  ndcg=dcg/ideal, recall=len(rel.intersection(top))/len(rel),
                                  hit1=int(bool(top and top[0] in rel))))
    def metrics(cases):
        return dict(queries=len(cases), ndcg_at_3=mean(c["ndcg"] for c in cases),
                    recall_at_3=mean(c["recall"] for c in cases), hit_at_1=mean(c["hit1"] for c in cases))
    print(json.dumps(dict(model=enc.model_name, roles=len(rows), overall=metrics(evaluated),
          by_language={lang:metrics([c for c in evaluated if c["language"]==lang]) for lang in ("en","uz","ru")},
          cases=evaluated),indent=2,allow_nan=False))

if __name__=="__main__":main()
