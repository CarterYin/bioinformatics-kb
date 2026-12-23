// Search over a read-only projection. Offsets let the UI highlight the actual
// spelling in the source, even for e.g. "RNA二级结构" vs. "RNA 二级结构".
const rankExam = (() => {
  const priority = {past_exam:3, teacher_focus:2, past_collection:1, derived_similar:0};
  const pieces = new Map();
  const latin = c => !!c && /[a-zA-Z0-9Ａ-Ｚａ-ｚ０-９]/.test(c);
  function normalize(s) {
    return s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  }
  function field(name, value, base) {
    const raw = Array.isArray(value) ? value.join('\0') : value;
    if (!raw) return null;
    // A separator prevents phrases from straddling two different keywords.
    let index = new Uint32Array(raw.length + 1);
    let text = '', at = 0;
    for (const c of raw) {
      let piece = pieces.get(c);
      if (piece === undefined) {
        piece = c === '\0' ? c : normalize(c);
        pieces.set(c, piece);
      }
      if (text.length + piece.length >= index.length) {
        const expanded = new Uint32Array(index.length * 2 + piece.length);
        expanded.set(index);
        index = expanded;
      }
      for (let j = 0; j < piece.length; j++) index[text.length + j] = at;
      text += piece;
      at += c.length;
    }
    index[text.length] = at;
    return {name, raw, text, index, base};
  }
  const vocabulary = new Set(), exactKeywords = new Set();
  const docs = bank.questions.map((q, i) => {
    const fields = [
      field('题干', q.question, 84),
      field('关键词', q.keywords, 77),
      field('采分点', q.key_points, 64),
      field('选项', q.options, 62),
      field('参考答案', q.answer, 56),
      field('补充答法', q.alt_answers, 52),
      field('考场提示', q.exam_tip, 49),
      field('配图', q.images.map(im => im.caption || ''), 48),
      field('题型', bank.meta.type_labels[q.type], 47),
      field('来源', [q.source_label, bank.meta.tier_labels[q.source_tier]], 46),
      field('出处', q.source_ref, 42),
      field('章节', q.chapter, 40)
    ].filter(Boolean);
    for (const w of (q.question + ' ' + q.keywords.join(' ')).match(/[a-zA-Z][a-zA-Z0-9]{3,}/g) || []) {
      vocabulary.add(w.toLowerCase());
    }
    for (const w of q.keywords) {
      const t = normalize(w);
      exactKeywords.add(t);
      if (t.length >= 4 && t.length <= 28 && /\p{Script=Han}/u.test(t)) vocabulary.add(t);
    }
    return {i, fields, bonus:priority[q.source_tier] || 0, haystack:fields.map(f=>f.text).join('\0')};
  });
  pieces.clear();
  function locate(f, needle, prefix) {
    const left = latin(needle[0]), right = latin(needle[needle.length-1]);
    for (let p = f.text.indexOf(needle); p !== -1; p = f.text.indexOf(needle, p + 1)) {
      const a = f.index[p], b = f.index[p+needle.length-1]+1;
      if (left && latin(f.raw[a-1])) continue;
      if (right && !prefix && latin(f.raw[b])) {
        if (!(f.raw[b] === 's' && !latin(f.raw[b+1]) && needle.length > 1)) continue;
      }
      // Do not turn formula fragments such as n = 5 into the prefix of N50.
      if (left && right && /^[a-z]\d+$/i.test(needle) && /[=×÷+*/]/.test(f.raw.slice(a,b))) continue;
      if (needle.length <= 4 && !left && !right && /[，,；;。！？（）、()]/.test(f.raw.slice(a,b))) continue;
      if (needle === '测序' && f.raw[a-1] === '观' && f.raw[b] === '列') continue;
      return {at:p, term:f.raw.slice(a,b)};
    }
  }
  function best(doc, needle, prefix = false) {
    if (!doc.haystack.includes(needle)) return null;
    let hit = null;
    for (const f of doc.fields) {
      if ((prefix || hit) && f.base < 75) break;
      // A short term in the shared chapter label (e.g. GWAS in chapter
      // 07) is not evidence that every question in the chapter covers it.
      if (f.name === '章节' && needle.length < 8 &&
          !( /^\d{2}/.test(needle) && f.text.startsWith(needle) ) &&
          f.text.replace(/^\d{2}/,'') !== needle) continue;
      const found = locate(f, needle, prefix);
      if (!found) continue;
      if (f.name === '题干' && f.text === needle) return {i:doc.i, score:100, field:f.name, term:f.raw};
      let score = f.base + doc.bonus;
      if (f.name === '题干') {
        if (found.at < 20) score += 2;
        if (f.text.indexOf(needle, found.at + needle.length) >= 0) score += 1;
      }
      if (f.name === '关键词') {
        const exact = ('\0'+f.text+'\0').includes('\0'+needle+'\0');
        if (hit) {
          hit.score = Math.min(95, hit.score + (exact ? 5 : 3) + (found.at < 15 ? 1 : 0));
          break;
        }
        if (exact) score += 8;
        if (found.at < 15) score += 2;
      }
      hit = {i:doc.i, score, field:f.name, term:found.term};
    }
    return hit;
  }
  // One edited character or one adjacent transposition. Only consulted on
  // failed searches, and only against terms found in titles and keywords.
  function near(a, b) {
    if (Math.abs(a.length-b.length)>1) return false;
    if (b.length > a.length) return near(b,a);
    let i = 0;
    while (i < b.length && a[i] === b[i]) i++;
    if (a.length > b.length) return a.slice(i+1) === b.slice(i);
    return i < a.length && (a.slice(i+1) === b.slice(i+1) ||
      (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2)));
  }
  const fillers = /请问|请简述|什么叫做?|为什么|什么是|是什么|有哪些|有什么|怎么样|怎么算|怎么|如何|怎样|有何|简述|请解释|解释一下|请比较|分别|之间|区别|异同|不同点|比较一下|代表什么|的|和|与|及|或|吗|呢|\b(?:what|is|are|the|vs|and|of|how|to)\b/giu;
  function meaningfulParts(raw) {
    const parts = raw.replace(/\b([nlq]) +(?=\d)/gi,'$1').replace(fillers,' ')
      .match(/[a-zA-Z0-9α-ωΑ-Ω]+|\p{Script=Han}+/gu) || [];
    return [...new Set(parts.map(normalize).filter(t=>t && (t.length>1 || !latin(t))))];
  }
  const order = (a,b) => b.score-a.score || a.i-b.i;
  return function rankExam(query) {
    const raw = String(query ?? '').trim();
    if (!raw) return docs.map(d=>({i:d.i, score:0, field:'', term:''}));
    const needle = normalize(raw);
    if (!needle || (needle.length >= 2 && !exactKeywords.has(needle) && !raw.replace(fillers,' ').match(/[\p{L}\p{N}]/u))) return [];
    const results = new Map();
    function add(hit) {
      if (hit && (results.get(hit.i)?.score ?? -1) < hit.score) results.set(hit.i, hit);
    }
    let direct = false;
    for (const d of docs) {
      const hit = best(d, needle);
      if (hit) { add(hit); if (hit.score >= 75) direct = true; }
    }
    if (!direct && /^[a-z][a-z0-9]{1,26}$/.test(needle)) {
      for (const d of docs) {
        const hit = best(d, needle, true);
        if (hit) { hit.score = Math.min(49, hit.score-45); add(hit); }
      }
    }
    // An explicit multi-word search requires every term. Keep exact phrases
    // first and ignore sentence filler only for this secondary pass.
    if (!direct || /[\s、，,]/.test(raw)) {
      const parts = meaningfulParts(raw.normalize('NFKC'));
      if (parts.length && parts.length <= 8 && !parts.includes(needle)) {
        parts.sort((a,b)=>b.length-a.length);
        for (const d of docs) {
          if (!parts.every(t=>d.haystack.includes(t))) continue;
          const hits = parts.map(t=>best(d,t));
          if (!hits.every(Boolean)) continue;
          const score = Math.round(hits.reduce((n,h)=>n+h.score,0)/hits.length);
          const strong = hits.every(h=>h.score>=75);
          const top = hits.sort(order)[0];
          const value = parts.length === 1 && !direct ? Math.min(95,score)
            : strong ? Math.min(84,Math.round(75+(score-75)*0.45))
            : Math.min(69,Math.round(40+(score-40)*0.65));
          add({...top, score:value});
        }
      }
    }
    if (!results.size && needle.length >= 4 && needle.length <= 28) {
      for (const term of vocabulary) {
        if (!near(needle,term)) continue;
        for (const d of docs) {
          const hit = best(d,term);
          if (hit && hit.score>=75) { hit.score = Math.min(49,hit.score-46); add(hit); }
        }
      }
    }
    return [...results.values()].sort(order);
  };
})();
