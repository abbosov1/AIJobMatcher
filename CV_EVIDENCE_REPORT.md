# CV evidence regression (2026-12-27)

A CV explicitly saying “No experience with Java” previously counted Java as affirmative evidence, potentially returning Java jobs. The updated browser and Python query paths suppress narrow, explicit English/Russian/Uzbek negative phrases before skill extraction and ranking; vacancy requirements still use unchanged extraction. An affirmative mention elsewhere remains. This does not infer proficiency, reliably parse arbitrary negation, or establish employability. Recommendations remain descriptions, not vacancies or hiring decisions.

Eight fictional CV snippets and seven fictional roles are deliberately targeted regression cases. Exact browser lexical ranking on these gives NDCG@3 0.750568 → 1.0; recall@3 0.875 → 1.0, binary relevance defined as all listed role skills in the affirmative fixture set. Six false skill presences removed, two control cases unchanged. This is not an independent catalog benchmark or E5 performance claim. Real corpus and model weights unchanged. The optional E5 query now excludes explicit negated spans too, but E5 inference not measured here.

Run `node --test test_skills.mjs test_cv_evidence.mjs` and `python -m unittest test_skills test_cv_evidence`. The JSON fixture includes all labels; no private CVs or sensitive attributes used.
