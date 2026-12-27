# Canonical alias bridge experiment: rejected at preregistered development gate

This is a research-only branch. The preceding public taxonomy diagnostic found a material Uzbek retrieval limitation. The single proposed change is to append existing canonical English skill labels to the E5 query only when a known noncanonical alias is explicitly present after the existing CV evidence sanitizer. No new aliases, changes to weights or score formula, or tuning to the prior failed queries. Uzbek Cyrillic scenarios were included as controls, not claimed supported by the existing alias inventory.

The two sets were frozen before inference in commit `0f81657e24eda70bcbb0c84671bcec666b1f215c`, and candidate/gate in commit `ff06626921c3a9ff03b86d140b35448c431f0720`. Exact fixture SHA-256: `804748251e2173facbbf389d467964f92b9bd6e9adeb36ed250a30568f0e32ea`. Each disjoint set has eight distinct public O*NET occupations and 16 authored task queries (eight Uzbek, four English, four Russian), not real CVs or applicants. Source: [O*NET-SOC 2019 occupational listings](https://www.onetcenter.org/taxonomy/2019/data_coll.html), U.S. Department of Labor/Employment and Training Administration, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with [attribution terms](https://www.onetcenter.org/license_db.html). Changes: selected codes/titles, short original paraphrases, independently written hypothetical queries and intended-role codes, fixed prior to results. The labels are not hiring judgments, and alternative role interpretations may be reasonable.

CPU inference on exact checksum-verified pinned E5 ONNX and tokenizer succeeded (exit 0). Development only, from the exact locked code above:

| Language | Queries | Baseline NDCG@3 | Candidate NDCG@3 | Both Recall@3 | Both Hit@1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Uzbek | 8 | 0.8288662192 | 0.8288662192 | 0.875 | 0.75 |
| English | 4 | 1.0000 | 1.0000 | 1 | 1 |
| Russian | 4 | 1.0000 | 1.0000 | 1 | 1 |
| Overall | 16 | 0.9144331096 | 0.9144331096 | 0.9375 | 0.875 |

Five input representations changed, but aggregate ranking metrics did not. Preregistered gate required Uzbek NDCG@3 improvement of at least 0.05, no decline in any language's NDCG@3/Recall@3/Hit@1 and no overall recall decline. **Gate failed: zero improvement.** The separate evaluation set has not been executed. No additional variants, model changes, release, or merge were attempted. This negative result does not establish that no alias bridge can help; it only rejects this specific candidate under the locked development protocol. For future work, use independent multilingual annotated relevance datasets, especially Uzbek Latin and Cyrillic, and preserve the untouched evaluation set for a justified new experiment rather than repeatedly selecting on its labels.

Run only the already-completed development experiment: `OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 python probe_canonical_bridge.py --split development`. Do not run evaluation for this rejected candidate. No private data, model weights, or deployed app changes.
