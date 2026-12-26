import json
from pathlib import Path
import unittest

from jobs import skills


class SkillTest(unittest.TestCase):
    def test_multilingual_cases(self):
        for text, expected in json.loads(Path(__file__).with_name("skill_cases.json").read_text()):
            with self.subTest(text=text):
                self.assertEqual(sorted(skills(text)), expected)
