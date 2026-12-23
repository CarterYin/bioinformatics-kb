'use strict';

// Run with Node.js 18+ from any directory. Only read JSON from index.html.
// Load the two local ranking modules without starting a browser or a server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');

function embedded(id) {
  const tag = '<script type="application/json" id="' + id + '">';
  const pos = html.indexOf(tag);
  assert.notEqual(pos, -1, '缺少数据块 ' + id);
  const end = html.indexOf('</script>', pos);
  assert.notEqual(end, -1, '数据块未闭合 ' + id);
  return JSON.parse(html.slice(pos + tag.length, end));
}

function load(file, input, value, name) {
  const source = read(file).trim();
  assert.ok(html.includes(source), file + ' 与 index.html 不一致，请先重新构建');
  return new Function(input, '"use strict";\n' + source + '\nreturn ' + name)(value);
}

const { cards } = embedded('data');
const bank = embedded('examBank');
const { questions } = bank;
assert.ok(cards.length && questions.length, '两类资料均应有内容');
const before = JSON.stringify([cards, bank]);
const rankCards = load('src/search.js', 'cards', cards, 'rankCards');
const rankExam = load('src/bank-search.js', 'bank', bank, 'rankExam');
const examIds = query => rankExam(query).map(hit => hit.i);

for (const [label, rank, records] of [
  ['课程', rankCards, cards],
  ['题库', examIds, questions],
]) {
  for (const query of ['', ' \t\n']) {
    assert.deepEqual(rank(query), records.map((_, i) => i), label + ' 空搜索应保持原序');
  }
  for (const query of ['$$$', 'zzq9unrelated8kbprobe713']) {
    assert.deepEqual(rank(query), [], label + ' 无关输入 ' + query);
  }
  // Reproduce adding, deleting and re-entering the second Chinese character.
  const short = rank('测');
  const full = rank('测序');
  assert.ok(short.length > full.length && full.length > 0, label + ' 测 → 测序');
  assert.deepEqual(rank('测'), short);
  assert.deepEqual(rank('测序'), full);
  assert.ok(full.every(i => short.includes(i)), label + ' 完整词的结果应命中首字');
  assert.deepEqual(rank('gwas'), rank('GWAS'), label + ' GWAS 大小写');
  for (const word of ['GWAS', 'N50', 'Illumina', 'BLAST', 'miRNA', 'HMM']) {
    const ids = new Set(rank(word));
    for (let n = 2; n < word.length; n++) {
      const prefix = word.slice(0, n);
      assert.ok(rank(prefix).some(i => ids.has(i)), label + ' 前缀 ' + prefix + ' → ' + word);
    }
  }
}

// A repeated question in two years may legitimately tie for first place.
const normalized = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
for (const [i, card] of cards.entries()) {
  const hits = rankCards(card.title);
  assert.ok(hits.includes(i), '课程标题漏检 ' + card.key);
  assert.equal(cards[hits[0]].title, card.title, '课程标题未居首 ' + card.key);
}
for (const [i, question] of questions.entries()) {
  const hits = rankExam(question.question);
  assert.ok(hits.some(hit => hit.i === i && hit.score === 100), '原题漏检 ' + question.id);
  assert.equal(normalized(questions[hits[0].i].question), normalized(question.question),
    '原题未居首 ' + question.id);
}

function checkTerms(records, field, rank) {
  const matches = new Map();
  for (const [i, item] of records.entries()) {
    for (const term of item[field]) {
      if (!matches.has(term)) matches.set(term, new Set(rank(term)));
      assert.ok(matches.get(term).has(i), (item.key || item.id) + ' 漏检 ' + term);
    }
  }
  return matches.size;
}
const aliases = checkTerms(cards, 'aliases', rankCards);
const keywords = checkTerms(questions, 'keywords', examIds);

for (const query of ['N50 L50', 'GWAS 曼哈顿图', 'DNA 测序']) {
  const card = cards[rankCards(query)[0]];
  const question = questions[rankExam(query)[0]?.i];
  assert.ok(card && question, query + ' 应同时命中课程与考题');
  for (const record of [card, question]) {
    const haystack = normalized([record.title, record.question, record.body, record.answer,
      ...(record.aliases || []), ...(record.keywords || []), ...(record.key_points || [])].join(' '));
    for (const word of query.split(' ')) {
      assert.ok(haystack.includes(normalized(word)), query + ' 首条资料缺少 ' + word);
    }
  }
}

for (const term of ['测序', 'GWAS', 'SNP', 'CNV']) {
  const hits = rankExam(term);
  assert.ok(hits.length > 0 && hits.every(h => h.field !== '章节'), term + ' 不能仅靠章节名命中');
}
assert.equal(JSON.stringify([cards, bank]) === before, true, '检索不应改写原始资料');
console.log('检索测试通过，' + cards.length + ' 条课程知识点，' + questions.length +
  ' 道考题，' + aliases + ' 个不同的课程别名，' + keywords + ' 个不同的题库关键词。');
