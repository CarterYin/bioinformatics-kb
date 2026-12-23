#!/usr/bin/env python3
"""Build the self-contained reader from local data using only the Python standard library."""
import argparse
import base64
import itertools
import json
import os
import re
import sys
import tempfile
from collections import Counter
from pathlib import Path

try:
    from src.relations import build_links
except ModuleNotFoundError:
    sys.exit("构建需要 src/ 与 data/。在精简克隆中可运行 git sparse-checkout set src data tests，或直接打开 index.html。")

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DATA = ROOT / "data"
EXAM = DATA / "生物信息学考场资料.html"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return path.read_text(encoding="utf-8")


def stable_json(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False).replace("</", "<\\/")


def course_data():
    source = json.loads(read(DATA / "knowledge.json"))
    topics, docs, cards = (source[k] for k in ("topics", "docs", "cards"))
    index = {c["key"]: c for c in cards}
    require(len(index) == len(cards) and cards, "知识点 key 必须唯一且不能为空")
    require(len({c["title"] for c in cards}) == len(cards), "知识点标题重复")
    require(len(set(topics)) == len(topics) and set(topics) == {c["topic"] for c in cards},
            "主题清单和知识点不一致")
    featured = source.get("featured", [])
    require(len(set(featured)) == len(featured) and set(featured) <= index.keys(), "featured 中存在重复或未知 key")
    order = featured + [c["key"] for topic in topics for c in cards
                        if c["topic"] == topic and c["key"] not in featured]
    position = {key: i for i, key in enumerate(order)}
    pages = set()
    compiled = []
    for key in order:
        c = index[key]
        require(isinstance(key, str) and key and not key.startswith("exam:"), f"无效的知识点 key {key}")
        require(all(c.get(k) for k in ("body", "aliases", "title", "refs")), f"{key} 缺少必要字段")
        related = c.get("related", [])
        require(set(related) <= index.keys() and key not in related, f"{key} 的关联条目无效")
        compiled.append(dict(c, related=[position[k] for k in related]))
        for doc, first, last in c["refs"]:
            require(all(type(v) is int for v in (doc, first, last)) and str(doc) in docs
                    and 1 <= first <= last <= docs[str(doc)]["length"], f"{key} 课件或页码无效")
            pages.update(f"{doc}-{p}.jpg" for p in range(first, last + 1))
    return {"topics": topics, "docs": docs, "cards": compiled}, cards, pages


def exam_data():
    # Parse JSON only, never execute the source HTML. Preserve the original bytes.
    text = EXAM.read_bytes().decode("utf-8")
    marker = re.search(r"window\.EXAM_BANK_DATA\s*=\s*", text)
    require(marker, "题库缺少 window.EXAM_BANK_DATA")
    start = marker.end()
    bank, end = json.JSONDecoder().raw_decode(text, start)
    raw = text[start:end]
    require(not re.search(r"</script", raw, re.I) and "\r" not in raw, "题库 JSON 含不兼容的 HTML 结束标记或换行符")
    questions, meta = bank["questions"], bank["meta"]
    require(len({q["id"] for q in questions}) == len(questions) == meta["total_questions"],
            "题库 ID 重复或总题数不符")
    for key, field in (("by_type", "type"), ("by_tier", "source_tier"), ("by_chapter", "chapter")):
        require(meta["stats"][key] == dict(Counter(q[field] for q in questions)), f"题库统计不符 {key}")
    for q in questions:
        require(all(q.get(k) for k in ("id", "question", "answer", "source_tier", "type", "chapter")),
                f"{q.get('id')} 缺少必要字段")
        for name in ("key_points", "keywords", "alt_answers", "images", "options"):
            require(isinstance(q[name], list), f"{q['id']} 的 {name} 应为数组")
        for image in q["images"]:
            require(re.fullmatch(r"data:image/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+", image["src"]),
                    f"{q['id']} 含非内嵌图片")
            base64.b64decode(image["src"].partition(",")[2], validate=True)
    wrapper = [base64.b64encode(part.encode("utf-8")).decode("ascii") for part in (text[:start], text[end:])]
    tags = ('<script type="application/json" id="examBank">' + raw + '</script>\n'
            '<script type="application/json" id="original">' + stable_json(wrapper) + '</script>')
    return questions, tags


