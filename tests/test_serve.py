"""Offline contract checks. Never open a socket, run Codex or read a login."""

import importlib.util
import io
import json
import os
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("serve", Path(__file__).resolve().parents[1] / "serve.py")
serve = importlib.util.module_from_spec(spec)
spec.loader.exec_module(serve)

CARDS = [{"key": str(i), "title": "术语", "body": "课件概念"} for i in range(4)]
QUESTIONS = [
    dict(id=str(i), type="term", source_label="真题", question="考题", key_points=["采分点"],
         answer="参考答案", exam_tip="提示", alt_answers=["补充答法"],
         images=[{"src": "PRIVATE_IMAGE", "caption": "图示说明"}])
    for i in range(3)
]
LIBRARY = b"preview", CARDS, {"questions": QUESTIONS, "meta": {"type_labels": {"term": "名词解释"}}}
QUERY = {"q": "术语", "ids": [0, 4], "keys": ["0", "exam:0"]}


class PortableTests(unittest.TestCase):
    def test_mixed(self):
        prompt = serve.build_prompt(QUERY, LIBRARY)
        refs = json.loads(prompt.split("\n", 1)[1])["参考资料"]
        self.assertEqual([row["类型"] for row in refs], ["课程知识点", "考场资料"])
        self.assertIn("采分点", refs[1]["采分点"])
        self.assertNotIn("PRIVATE_IMAGE", prompt)

    def test_limits(self):
        for ids in ([0, 0], [True], [-1], [7], [0, 1, 2, 3], [4, 5, 6]):
            keys = [str(i) if i < 4 else "exam:" + str(i - 4) for i in ids]
            with self.assertRaises(serve.Problem):
                serve.build_prompt(dict(QUERY, ids=ids, keys=keys), LIBRARY)
        for change in ({"q": " "}, {"q": "a" * 4001}, {"keys": ["stale"]}):
            with self.assertRaises(serve.Problem):
                serve.build_prompt(dict(QUERY, **change), LIBRARY)

    def test_no_client(self):
        with patch.dict(os.environ, {"CODEX_BIN": "untrusted-relative-path"}):
            self.assertIsNone(serve.find_cli())
        with self.assertRaisesRegex(serve.Problem, "CODEX_BIN"):
            serve.answer(QUERY, LIBRARY, None)

    def test_fake_cli(self):
        response = '{"type":"item.completed","item":{"type":"agent_message","text":"[1] [2]"}}\n{"type":"turn.completed"}'
        results = [(0, "", "Logged in using ChatGPT"), (0, response, "")]
        with patch.object(serve, "cli_environment", return_value={}), \
                patch.object(serve.tempfile, "TemporaryDirectory") as tmp, \
                patch.object(serve, "run_cli", side_effect=results) as run:
            tmp.return_value.__enter__.return_value = "中文 空格"
            self.assertEqual(serve.answer(QUERY, LIBRARY, "fake-cli"), "[1] [2]")
            argv, directory, env, payload = run.call_args.args
            self.assertIn("--ephemeral", argv)
            self.assertEqual(directory, "中文 空格")
            self.assertIn("参考答案", payload)

    def test_prebuilt_page(self):
        if not (serve.ROOT / "index.html").is_file():
            self.skipTest("Run in a checkout with index.html to check the embedded data.")
        _, cards, bank = serve.load_library(serve.ROOT)
        self.assertTrue(cards and bank["questions"])

    def test_http_guards(self):
        host = "127.0.0.1:54871"
        srv = SimpleNamespace(root=serve.ROOT, host=host, base="/random/", cli=None,
                              library=LIBRARY, ask_lock=threading.Lock())

        def status(origin, url="/random/ask", header="1"):
            payload = json.dumps(QUERY).encode()
            headers = (f"POST {url} HTTP/1.0\r\nHost: {host}\r\nOrigin: {origin}\r\n"
                       f"X-Study: {header}\r\nContent-Type: application/json\r\n"
                       f"Content-Length: {len(payload)}\r\n\r\n")
            conn = SimpleNamespace(
                makefile=lambda *args: io.BytesIO(headers.encode() + payload),
                settimeout=lambda n: None, sendall=lambda data: output.extend(data),
            )
            output = bytearray()
            serve.Handler(conn, ("127.0.0.1", 1), srv)
            return int(output.split()[1])

        with patch.object(serve, "answer", return_value="OK") as mock:
            self.assertEqual(status("https://example.invalid"), 403)
            self.assertEqual(status("http://" + host, "/ask"), 403)
            self.assertEqual(status("http://" + host, header="0"), 403)
            self.assertEqual(status("http://" + host), 200)
            mock.assert_called_once_with(QUERY, LIBRARY, None)


if __name__ == "__main__":
    unittest.main()
