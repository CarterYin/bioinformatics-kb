"""Offline contract checks. Never open a socket, run Codex or read a login."""

import importlib.util
import io
import json
import os
import threading
import unittest
from contextlib import contextmanager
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

MODELS = [
    {"id": "example-1", "name": "通用", "description": "General use."},
    {"id": "example-2", "name": "快速", "description": "Fast and efficient for everyday tasks."},
    {"id": "example-3", "name": "推理", "description": "Most capable model for complex reasoning."},
]
MODEL_MENU = [{"id": m["id"], "name": m["name"]} for m in MODELS]
LOGIN = (0, "", "Logged in using ChatGPT")
SUCCESS = (0, '{"type":"item.completed","item":{"type":"agent_message","text":"[1] [2]"}}\n'
              '{"type":"turn.completed"}', "")


@contextmanager
def simulated_client(replies, models=MODELS, login=LOGIN):
    responses = iter(replies)

    def run_cli(argv, *args, **kwargs):
        if argv == ["fake-cli", "login", "status"]:
            return login
        result = next(responses)
        if isinstance(result, Exception):
            raise result
        return result

    with patch.object(serve, "cli_environment", return_value={}), \
            patch.object(serve, "available_models", return_value=models), \
            patch.object(serve.tempfile, "TemporaryDirectory") as tmp, \
            patch.object(serve, "run_cli", side_effect=run_cli) as run:
        tmp.return_value.__enter__.return_value = "中文 空格"
        yield run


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
        with simulated_client([]) as run, self.assertRaisesRegex(serve.Problem, "CODEX_BIN"):
            serve.answer(QUERY, LIBRARY, None)
        run.assert_not_called()

    def test_automatic_without_catalog_uses_cli_default(self):
        with simulated_client([SUCCESS, SUCCESS], models=[]) as run:
            for data in (QUERY, dict(QUERY, model="")):
                self.assertEqual(serve.answer(data, LIBRARY, "fake-cli"), "[1] [2]")
                self.assertEqual(run.call_args_list[-2].args[0], ["fake-cli", "login", "status"])
                argv, directory, env, payload = run.call_args.args
                self.assertIn("--ephemeral", argv)
                self.assertEqual(directory, "中文 空格")
                self.assertEqual(payload, serve.build_prompt(QUERY, LIBRARY))
                self.assertNotIn("--model", argv)
                self.assertEqual(argv[argv.index("--effort") + 1], "low")
                self.assertEqual(argv[-1], "-")

    def test_select_by_question_and_model_description(self):
        for question, expected in (("测序是什么", "example-2"), ("N50 怎么计算", "example-3"),
                                   ("比较 A 与 B", "example-3"), ("基因组测序。" * 60, "example-3")):
            with self.subTest(question=question):
                self.assertEqual(serve.pick_model(question, MODELS), expected)
        unknown = [{"id": "first", "description": ""}, {"id": "second", "description": ""}]
        self.assertEqual(serve.pick_model("测序是什么", unknown), "first")
        self.assertEqual(serve.pick_model("N50 怎么计算", []), "")

    def test_automatic_and_manual_selection_stay_out_of_prompt(self):
        cases = [
            (dict(QUERY, q="测序是什么"), "example-2"),
            (dict(QUERY, q="N50 怎么计算", model=""), "example-3"),
            (dict(QUERY, q="测序是什么", model="example-3"), "example-3"),
            (dict(QUERY, q="N50 怎么计算", model="example-1"), "example-1"),
        ]
        with simulated_client([SUCCESS] * len(cases)) as run:
            for data, expected in cases:
                self.assertEqual(serve.answer(data, LIBRARY, "fake-cli"), "[1] [2]")
                self.assertEqual(run.call_args_list[-2].args[0], ["fake-cli", "login", "status"])
                argv, directory, env, payload = run.call_args.args
                self.assertEqual(argv.count("--model"), 1)
                self.assertEqual(argv[argv.index("--model") + 1], expected)
                self.assertEqual(argv[-1], "-")
                self.assertEqual(payload, serve.build_prompt(dict(QUERY, q=data["q"]), LIBRARY))

    def test_manual_choice_must_exactly_match_current_visible_catalog(self):
        for value in ("EXAMPLE-1", "external-choice", "example-1 ", "通用", "--help", False, 0, None, {}, []):
            with self.subTest(value=value), simulated_client([]) as run:
                with self.assertRaisesRegex(serve.Problem, "重新选择"):
                    serve.answer(dict(QUERY, model=value), LIBRARY, "fake-cli")
                run.assert_called_once()
                self.assertEqual(run.call_args.args[0], ["fake-cli", "login", "status"])
        with simulated_client([], models=[]) as run:
            with self.assertRaisesRegex(serve.Problem, "重新选择"):
                serve.answer(dict(QUERY, model="example-1"), LIBRARY, "fake-cli")
            run.assert_called_once()

    def test_explicit_model_rejection_never_falls_back(self):
        with simulated_client([(1, "", "model_not_found"), SUCCESS]) as run:
            with self.assertRaisesRegex(serve.Problem, "更换模型"):
                serve.answer(dict(QUERY, model="example-3"), LIBRARY, "fake-cli")
            self.assertEqual(run.call_count, 2)
            self.assertIn("example-3", run.call_args.args[0])

    def test_unavailable_model_retries_default_only_once(self):
        for failure in ((1, "", "model_not_found"),
                        (1, "", "The model 'example-2' is not supported with this account"),
                        (1, "", "The 'example-2' model is not supported when using Codex with a ChatGPT account."),
                        (1, '{"type":"turn.failed","error":{"code":"model_not_found"}}', "")):
            with self.subTest(failure=failure), simulated_client([failure, SUCCESS]) as run:
                self.assertEqual(serve.answer(dict(QUERY, q="测序是什么"), LIBRARY, "fake-cli"), "[1] [2]")
                first, second = [c.args for c in run.call_args_list if c.args[0][1] == "exec"]
                self.assertIn("--model", first[0])
                self.assertNotIn("--model", second[0])
                self.assertEqual(first[3], second[3])
        failure = (1, "", "model_not_found")
        with simulated_client([failure, failure]) as run:
            with self.assertRaises(serve.Problem):
                serve.answer(QUERY, LIBRARY, "fake-cli")
            self.assertEqual(sum(c.args[0][1] == "exec" for c in run.call_args_list), 2)
        with simulated_client([failure], models=[]) as run:
            with self.assertRaises(serve.Problem):
                serve.answer(QUERY, LIBRARY, "fake-cli")
            self.assertEqual(run.call_count, 2)

    def test_no_model_retry_on_login_timeout_quota_or_generic_failures(self):
        with simulated_client([], login=(1, "Not logged in", "")) as run:
            with self.assertRaisesRegex(serve.Problem, "登录"):
                serve.answer(QUERY, LIBRARY, "fake-cli")
            run.assert_called_once()
        for failure in (serve.Problem("timeout"), (1, "", "401 please login"),
                        (1, "", "model quota exceeded 429"), (1, "", "unknown feature"),
                        (1, "", "Model example-2: feature xyz is not supported"),
                        (1, "", "model output parser not found"),
                        (1, SUCCESS[1].splitlines()[0], "model_not_found"),
                        (1, "", "network connection failed"), (1, "", "model response timeout")):
            with self.subTest(failure=failure), simulated_client([failure]) as run:
                with self.assertRaises(serve.Problem):
                    serve.answer(QUERY, LIBRARY, "fake-cli")
                self.assertEqual(run.call_count, 2)

    def test_catalog_returns_only_visible_entries_in_stable_priority_order(self):
        catalog = {"identity": "private", "models": [
            {"slug": "test-1", "display_name": "bad\nname", "description": "General",
             "visibility": "list", "priority": 3},
            {"slug": "test-3", "description": "Old", "visibility": "list", "priority": 5},
            {"slug": "test-3", "display_name": "示例", "description": "Fast", "visibility": "list", "priority": 1},
            {"slug": "test-2", "visibility": "list", "priority": 1, "instructions": "private"},
            {"slug": "hidden", "visibility": "hide"}, {"slug": "unknown"},
            {"slug": "--bad", "visibility": "list"}, False, None,
        ]}
        with patch.object(Path, "is_file", return_value=True), \
                patch.object(Path, "open", return_value=io.BytesIO(json.dumps(catalog).encode())):
            self.assertEqual(serve.available_models(), [
                {"id": "test-3", "name": "示例", "description": "Fast"},
                {"id": "test-2", "name": "test-2", "description": ""},
                {"id": "test-1", "name": "test-1", "description": "General"},
            ])

    def test_missing_or_invalid_model_catalog_is_optional(self):
        with patch.object(Path, "is_file", return_value=False), patch.object(Path, "open", side_effect=OSError()):
            self.assertEqual(serve.available_models(), [])
        with patch.object(Path, "is_file", return_value=True), patch.object(serve, "MODEL_CACHE_LIMIT", 36):
            for raw in (b"{}", b"[]", b'{"models": null}', b"bad", b"x" * 37):
                with patch.object(Path, "open", return_value=io.BytesIO(raw)):
                    self.assertEqual(serve.available_models(), [])
            with patch.object(Path, "open", side_effect=OSError("busy")):
                self.assertEqual(serve.available_models(), [])

    def test_login_cache_refresh_and_sign_out(self):
        srv = SimpleNamespace(login_lock=threading.Lock(), login_expiry=0.0)
        success = (0, "", "Logged in using ChatGPT\n")
        signed_out = (1, "Not logged in", "")
        with patch.object(serve, "cli_environment", return_value={}), \
                patch.object(serve, "available_models", return_value=MODELS) as catalog, \
                patch.object(serve, "find_cli", side_effect=["old", "new", None]) as find, \
                patch.object(serve.tempfile, "TemporaryDirectory") as tmp, \
                patch.object(serve.time, "monotonic", return_value=10.0) as now, \
                patch.object(serve, "run_cli", side_effect=[success, signed_out, signed_out]) as run:
            tmp.return_value.__enter__.return_value = "session"
            self.assertEqual(serve.codex_status(srv),
                             {"codexAvailable": True, "codexConnected": True, "models": MODEL_MENU})
            run.assert_called_once_with(["old", "login", "status"], "session", {}, timeout=4)
            now.return_value = 70.0
            self.assertTrue(serve.codex_status(srv)["codexConnected"])
            self.assertEqual(find.call_count, 1)
            with self.assertRaisesRegex(serve.Problem, "登录"):
                serve.answer(QUERY, LIBRARY, srv.cli)
            self.assertEqual(serve.codex_status(srv, refresh=True),
                             {"codexAvailable": True, "codexConnected": False, "models": []})
            run.assert_called_with(["new", "login", "status"], "session", {}, timeout=4)
            now.return_value += serve.LOGIN_TTL
            self.assertEqual(serve.codex_status(srv),
                             {"codexAvailable": False, "codexConnected": False, "models": []})
            catalog.assert_called_once_with()
            self.assertEqual(run.call_count, 3)
            self.assertTrue(all(c.args[0][1:] == ["login", "status"] for c in run.call_args_list))

    def test_login_errors_fail_closed(self):
        srv = SimpleNamespace(login_lock=threading.Lock(), login_expiry=0.0)
        failures = [serve.Problem("timeout"), OSError("missing"), (0, "Not logged in using ChatGPT", ""),
                    (0, "Logged in using an API key", ""), (1, "Logged in using ChatGPT", "")]
        with patch.object(serve, "cli_environment", return_value={}), \
                patch.object(serve, "find_cli", return_value="mock"), \
                patch.object(serve.tempfile, "TemporaryDirectory"), \
                patch.object(serve, "run_cli", side_effect=failures):
            for _ in failures:
                self.assertEqual(serve.codex_status(srv, refresh=True),
                                 {"codexAvailable": True, "codexConnected": False, "models": []})

    def test_prebuilt_page(self):
        if not (serve.ROOT / "index.html").is_file():
            self.skipTest("Run in a checkout with index.html to check the embedded data.")
        _, cards, bank = serve.load_library(serve.ROOT)
        self.assertTrue(cards and bank["questions"])

    def test_http_guards(self):
        host = "127.0.0.1:54871"
        srv = SimpleNamespace(root=serve.ROOT, host=host, base="/random/", cli=None,
                              library=LIBRARY, ask_lock=threading.Lock(), quick=False,
                              stopping=threading.Event())

        def status(origin, url="/random/ask", header="1", data=QUERY):
            payload = json.dumps(data).encode()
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
            origin = "http://" + host
            stop = "/random/stop"
            self.assertEqual(status(origin, stop, data={}), 403)
            srv.quick = True
            self.assertEqual(status("https://example.invalid", stop, data={}), 403)
            self.assertEqual(status(origin, stop, "0", {}), 403)
            self.assertEqual(status(origin, "/stop", data={}), 403)
            self.assertEqual(status(origin, stop, data=QUERY), 400)
            with srv.ask_lock:
                self.assertEqual(status(origin, stop, data={}), 409)
            self.assertFalse(srv.stopping.is_set())
            self.assertEqual(status(origin, stop, data={}), 200)
            self.assertTrue(srv.stopping.is_set())
            self.assertEqual(status(origin), 409)
            mock.assert_called_once_with(QUERY, LIBRARY, None)

    def test_idle_only_after_30_minutes_and_not_busy(self):
        srv = SimpleNamespace(last_used=1.0, ask_lock=threading.Lock(), stopping=threading.Event())
        with patch.object(serve.time, "monotonic", return_value=1800.0):
            serve.stop_if_idle(srv)
            self.assertFalse(srv.stopping.is_set())
        with patch.object(serve.time, "monotonic", return_value=1801.0):
            with srv.ask_lock:
                serve.stop_if_idle(srv)
                self.assertFalse(srv.stopping.is_set())
            serve.stop_if_idle(srv)
            self.assertTrue(srv.stopping.is_set())

    def test_reuse_requires_proof_without_sending_token(self):
        token = "t" * 43
        nonce = "1" * 32
        state = SimpleNamespace(stem="instance", read_bytes=lambda: json.dumps([60200, token]).encode())
        with patch.object(serve.http.client, "HTTPConnection") as connect, \
                patch.object(serve.secrets, "token_hex", return_value=nonce):
            client = connect.return_value
            response = client.getresponse.return_value
            response.status = 200
            response.read.return_value = b"invalid"
            self.assertIsNone(serve.existing_url(state))
            connect.assert_called_with("127.0.0.1", 60200, timeout=0.6)
            client.request.assert_called_with("GET", "/_review/" + nonce)
            response.read.return_value = serve.proof(token, state.stem, 60200, nonce)
            self.assertEqual(serve.existing_url(state), f"http://127.0.0.1:60200/{token}/")
            state.stem = "other"
            self.assertIsNone(serve.existing_url(state))

    def test_local_csp_and_status(self):
        host = "127.0.0.1:54871"
        html = b"connect-src 'none'; base-uri" * 2
        library = (html, CARDS, {})
        srv = SimpleNamespace(root=serve.ROOT, host=host, base="/random/", cli=None,
                              library=library, quick=True, stopping=threading.Event(),
                              login_lock=threading.Lock(), login_expiry=0.0)

        def get(path):
            headers = f"GET {path} HTTP/1.0\r\nHost: {host}\r\n\r\n"
            output = bytearray()
            conn = SimpleNamespace(makefile=lambda *args: io.BytesIO(headers.encode()),
                                   sendall=lambda data: output.extend(data))
            serve.Handler(conn, ("127.0.0.1", 1), srv)
            return bytes(output).split(b"\r\n\r\n", 1)[1]

        with patch.object(serve, "load_library", return_value=library):
            self.assertEqual(get("/random/"), b"connect-src 'self'; base-uriconnect-src 'none'; base-uri")
            self.assertEqual(library[0], html)
            with patch.object(serve, "find_cli", return_value=None) as find:
                status = json.loads(get("/random/status"))
                self.assertTrue(status["quick"])
                self.assertFalse(status["codexAvailable"])
                self.assertFalse(status["codexConnected"])
                self.assertEqual(status["models"], [])
                srv.quick = False
                self.assertFalse(json.loads(get("/random/status"))["quick"])
                self.assertEqual(find.call_count, 1)
                self.assertFalse(json.loads(get("/random/status?refresh=1"))["codexConnected"])
                self.assertEqual(find.call_count, 2)
            with patch.object(serve, "find_cli", return_value="mock"), \
                    patch.object(serve, "cli_environment", return_value={}), \
                    patch.object(serve.tempfile, "TemporaryDirectory"), \
                    patch.object(serve, "logged_in", return_value=True), \
                    patch.object(serve, "available_models", side_effect=[MODELS, MODELS[:1]]) as catalog:
                status = json.loads(get("/random/status?refresh=1"))
                self.assertTrue(status["codexConnected"])
                self.assertEqual(status["models"], MODEL_MENU)
                self.assertEqual(json.loads(get("/random/status"))["models"], MODEL_MENU)
                self.assertEqual(json.loads(get("/random/status?refresh=1"))["models"], MODEL_MENU[:1])
                self.assertEqual(catalog.call_count, 2)


if __name__ == "__main__":
    unittest.main()