def fill(template, values):
    for key in values:
        require(template.count(key) == 1, f"模板占位符需恰好出现一次 {key}")
    return re.sub("|".join(map(re.escape, values)), lambda m: values[m[0]], template)


def reader(db, questions, exam):
    js = fill(read(SRC / "client.js"), {
        "__SEARCH__": read(SRC / "search.js"),
        "__EXAM_SEARCH__": read(SRC / "bank-search.js"),
        "__EXAM_VIEW__": read(SRC / "view.js"),
        "__CALCS__": read(SRC / "calcs.js"),
        "__REVIEW__": read(SRC / "review.js"),
        "__CROSS__": stable_json(build_links(db["cards"], questions)),
    })
    html = fill(read(SRC / "index.template.html"), {
        "__DATA__": stable_json(db), "__EXAM__": exam, "__JS__": js,
        "__CSS__": read(SRC / "style.css") + "\n" + read(SRC / "calcs.css"),
    })
    require(html.lower().count("</script>") == 4, "页面内的脚本标签不完整")
    return html


def summary(db, cards):
    topics = db["topics"]
    out = ["# 生物信息学知识点汇总", "",
           f"共 {len(cards)} 条知识点，按 {len(topics)} 个主题整理。页码从第 1 张幻灯片或 PDF 第 1 页起算，点击页码可查看对应预览。", ""]
    for number, topic in enumerate(topics, 1):
        out += [f"## {number}　{topic}", ""]
        for c in cards:
            if c["topic"] != topic:
                continue
            out += ["### " + c["title"], "", " · ".join(c["aliases"][:4]), "", c["body"], ""]
            if c.get("example"):
                out += [c["example"], ""]
            if c.get("note"):
                note = c["note"]
                if c.get("url"):
                    note += f" [{c.get('url_label', 'Illumina 质量分数说明')}]({c['url']})"
                out += [note, ""]
            for doc, ranges in itertools.groupby(sorted(c["refs"]), key=lambda r: r[0]):
                pages = "、".join(f"[{p}](pages/{doc}-{p}.jpg)" for _, a, b in ranges for p in range(a, b + 1))
                out.append(f"- {db['docs'][str(doc)]['name']}　 第 {pages} 页")
            out.append("")
    return "\n".join(out)


def verify_images(expected):
    files = {p.name for p in (ROOT / "pages").glob("*.jpg")}
    missing, extra = expected - files, files - expected
    require(not missing and not extra, f"课件预览缺 {len(missing)} 张，多 {len(extra)} 张。请检查 pages/ 和 refs。")
    for name in sorted(expected):
        p = ROOT / "pages" / name
        require(not p.is_symlink() and p.is_file() and p.stat().st_size > 32, f"预览文件无效 {name}")
        with p.open("rb") as stream:
            require(stream.read(3) == b"\xff\xd8\xff", f"图片格式无效 {name}")
            stream.seek(-2, 2)
            require(stream.read() == b"\xff\xd9", f"图片不完整 {name}")


def write_output(path, content, check):
    raw = content.encode("utf-8")
    if path.is_file() and path.read_bytes() == raw:
        return
    require(not check, f"{path.name} 缺失或已过期，请重新运行 build.py")
    with tempfile.NamedTemporaryFile(dir=ROOT, suffix=".tmp", delete=False) as f:
        tmp = Path(f.name)
        f.write(raw)
    try:
        tmp.chmod(0o644)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description="离线构建生物信息学知识库")
    parser.add_argument("--check", action="store_true", help="对照已生成文件，不写入")
    parser.add_argument("--full", action="store_true", help="同时检查所有课件预览文件")
    args = parser.parse_args()
    db, cards, pages = course_data()
    questions, embedded = exam_data()
    if args.full:
        verify_images(pages)
    outputs = {"index.html": reader(db, questions, embedded), "知识点汇总.md": summary(db, cards)}
    for name, content in outputs.items():
        write_output(ROOT / name, content, args.check)
    verb = "验证" if args.check else "构建"
    print(f"{verb}完成，{len(cards)} 条知识点，{len(questions)} 道题，{len(pages)} 张课件预览" +
          ("已检查" if args.full else "可选"))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, TypeError, KeyError) as exc:
        sys.exit(f"构建失败，{exc}")
