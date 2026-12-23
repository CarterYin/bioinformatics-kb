"""Offline verification of embedded data, original HTML and cross references."""
import base64
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text(encoding="utf-8")


def segment(name):
    marker = '<script type="application/json" id="' + name + '">'
    return HTML.split(marker, 1)[1].split("</script>", 1)[0]


class ReaderTests(unittest.TestCase):
    def test_original_bytes(self):
        head, tail = map(base64.b64decode, json.loads(segment("original")))
        restored = head + segment("examBank").encode("utf-8") + tail
        self.assertEqual(restored, (ROOT / "data" / "生物信息学考场资料.html").read_bytes())

    def test_cards_and_references(self):
        source = json.loads((ROOT / "data" / "knowledge.json").read_text(encoding="utf-8"))
        db = json.loads(segment("data"))
        self.assertEqual(source["docs"], db["docs"])
        self.assertEqual(source["topics"], db["topics"])
        cards = db["cards"]
        by_key = {c["key"]: c for c in source["cards"]}
        self.assertEqual(len(by_key), len(cards))
        for c in cards:
            restored = dict(c, related=[cards[i]["key"] for i in c["related"]])
            expected = dict(by_key[c["key"]])
            expected.setdefault("related", [])
            self.assertEqual(restored, expected)

    def test_course_exam_links(self):
        count = len(json.loads(segment("data"))["cards"])
        total = count + len(json.loads(segment("examBank"))["questions"])
        cross = json.JSONDecoder().raw_decode(HTML.split("const cross=", 1)[1])[0]
        self.assertEqual(len(cross), total)
        for i, row in enumerate(cross):
            self.assertEqual(len(row), len(set(row)))
            self.assertTrue(all(0 <= j < total and (i < count) != (j < count) for j in row))

    def test_no_remote_scripts_or_styles(self):
        self.assertIsNone(re.search(r'<script\b[^>]*\bsrc\s*=|<link\b[^>]*stylesheet', HTML, re.I))


if __name__ == "__main__":
    unittest.main()
