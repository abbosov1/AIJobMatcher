import unittest
from unittest.mock import patch, Mock
import numpy as np
import jobs

class TitleFilter(unittest.TestCase):
    def test_match_never_returns_nonmatching_title_when_explicit_filter_set(self):
        rows=[dict(title="Data Scientist",skills=["python"]),
              dict(title="Web Developer",skills=["python"]),
              dict(title="Software Developer",skills=["sql"])]
        enc=Mock()
        enc.encode.return_value=np.array([[1.,0.]])
        vectors=np.array([[1.,0.],[.7,0.],[.1,0.]])
        with patch.object(jobs,"encoder",return_value=enc), patch.object(jobs,"corpus",return_value=rows), patch.object(jobs,"vectors",return_value=vectors):
            self.assertEqual(jobs.match("Python",1)[0]["title"],"Data Scientist")
            self.assertEqual([r["title"] for r in jobs.match("Python",2,title_filter=" Developer ")],
                             ["Web Developer","Software Developer"])
            self.assertEqual(jobs.match("Python",title_filter="Accountant"),[])
if __name__=="__main__":unittest.main()
