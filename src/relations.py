"""Derive navigation links from common terms, without modifying either source."""
import re
import unicodedata
from collections import Counter

COMMON = set("分析 比较 意义 预测 基因 计算 数据 原理 方法 算法 结构 序列 研究 描述 样本 影响 分类 信息 理论 细胞 解释 模型 功能 实验 应用 目的 蛋白 差异 定义 数量".split())
BROAD = {"rna", "dna", "snp", "蛋白质", "基因组", "染色体", "测序"}


def norm(text):
    return re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", unicodedata.normalize("NFKC", text).lower())


def terms(values):
    return {s for s in map(norm, values) if 2 <= len(s) <= 28 and s not in COMMON}


def build_links(cards, questions):
    aliases = [terms([c["title"], *c["aliases"]]) for c in cards]
    keywords = [terms(q["keywords"]) for q in questions]
    titles = [norm(q["question"]) for q in questions]
    freq = Counter(t for row in keywords for t in row)
    links = []
    for i, words in enumerate(aliases):
        title = norm(cards[i]["title"])
        for j, keys in enumerate(keywords):
            score = 0
            # A fixed summation order keeps builds independent of Python's hash seed.
            for term in sorted(words & keys):
                if term in BROAD and not (term in titles[j] and term in title):
                    continue
                score += (min(len(term), 7) * (1 + 2 / (1 + freq[term]))
                          + 4 * (term in titles[j]) + 3 * (term in title))
            if score >= 5:
                links.append((score, i, j))
    links.sort(key=lambda e: (-e[0], e[1], e[2]))
    n = len(cards)
    out = [[] for _ in range(n + len(questions))]
    buckets = [[] for _ in cards]
    for score, i, j in links:
        buckets[i].append((score, j))
        if len(out[n + j]) < 3:
            out[n + j].append(i)
    for i, group in enumerate(buckets):
        if not group:
            continue
        # Prefer a past question and a teacher emphasis if sufficiently relevant.
        for tier in ("past_exam", "teacher_focus"):
            for score, j in group:
                if score < group[0][0] * 0.42 or questions[j]["source_tier"] != tier:
                    continue
                if any(term in titles[j] for term in aliases[i] & keywords[j]):
                    out[i].append(n + j)
                    break
        for _, j in group:
            if len(out[i]) == 3:
                break
            if n + j not in out[i]:
                out[i].append(n + j)
    return out
