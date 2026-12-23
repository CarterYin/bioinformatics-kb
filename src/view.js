function tierBadge(x){return '<span class="badge '+x.source_tier+'">'+esc(tierText(x.source_tier))+'</span>'}
function wordButton(word){return '<button class="word" data-word="'+esc(word)+'">'+mark(word)+'</button>'}
function bindTerms(){
 by('[data-word]',b=>b.onclick=()=>{q.value=b.dataset.word;switchTo('all');q.focus()})
}
function relatedSection(i){
 const targets=cross[i]||[];
 if(!targets.length)return '';
 return '<h3>'+(i<N?'相关考题':'相关知识点')+'</h3>'+targets.map(k=>'<button class="jump study" data-jump="'+k+'">'+(k>=N?tierBadge(questions[k-N]):'')+'<span>'+esc(titleOf(k))+'</span>'+icon('go',15)+'</button>').join('')
}
function chart(n){
 const len=[300,100,45,45,30],s=len.slice(0,n).reduce((a,b)=>a+b,0);
 $('example').innerHTML='<div class="between"><strong>组装总长 1,000 kb</strong><div class="step"><span>累计片段</span><button id="less" aria-label="减少一个片段" '+(n===1?'disabled':'')+'>'+icon('minus',15)+'</button>'+n+'<button id="more" aria-label="增加一个片段" '+(n===5?'disabled':'')+'>'+icon('plus',15)+'</button></div></div><div class="track">'+len.map((a,i)=>'<button title="第 '+(i+1)+' 段 · '+a+' kb" aria-label="累计到第 '+(i+1)+' 段" data-n="'+(i+1)+'" style="width:'+a/10+'%" class="'+(i>=n?'dim':'')+'">'+(i<2?a:'')+'</button>').join('')+'<span>其余片段</span></div><div aria-live="polite" class="formula">'+len.slice(0,n).join(' + ')+' = '+s+' kb'+(n===5?'，首次达到一半。':'，还差 '+(500-s)+' kb 达到一半。')+'</div><div class="between calcLink"><b>'+(n===5?'N50 = 30 kb　L50 = 5':'继续添加片段')+'</b><button id="directCalc">'+icon('calc',15)+'自定义计算</button></div>';
 bind('less',()=>chart(n-1));bind('more',()=>chart(n+1));by('[data-n]',b=>b.onclick=()=>chart(+b.dataset.n));bind('directCalc',()=>openCalculators('n50'))
}
// Format only the inline typography present in this document. Always escape
// source text and create search highlights on text, never on generated HTML.
function richLine(raw){
 let out='',pos=0;
 for(const m of raw.matchAll(/\x60([^\x60]+)\x60|\*\*([^*]+?)\*\*|(?<![\w*])\*([^*\n]+?)\*(?![\w*])/gu)){
  out+=mark(raw.slice(pos,m.index));
  const tag=m[1]?'code':m[2]?'strong':'em';
  out+='<'+tag+'>'+mark(m[1]||m[2]||m[3])+'</'+tag+'>';
  pos=m.index+m[0].length
 }
 return out+mark(raw.slice(pos))
}
function md(raw){
 const lines=raw.split(/\r?\n/),parts=[];
 const pipe=s=>/^\s*\|.*\|\s*$/.test(s||'');
 const cells=s=>s.trim().slice(1,-1).split('|').map(x=>x.trim());
 const rule=s=>pipe(s)&&cells(s).every(x=>/^:?-+:?$/.test(x));
 const row=(s,tag)=>'<tr>'+cells(s).map(x=>'<'+tag+'>'+richLine(x)+'</'+tag+'>').join('')+'</tr>';
 for(let i=0;i<lines.length;){
  const line=lines[i++],txt=line.trim();
  if(txt.startsWith('\x60\x60\x60')){
   const code=[];
   while(i<lines.length&&!lines[i].trim().startsWith('\x60\x60\x60'))code.push(lines[i++]);
   i++;parts.push('<pre>'+mark(code.join('\n'))+'</pre>');continue
  }
  if(pipe(line)&&rule(lines[i])){
   i++;let table='<div class="tablewrap" tabindex="0"><table><thead>'+row(line,'th')+'</thead><tbody>';
   while(i<lines.length&&pipe(lines[i]))table+=row(lines[i++],'td');
   parts.push(table+'</tbody></table></div>');continue
  }
  if(!txt){parts.push('<div class="break"></div>');continue}
  const h=txt.match(/^#{1,5}\s+(.+)$/);
  if(h)parts.push('<h4>'+richLine(h[1])+'</h4>');
  else parts.push('<p>'+richLine(line)+'</p>')
 }
 return parts.join('')
}
function plainExam(x){
 return [x.source_label,typeText(x.type),x.chapter,'【题目】',x.question,...x.options,...x.images.map(im=>im.caption),'【采分点】',...x.key_points,'【参考答案】',x.answer,...x.alt_answers.map(a=>'【补充答法】\n'+a),'【考场提示】',x.exam_tip,'【关键词】',x.keywords.join('　'),'【出处】',x.source_ref].filter(Boolean).join('\n')
}
function suggestedCalc(x){
 if(x.type!=='calculation')return '';
 const text=x.question+' '+x.keywords.join(' ');
 if(/\b[NL]G?50\b/i.test(text))return 'n50';
 if(/混淆矩阵|敏感性|灵敏度|特异性|特异度|召回率|F1\b/.test(text))return 'confusion_matrix';
 if(/等位基因频率|基因型频率/.test(text))return 'allele_freq';
 if(/二级结构|自由能|点括号|发夹环/.test(text))return 'rna_structure';
 return ''
}
function readExam(x){
 const hit=questionHits.get(current),calc=suggestedCalc(x);
 const normal=matchPattern;
 if(hit?.term&&hit.term.length<=128&&!matchWords(hit.term)){
  const t=hit.term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  matchPattern=new RegExp(normal?normal.source+'|'+t:t,'giu')
 }
 const tools='<div class="actions"><button id="raw" title="查看原文" aria-label="查看原文" class="ico">'+icon('file')+'</button><button id="copy" class="ico" title="复制题目和答案" aria-label="复制题目和答案">'+icon('copy')+'</button><button class="ico" id="save">'+icon('book')+'</button></div>';
 const single=x.question.length<=84&&!/[\r\n]/.test(x.question);
 const title=single?'<h1>'+richLine(x.question)+'</h1>':'<div class="stem md" role="heading" aria-level="1">'+md(x.question)+'</div>';
 const images=x.images.map((im,k)=>'<figure><button data-img="'+k+'" title="点击放大"><img alt="'+esc(im.caption||'原题配图')+'" src="'+esc(im.src)+'"></button><figcaption>'+mark(im.caption||'')+'</figcaption></figure>').join('');
 const kp='<section class="points"><div class="between"><b>'+icon('target',17)+'核心采分点</b>'+(calc?'<button id="directCalc">'+icon('calc',15)+'计算工具</button>':'')+'</div><ul>'+x.key_points.map(k=>'<li>'+richLine(k)+'</li>').join('')+'</ul></section>';
 const alt=x.alt_answers.length?'<details id="alternatives" '+(hit?.field==='补充答法'?'open':'')+'><summary>补充答法 · '+x.alt_answers.length+' 种</summary>'+x.alt_answers.map(a=>'<div class="md alt">'+md(a)+'</div>').join('')+'</details>':'';
 const keys=x.keywords.map(wordButton);
 const more=keys.length>10?'<details id="moreWords" '+(hit?.field==='关键词'?'open':'')+'><summary>其余 '+(keys.length-10)+' 个关键词</summary><div class="terms">'+keys.slice(10).join('')+'</div></details>':'';
 const hasAnswerHit=hit&&['参考答案','补充答法','考场提示'].includes(hit.field);
 const locator=hit?.field&&hit.field!=='题干'?'<button class="locate" id="locate">'+icon('search',13)+'定位到'+esc(hit.field)+'</button>':'';
 const answer='<details class="answer" id="answerBlock" '+(!prefs.points||hasAnswerHit?'open':'')+'><summary>参考答案</summary><div class="md">'+md(x.answer)+'</div>'+alt+'<div class="flag"><b>'+icon('bulb',16)+'考场提示</b><p>'+richLine(x.exam_tip)+'</p></div></details>';
 detail.innerHTML='<article class="exam">'+back+'<div class="meta"><div class="categories">'+tierBadge(x)+'<span>'+mark(typeText(x.type))+'</span></div>'+tools+'</div><div class="attribution">'+mark(x.source_label)+'<br>'+mark(x.chapter)+'</div>'+title+x.options.map(o=>'<p>'+richLine(o)+'</p>').join('')+locator+images+kp+answer+'<h3>关键词</h3><div class="terms">'+keys.slice(0,10).join('')+'</div>'+more+'<h3>资料出处</h3><p class="ref">'+mark(x.source_ref)+'</p>'+relatedSection(current)+'</article>';
 matchPattern=normal;
 bindTerms();jumps();saveIcon();bind('save',toggleSave);
 bind('raw',()=>modal('原题与答案原文','<div class="plain">'+esc(plainExam(x))+'</div>','rawText'));
 bind('copy',async()=>toast(await copyText(plainExam(x))?'已复制题目、答案及出处':'复制未成功，请手动选择文字'));
 if(calc)bind('directCalc',()=>openCalculators(calc));
 if(locator)bind('locate',()=>{
  const sel=({'关键词':'.terms','采分点':'.points','参考答案':'.answer > .md','补充答法':'#alternatives','考场提示':'.flag','配图':'figure','出处':'.ref','来源':'.attribution','题型':'.categories','章节':'.attribution'})[hit.field];
  if(hasAnswerHit)$('answerBlock').open=true;
  if(hit.field==='补充答法')$('alternatives').open=true;
  if(hit.field==='关键词'&&$('moreWords'))$('moreWords').open=true;
  const target=sel&&(detail.querySelector(sel+' mark')||detail.querySelector(sel));
  (target||detail.querySelector('mark')||detail.firstElementChild).scrollIntoView({block:'center'})
 });
 by('[data-img]',b=>b.onclick=()=>{
  const im=x.images[+b.dataset.img];
  modal(im.caption||'原题配图','<div id="canvas"><img alt="原题配图" id="slide" src="'+esc(im.src)+'"></div>','viewer');
  bind('slide',()=>$('canvas').classList.toggle('zoom'))
 })
}
