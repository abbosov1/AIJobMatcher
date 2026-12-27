import json
from pathlib import Path
import unittest
from jobs import cv_evidence, skills

class CVEvidenceTest(unittest.TestCase):
    def test_explicit_negation(self):
        fixture = json.loads(Path(__file__).with_name("cv_evidence_cases.json").read_text())
        for case in fixture["cases"]:
            with self.subTest(query=case["query"]):
                self.assertEqual(sorted(skills(cv_evidence(case["query"]))), case["expected"])
        self.assertEqual(cv_evidence("Python, SQL"), "Python, SQL")
        self.assertEqual(cv_evidence("no Java experience"), "")

if __name__ == "__main__":
    unittest.main()
