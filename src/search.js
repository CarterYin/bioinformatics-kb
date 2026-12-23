// Keep all indexing local. Match Latin terms as words (RNA ≠ miRNA, BLAST ≠ BLASTp).
const rankCards = (() => {
  const fold = text => String(text ?? '').normalize('NFKC').toLowerCase()
    .replace(/[‐‑‒–—−⁻]/g, '-').replace(/[′’‘]/g, "'")
    .replace(/\bde[- ]*bruijn\b/g, 'debruijn').replace(/debruijn *(?:图|graph\b)/g, 'debruijngraph')
    .replace(/\b([pq]) +值/g, '$1值')
    .replace(/\b([nlq]) +(\d+)\b/g, '$1$2')
    .replace(/\b(k[- ]?mer|q[- ]q|p[- ]value|alpha[- ]?fold ?3|ms\s*\/\s*ms)\b/g,
      m => m.replace(/[- /]/g, ''))
    .replace(/(\d)'\s*(?=utr)/g, "$1'")
    .replace(/[^\p{L}\p{N}']+/gu, ' ').trim().replace(/ +/g, ' ');
  const compact = s => s.replace(/ +(?=\p{Script=Han})|(?<=\p{Script=Han}) +/gu, '');
  const docs = cards.map(({title, aliases, body, example, topic}) => ({
    title: compact(fold(title)), aliases: (aliases || []).map(a => compact(fold(a))),
    text: compact(fold([body, example].filter(Boolean).join(' '))), topic: compact(fold(topic))
  }));
  const indices = docs.map((_, i) => i);
  const han = /^\p{Script=Han}+$/u;
  function scores(term) {
    // Avoid matching a search term across the word boundary in 观测 + 序列.
    const test = term === '测序' ? s => s.replaceAll('观测序列','观测 序列').includes(term)
      : han.test(term) ? s => s.includes(term) : (() => {
      const start = /^[a-z0-9]/.test(term) ? '(?<![a-z0-9])' : '';
      const end = /[a-z0-9]$/.test(term) ? '(?![a-z0-9])' : '';
      const pattern = new RegExp(start + term + end);
      return s => pattern.test(s);
    })();
    return docs.map(d => {
      const titleHit = test(d.title);
      const aliasHit = d.aliases.includes(term);
      const h = d.title === term ? 26 : titleHit ? 13 : 0;
      const a = aliasHit ? 17 : d.aliases.some(test) ? 7 : 0;
      const body = test(d.text) ? 4 : 0;
      return Math.max(h, a, body) + (titleHit && aliasHit ? 4 : 0)
        + (body && (h || a) ? 2 : 0) + (d.topic === term ? 6 : 0);
    });
  }
  // A compact dictionary lets us segment unfamiliar Chinese questions without a network tokenizer.
  const vocabulary = new Set();
  for (const d of docs) {
    for (const field of [d.title, ...d.aliases, d.text, d.topic]) {
      for (const part of field.match(/\p{Script=Han}{2,}/gu) || []) {
        for (let i = 0; i < part.length - 1; i++) {
          for (let n = 2; n <= Math.min(9, part.length - i); n++) vocabulary.add(part.slice(i, i+n));
        }
      }
    }
  }
  const filler = /怎么计算|如何计算|怎么算|请问|请帮我|帮我|讲一下|简单介绍|详细介绍|解释一下|如何理解|怎么理解|什么叫做?|什么是|为什么|为啥|为何|是什么|代表什么|有哪些|有什么|有何|有什么样|能不能|能否|怎么看|怎么|如何|怎样|哪些|是否|多少|多大|之间|分别|以及|或者|和|与|跟|及|的|了|吗|呢|区别|区分|不同|差别|差异|联系|异同|比较一下|对比一下|定义|概念|含义|意思|可以|需要|依赖|举例|简述|描述|介绍|讲解|解释|计算方法|计算公式|公式|\b(?:what|which|how|why|is|are|a|an|the|of|and|or|vs|versus|between|difference|compare|explain)\b/gu;
  const comparison = /区别|不同|联系|异同|差别|差异|对比|区分|和|与|跟|、|\b(?:vs|and|versus|difference|compare)\b/iu;
  const noise = new Set(['存在','没有','知识','结果','回答','信息','正确','使用','影响','作用','分析','数据','研究','说明','问题','计算','原理','用来','过程','表示','方式','方法','原因','关系','相关','常见','主要','目的','进行','判断','可能','这里','真实','未知','合适','选择','知识点','不在','内容','术语']);
  return function rankCards(query) {
    const input = String(query ?? '').trim();
    if (!input) return indices.slice();
    const norm = fold(input.slice(0, 320));
    if (!norm) return [];
    const whole = compact(norm);
    const stripped = norm.replace(filler, ' ').trim().replace(/ +/g, ' ');
    const context = compact(stripped);
    const exact = scores(whole);
    // Keep Latin words intact when present. For unfinished runs such as
    // GW → GWA → GWAS and N5 → N50, fall back to title/alias word prefixes.
    if (/^[a-z][a-z0-9]{1,30}$/.test(whole) && !exact.some(n => n >= 13)) {
      const prefix = new RegExp('(?:^|[^a-z0-9])'+whole+'[a-z0-9]');
      for (let i=0; i<docs.length; i++) {
        const d=docs[i];
        const p=(prefix.test(d.title)?10:0)+(d.aliases.some(a=>prefix.test(a))?9:0);
        if(p)exact[i]=Math.max(exact[i],p)
      }
    }
    const terms = new Set();
    const parts = docs.some(d => d.aliases.includes(context)) ? [context] :
      stripped.split(' ').filter(Boolean);
    for (const part of parts) {
      const key = compact(part);
      if (key.length > 1 && docs.some(d => d.aliases.includes(key))) {
        terms.add(key);
        continue;
      }
      for (const word of part.match(/\p{Script=Han}+|[a-z0-9'α-ω]+/gu) || []) {
        if (!han.test(word)) { terms.add(word); continue; }
        for (let i = 0; i < word.length - 1;) {
          let n = Math.min(word.length - i, 9);
          while (n >= 2 && !vocabulary.has(word.slice(i, i+n))) n--;
          if (n >= 2) terms.add(word.slice(i, i+n));
          i += n;
        }
      }
    }
    for (const t of terms) {
      if (noise.has(t) && t !== whole && t !== context) terms.delete(t);
    }
    const groups = Array.from(terms).slice(0, 24).map(term => {
      const values = term === whole ? exact : scores(term);
      const df = values.filter(Boolean).length;
      return {term, values, weight: Math.log(1 + docs.length / Math.max(df, 1)), df};
    }).filter(g => g.df);
    const total = groups.reduce((sum, g) => sum + g.weight, 0);
    const compare = comparison.test(input) && groups.length > 1;
    const joint = groups.length > 1 && indices.some(i =>
      groups.every(g => g.values[i]) && groups.some(g => g.values[i] >= 7));
    const nested = groups.some(g => groups.some(h => h !== g && h.term.includes(g.term)));
    const definitive = joint && !nested && indices.some(i => groups.every(g => g.values[i] >= 13));
    const weak = groups.length === 1 && han.test(groups[0].term)
      && groups[0].term.length === 2 && context.length >= 5;
    const byCase = /^[a-zA-Z0-9]{2,8}$/.test(input);
    const contextHits = context && context !== whole ? scores(context) : null;
    const ranked = [];
    for (const i of indices) {
      let hit = 0, relevance = 0, best = 0;
      for (const g of groups) {
        const strength = g.values[i];
        if (strength) {
          hit += g.weight;
          relevance += strength * g.weight;
          best = Math.max(best, strength);
        }
      }
      const fraction = total ? hit / total : 0;
      // Prefer one card covering all terms. Keep strong standalone entries for comparisons.
      const phrase = Math.max(exact[i], contextHits?.[i] || 0);
      if (!phrase && ((weak && best < 17) || (definitive && fraction < 1))) continue;
      const separate = best >= 13 && (compare || !joint);
      if (!phrase && !separate && (fraction < 0.58 || (joint && best < 7))) continue;
      const caseBonus = byCase && (cards[i].aliases || []).includes(input) ? 2 : 0;
      const titleBonus = /^[a-z]/.test(whole) && docs[i].title.startsWith(whole) && exact[i] >= 13 ? 6 : 0;
      const score = titleBonus + phrase * 1.5 + fraction * 9 + (total ? relevance / total : 0) + caseBonus;
      ranked.push({i, score});
    }
    ranked.sort((a, b) => b.score - a.score || a.i - b.i);
    return ranked.map(x => x.i);
  };
})();
