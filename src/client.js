'use strict';
const $=id=>document.getElementById(id);
const {topics,docs,cards}=JSON.parse($('data').textContent);
const bank=JSON.parse($('examBank').textContent), {questions,meta}=bank;
const cross=__CROSS__;
__SEARCH__
__EXAM_SEARCH__
const paths={search:'M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',menu:'M3 6h18M3 12h18M3 18h18',close:'M6 6l12 12M18 6 6 18',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17v.2',folder:'M3 7V5h6l3 3h9v12H3ZM3 10h18',book:'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5Z',all:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',copy:'M8 8h12v13H8ZM4 16V3h11',go:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',plus:'M5 12h14M12 5v14',minus:'M5 12h14'};
const icon=(k,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const by=(q,fn)=>document.querySelectorAll(q).forEach(fn);
const bind=(id,f)=>$(id).onclick=f;
Object.assign(paths,{
 file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
 library:'M4 4h4v16H4ZM11 4v16m3-15 4-1 3 15-4 1Z',
 exam:'M6 5h-2v16h16V5h-2M8 3h8v4H8ZM8 11h8m-8 4h5',
 calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 6h8v3H8ZM8 13h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2m3.8 0h.2',
 moon:'M20.7 14a9 9 0 0 1-10.9-11A9.2 9.2 0 1 0 20.7 14Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
 list:'M4 5h16M4 10h16M4 15h16M4 20h16',
 roomy:'M4 4h16v5H4ZM4 15h16v5H4Z',
 down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',external:'M7 17 18 6M8 6h10v10',
 check:'m5 12 4 4L19 6',bulb:'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4',
 target:'M20 12a8 8 0 1 1-8-8m4 8a4 4 0 1 1-4-4m0 4L20 4m-4 4V4l4-2v4l-4 2',
 history:'M4 6v5h5M4 10a8.5 8.5 0 1 1 2 8M12 7v6l3 2'
});
by('[data-ico]',e=>e.innerHTML=icon(e.dataset.ico));
const palette=['#76906b','#c58341','#268372','#6278a4','#8c7a5f','#9374a0','#c26c59','#5e8c9c','#8d7eae','#a6964f','#458682','#6b8677'];
const dot=t=>'<i class="dot" style="--color:'+palette[topics.indexOf(t)]+'"></i>';
const q=$('q'),dlg=$('dialog'),detail=$('detail'),box=$('inside'),list=$('list'),online=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&/^\/[a-zA-Z0-9_-]{43}\/$/.test(location.pathname);
let hasClient=online;
const modKey=/Mac|iPad|iPhone|iPod/i.test(navigator.platform||'')?'⌘':'Ctrl';
$('focuskey').textContent=modKey+' K';
const N=cards.length, allKeys=[...cards.map(c=>c.key),...questions.map(x=>'exam:'+x.id)];
const titleOf=i=>i>=N?questions[i-N].question:cards[i].title;
const tiers=Object.keys(meta.stats.by_tier),types=Object.keys(meta.stats.by_type),chapters=Object.keys(meta.stats.by_chapter).sort();
const tierText=v=>meta.tier_labels[v],typeText=v=>meta.type_labels[v];
const labels={all:'全部资料',knowledge:'课程知识点',exam:'考场题库',fav:'我的收藏'};
const getSetting=(key,d)=>{try{return JSON.parse(localStorage.getItem(key)??'null')??d}catch{return d}};
function storeSetting(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{toast('设置和收藏仅在当前页面保留')}}
let scope='all',filters={},current=0,results=[],timer,active=null,reply=null,busy=false,questionHits=new Map(),lastSearch=null;
let saved=new Set([].concat(getSetting('bioStudySaved',[])).filter(k=>allKeys.includes(k)));
let prefs={size:17,compact:false,points:false,theme:'light',mode:'auto',...getSetting('bioStudyView',{})};
const savedHas=i=>saved.has(allKeys[i]);
const isSmall=()=>matchMedia('(max-width:710px)').matches;
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2600)}
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}catch{
 const temp=document.createElement('textarea');temp.value=t;(dlg.open?box:document.body).append(temp);temp.select();let ok=false;try{ok=document.execCommand('copy')}catch{}temp.remove();return ok}
}
const groupRefs=c=>{const groups={};for(let [d,a,b] of c.refs){(groups[d]??=[]).push([a,b])}return Object.entries(groups).map(([d,r])=>({d,range:r.sort((a,b)=>a[0]-b[0]).map(([a,b])=>a===b?a:a+'–'+b).join('、'),pages:[...new Set(r.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i)))]}))};
function nav(){
 const box=$('nav'),top=box.scrollTop;
 const btn=(attr,id,name,n,prefix,on)=>'<button data-'+attr+'="'+id+'" class="'+(on?'sel':'')+'" aria-pressed="'+on+'">'+prefix+'<span>'+esc(name)+'</span><span class="count">'+n+'</span></button>';
 const items=[['all',allKeys.length,'all'],['knowledge',N,'library'],['exam',questions.length,'exam'],['fav',saved.size,'book']];
 const main=items.map(([id,n,tag])=>btn('scope',id,labels[id],n,icon(tag,17),scope===id)).join('');
 const knowledge=scope==='knowledge';
 const sub=knowledge?'<div class="navtitle">课程主题</div>'+topics.map((t,i)=>btn('topic',i,t,cards.filter(c=>c.topic===t).length,dot(t),filters.topic===i)).join(''):
 '<div class="navtitle">试题来源</div>'+tiers.map(t=>btn('tier',t,tierText(t),meta.stats.by_tier[t],'<i class="dot '+t+'"></i>',filters.tier===t)).join('')+
 '<div class="navtitle">题型</div>'+types.map(t=>btn('type',t,typeText(t),meta.stats.by_type[t],'',filters.type===t)).join('')+
 '<label class="chapter"><select id="chapter" aria-label="筛选试题章节"><option value="">全部章节</option>'+chapters.map((ch,i)=>'<option value="'+i+'" '+(filters.chapter===ch?'selected':'')+'>'+esc(ch)+'</option>').join('')+'</select>'+icon('down',14)+'</label>';
 box.innerHTML=main+sub;
 box.scrollTop=top;
 $('doccount').textContent=Object.keys(docs).length;
 if($('chapter'))$('chapter').onchange=e=>filterBy('chapter',e.target.value===''?null:chapters[+e.target.value]);
}
$('nav').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.scope)return switchTo(b.dataset.scope);
 if(b.dataset.topic!=null)return filterBy('topic',+b.dataset.topic);
 if(b.dataset.type)return filterBy('type',b.dataset.type);
 if(b.dataset.tier)return filterBy('tier',b.dataset.tier)
};
function menu(show){$('left').classList.toggle('show',show);$('shade').hidden=!show;$('menu').setAttribute('aria-expanded',show)}
function switchTo(id,reset=false){
 scope=id;filters={};if(reset)q.value='';
 menu(false);nav();$('nav').scrollTop=0;refresh()
}
function filterBy(k,v){
 if(k==='topic'||k==='doc'){scope='knowledge';filters=filters[k]===v?{}:{[k]:v}}
 else{if(scope!=='fav')scope='exam';if(v==null||filters[k]===v)delete filters[k];else filters[k]=v}
 nav();refresh();menu(false)
}
function filterChips(){
 const data=Object.entries(filters),host=$('filters');
 host.hidden=!data.length;
 const label=(k,v)=>({tier:tierText(v),type:typeText(v),doc:docs[v]?.label,topic:topics[v],chapter:v})[k];
 host.innerHTML=data.map(([k,v])=>'<button data-remove="'+k+'" title="取消筛选"><span>'+esc(label(k,v))+'</span>'+icon('close',12)+'</button>').join('')+(data.length>1?'<button id="unfilter">清除全部</button>':'');
 by('[data-remove]',b=>b.onclick=()=>filterBy(b.dataset.remove,filters[b.dataset.remove]));
 if($('unfilter'))bind('unfilter',()=>switchTo(scope))
}
function inScope(i){
 if(scope==='fav'&&!savedHas(i))return false;
 if(i<N)return scope!=='exam'&&!filters.tier&&!filters.type&&!filters.chapter&&(filters.topic==null||cards[i].topic===topics[filters.topic])&&(!filters.doc||cards[i].refs.some(r=>r[0]===filters.doc));
 const x=questions[i-N];return scope!=='knowledge'&&(!filters.tier||x.source_tier===filters.tier)&&(!filters.type||x.type===filters.type)&&(!filters.chapter||x.chapter===filters.chapter)
}
function searchResults(query){
 const text=query.trim();
 if(lastSearch?.text!==text){
  const courses=rankCards(text),hits=rankExam(text);
  questionHits=new Map(hits.map(h=>[N+h.i,h]));
  // A result from each source is visible near the top. Long pasted questions
  // and exact question matches take precedence over general course matches.
  const mixed=[],add=(i)=>{if(i!==undefined)mixed.push(i)};
  const full=text.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  const first=cards[courses[0]];
  const direct=first&&[first.title,...first.aliases].some(t=>t.toLowerCase().replace(/\s+/g,'').includes(full));
  const exactCourse=first?.title.normalize('NFKC').toLowerCase().replace(/\s+/g,'')===full;
  const examFirst=text&&hits.length&&!exactCourse&&(hits[0].score===100||(hits[0].score>=75&&(!direct||text.length>9)));
  let a=0,b=0;
  while(a<courses.length||b<hits.length){
   if(b<hits.length&&(a===courses.length||(examFirst?b<=a:b<a)))add(N+hits[b++].i);
   else if(a<courses.length)add(courses[a++]);
  }
  lastSearch={text,mixed,courses};
 }
 return lastSearch.mixed.filter(inScope)
}
// Use the displayed matches, including aliases below the first four.
let renderedQuery=null,composing=false,imeFrame=0,matchPattern=null;
function matchWords(t){
 if(!matchPattern)return false;
 matchPattern.lastIndex=0;return matchPattern.test(t)
}
function setMark(query){
 if(query.trim().length>128){matchPattern=null;return}
 const words=query.trim().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[];
 const parts=[query.trim(),...words].filter(x=>x&&x.length<=128).slice(0,24);
 matchPattern=parts.length?new RegExp([...new Set(parts)].map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'giu'):null
}
function mark(t){
 if(!matchPattern)return esc(t);
 let res='',end=0;matchPattern.lastIndex=0;
 for(const m of t.matchAll(matchPattern)){
  res+=esc(t.slice(end,m.index))+'<mark>'+esc(m[0])+'</mark>';end=m.index+m[0].length
 }
 return res+esc(t.slice(end))
}
function matchingTerms(c){
 const terms=matchPattern?[...c.aliases].sort((a,b)=>Number(matchWords(b))-Number(matchWords(a))):c.aliases;
 return terms.slice(0,5).map(wordButton).join('')
}
function rowContext(c){
 if(!matchPattern||matchWords(c.title)||matchWords(c.topic))return '';
 const alias=c.aliases.find(matchWords);
 if(alias)return '<span class="matched"> · '+mark(alias)+'</span>';
 const k=c.body.search(matchPattern);
 if(k<0)return '';
 return '<span class="matched"> · '+(k>4?'…':'')+mark(c.body.slice(Math.max(0,k-4),k+10))+'…</span>'
}
function syncInput(){
 if(renderedQuery!==q.value)refresh()
}
function afterInput(){
 cancelAnimationFrame(imeFrame);
 imeFrame=requestAnimationFrame(syncInput)
}
let trail=[];
function refresh(){
 renderedQuery=q.value;setMark(q.value);
 document.body.classList.remove('reading');$('clear').hidden=!q.value;$('focuskey').hidden=!!q.value;reply=null;trail=[];
 results=searchResults(q.value);current=results[0]??-1;
 rows();list.scrollTop=0;read()
}
function rowMarkup(i){
 const savedMark=savedHas(i)?icon('book',14):'';
 if(i<N){
  const c=cards[i];
  return '<button class="row" data-id="'+i+'"><strong>'+mark(c.title)+'</strong><small><span class="badge course">知识点</span><span>'+esc(c.topic)+'</span>'+rowContext(c)+savedMark+'</small></button>'
 }
 const x=questions[i-N],hit=questionHits.get(i);
 const context=hit?.field&&hit.field!=='题干'?'<span class="hitfield">'+esc(hit.field)+'</span>':'';
 return '<button class="row exam-row" data-id="'+i+'"><strong>'+mark(x.question.slice(0,174))+'</strong><small>'+tierBadge(x)+'<span>'+esc(typeText(x.type))+'</span>'+context+savedMark+'</small></button>'
}
function rows(){
 $('scope').textContent=q.value.trim()&&scope==='all'?'搜索结果':labels[scope];$('size').textContent=results.length+' 条';
 filterChips();
 const n=results.filter(i=>i<N).length;
 $('size').title=n+' 条知识点，'+(results.length-n)+' 道考题';
 if(q.value.trim()&&scope==='all'&&results.length){
  $('filters').hidden=false;
  $('filters').innerHTML='<button id="coursesOnly">知识点 '+n+'</button><button id="examsOnly">考题 '+(results.length-n)+'</button>';
  bind('coursesOnly',()=>switchTo('knowledge'));bind('examsOnly',()=>switchTo('exam'))
 }
 const first=reply?'<button id="showReply" class="row"><strong>综合结果</strong><small>'+sourceCount(reply.ids)+'</small></button>':'';
 list.innerHTML=first+results.map(rowMarkup).join('');
 if(reply)bind('showReply',showReply);
 if(!results.length&&!reply){
  const noSaved=scope==='fav'&&!saved.size;
  list.innerHTML='<div class="empty">'+(noSaved?'点击知识点或试题右上角的书签即可收藏。':'没有匹配的资料。试试较短的关键词。')+'<button id="reset">'+(scope!=='all'&&q.value?'在全部资料中搜索':'浏览全部资料')+icon('go',14)+'</button></div>';
  bind('reset',()=>switchTo('all',scope==='all'||!q.value))
 }
}
list.addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)select(+b.dataset.id)});
function select(i,scroll=false,fromLink=false){
 if(!fromLink)trail=[];
 if(!results.includes(i)){
  const history=trail;switchTo(i<N?'knowledge':'exam',true);trail=history
 }
 current=i;read();document.body.classList.add('reading');
 if(scroll)list.querySelector('[data-id="'+i+'"]')?.scrollIntoView({block:'nearest'})
}
function jumpTo(i){
 if(i===current)return;
 trail.push({current,scope,filters:{...filters},query:q.value,scroll:detail.scrollTop,pos:list.scrollTop,reply});
 if(trail.length>25)trail.shift();
 select(i,true,true);
 if(!document.getElementById('goBack')){
  const b=document.createElement('button');b.id='goBack';b.className='return';b.innerHTML=icon('left',15)+'返回上一条';
  detail.querySelector('article').prepend(b);b.onclick=goBack
 }
}
function goBack(){
 const before=trail.pop(),history=trail;if(!before)return;
 scope=before.scope;filters=before.filters;q.value=before.query;nav();refresh();trail=history;
 reply=before.reply;if(reply)rows();
 if(before.current===-2&&reply)showReply();else select(before.current,false,true);
 if(trail.length){
  const b=document.createElement('button');b.id='goBack';b.className='return';b.innerHTML=icon('left',15)+'返回上一条';b.onclick=goBack;detail.querySelector('article').prepend(b)
 }
 list.scrollTop=before.pos;detail.scrollTop=before.scroll
}

function toggleSave(){
 const k=allKeys[current];
 if(saved.has(k))saved.delete(k);else saved.add(k);
 try{localStorage.bioStudySaved=JSON.stringify([...saved])}catch{toast('收藏仅在当前页面保留')}
 nav();if(scope==='fav'&&!saved.has(k))return refresh();
 const prev=list.scrollTop;rows();list.scrollTop=prev;highlight();saveIcon();
}
function saveIcon(){const on=savedHas(current);$('save').classList.toggle('on',on);$('save').title=on?'取消收藏':'收藏';$('save').setAttribute('aria-label',$('save').title);$('save').setAttribute('aria-pressed',on)}
const back='<button class="back" id="back">'+icon('left',16)+'返回列表</button>';
function highlight(){
 by('.row',b=>{const on=b.dataset.id===String(current)||(b.id==='showReply'&&current===-2);b.classList.toggle('sel',on);b.setAttribute('aria-current',on?'true':'false')});
}
function read(){
 highlight();detail.scrollTop=0;updateMode();
 if(current>=N)return readExam(questions[current-N]);
 const c=cards[current];
 if(!c){detail.innerHTML='<article><h1>'+(scope==='fav'&&!saved.size?'还没有收藏':'没有匹配结果')+'</h1><p class="terms">试试其他关键词，或调整左侧的筛选条件。</p></article>';return}
 const refs=groupRefs(c);
 detail.innerHTML='<article>'+back+'<div class="meta"><span class="tag">'+dot(c.topic)+esc(c.topic)+'</span><div class="actions"><button class="ico" id="copy" aria-label="复制知识点及出处" title="复制知识点及出处">'+icon('copy',19)+'</button><button class="ico" id="save">'+icon('book',19)+'</button></div></div><h1>'+mark(c.title)+'</h1><div class="terms">'+matchingTerms(c)+'</div><p class="body">'+mark(c.body)+'</p>'+
 (c.example?'<div class="example" id="example"></div>':'')+
 (c.note?'<p class="flag">'+esc(c.note)+' <a target="_blank" rel="noreferrer" href="'+esc(c.url)+'">Illumina 质量分数说明 ↗</a></p>':'')+
 relatedSection(current)+'<h3>课件出处</h3>'+refs.map(({d,range,pages},i)=>'<button class="source" data-src="'+i+'" title="'+esc(docs[d].name)+'"><i class="preview-thumb" aria-hidden="true">'+icon('file',22)+'</i><span>'+esc(docs[d].label)+'<small>'+docs[d].name.split('.').pop().toUpperCase()+'　·　第 '+range+' 页</small></span>'+icon('go',16)+'</button>').join('')+
 '<h3>相关知识点</h3>'+c.related.map(i=>'<button class="jump" data-jump="'+i+'">'+esc(cards[i].title)+icon('go',15)+'</button>').join('')+'</article>';
 by('[data-src]',b=>{
  const ref=refs[+b.dataset.src],thumb=b.querySelector('.preview-thumb');
  b.onclick=()=>viewer(ref);
  const img=new Image();
  img.alt='';
  img.onload=()=>thumb.replaceWith(img);
  img.onerror=()=>b.querySelector('small').append('　·　无缩略图');
  img.src='pages/'+ref.d+'-'+ref.pages[0]+'.jpg'
 });
 bindTerms();jumps();saveIcon();bind('save',toggleSave);
 bind('copy',async()=>toast(await copyText([c.title,c.body,c.example,c.note,c.url,...refs.map(r=>docs[r.d].name+' 第 '+r.range+' 页')].filter(Boolean).join('\n'))?'已复制知识点及出处':'复制未成功，请手动选择文字'));
 if(c.example)chart(5);
}
function jumps(){bind('back',()=>document.body.classList.remove('reading'));by('[data-jump]',b=>b.onclick=()=>jumpTo(+b.dataset.jump))}

__EXAM_VIEW__
__CALCS__
function modal(title,html,cls=''){
 dlg.className=cls;$('dlgtitle').textContent=title;box.innerHTML=html;box.scrollTop=0;if(!dlg.open)dlg.showModal()
}
function viewer(r){
 let j=0;
 active=dir=>{j=Math.max(0,Math.min(r.pages.length-1,j+dir));const p=r.pages[j];
 modal(docs[r.d].name,'<div id="canvas"><img hidden alt="第 '+p+' 页预览" id="slide"></div><div class="between toolbar"><button id="prev" '+(!j?'disabled':'')+'>'+icon('left',15)+'上一页</button><span class="hint">第 '+p+' 页　·　引用页 '+(j+1)+' / '+r.pages.length+'</span><button id="next" '+(j===r.pages.length-1?'disabled':'')+'>下一页'+icon('go',15)+'</button></div>','viewer');
 const img=$('slide'),canvas=$('canvas');
 img.onload=()=>{img.hidden=false};
 img.onerror=()=>{
  canvas.classList.add('missing-preview');
  canvas.textContent='未找到第 '+p+' 页预览。可按课件名和页码查阅原件，或将仓库中的 pages 文件夹放到 index.html 旁，刷新后再试。'
 };
 img.onclick=()=>canvas.classList.toggle('zoom');
 img.src='pages/'+r.d+'-'+p+'.jpg';
 bind('prev',()=>active(-1));bind('next',()=>active(1))};
 active(0)
}
function files(){
 const ids=[1,2,7,8,9,6,3,4,5,10,13,12,16,14,15,11];
 modal('课件来源','<p class="hint">共 '+ids.length+' 份课件。选择一份查看其中的知识点。</p>'+ids.map(i=>'<button class="source" data-file="'+i+'"><span>'+esc(docs[i].name)+'<small>'+docs[i].length+' 页　·　'+cards.filter(c=>c.refs.some(r=>r[0]===i)).length+' 条知识点</small></span>'+icon('go',16)+'</button>').join(''));
 by('[data-file]',b=>b.onclick=()=>{dlg.close();filterBy('doc',+b.dataset.file)})
}
// The list is filtered for browsing. For an explicit integrated answer, retrieve
// both types. Prefer matches within the selected topic, tier or chapter.
function mixedSources(){
 const text=q.value.trim();
 if(!text||lastSearch?.text!==text)return [];
 const preferVisible=ids=>[...ids.filter(inScope),...ids.filter(i=>!inScope(i))];
 const unique=ids=>[...new Set(ids)];
 // Ignore request wording such as “结合真题” when scoring, while preserving
 // the complete original question in the request sent to the desktop app.
 const focus=text.replace(/(?:请|帮我)?(?:结合|根据|参考|依据)(?:一下)?(?:考场资料|考试资料|课程知识点|知识点|课件|老师划重点|往年真题|历年真题|例题|真题|题库)(?:和例题)?/g,' ')
  .replace(/(?:的用途|有哪些用途|有什么用途|有何用途)[？?。]*$/u,'').trim();
 const lookup=focus&&focus!==text&&![...questionHits.values()].some(h=>h.score===100)&&!cards.some(c=>c.title===text);
 const filtered=lookup?rankCards(focus):[];
 const direct=preferVisible(filtered.length?filtered:lastSearch.courses);
 const secondary=lookup?rankExam(focus):[];
 const hits=secondary[0]?.score>=75?new Map(secondary.map(h=>[N+h.i,h])):questionHits;
 const exams=preferVisible([...hits.keys()]);
 const bestExam=exams[0],hit=hits.get(bestExam);
 const relatedToExam=bestExam===undefined?[]:cross[bestExam].slice(0,2);
 const strong=exams.filter(i=>hits.get(i).score>=75);
 // Whole exam questions contain incidental terms. Prefer the linked course
 // definitions, then fill gaps from other text matches.
 let primary=hit?.score===100?unique([...relatedToExam,...direct]):direct.slice();
 if(!primary.length&&hit?.score>=50)primary=relatedToExam;
 const course=primary[0];
 const linked=course===undefined?[]:cross[course];
 const relatedTests=preferVisible(linked);
 const expand=(words,fn)=>{
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  const needle=norm(text);
  const terms=words.filter(w=>norm(w).length>=3&&norm(w).length<=48&&!/^(DNA|RNA|蛋白质|基因组|生物信息学)$/i.test(w));
  terms.sort((a,b)=>Number(needle.includes(norm(b)))-Number(needle.includes(norm(a)))||b.length-a.length);
  for(const term of terms.slice(0,6)){
   const matches=fn(term);
   if(matches.length)return matches.slice(0,2)
  }
  return []
 };
 if(!primary.length&&hit?.score>=75){
  primary=expand(questions[bestExam-N].keywords,term=>rankCards(term).filter(i=>[cards[i].title,...cards[i].aliases].some(v=>v.toLowerCase().includes(term.toLowerCase()))))
 }
 let papers=unique([...strong,...relatedTests,...exams]);
 if(!strong.length&&!relatedTests.length&&course!==undefined){
  const extra=expand(cards[course].aliases,term=>rankExam(term).filter(h=>h.score>=75).map(h=>N+h.i));
  papers=unique([...extra,...papers])
 }
 if(hit?.score===100)papers=[bestExam];
 // Keep a direct match from an answer or a scoring note when that is the
 // only field containing the user's literal phrase.
 else if(hit?.score>=50&&hit.term.toLowerCase()===text.toLowerCase())papers=unique([bestExam,...papers]);
 if(primary.length===0&&papers.length&&hits.get(papers[0])?.score>=50)primary=cross[papers[0]].slice(0,2);
 return [...primary.slice(0,3),...papers.slice(0,2)]
}
function sourceCount(ids){
 const a=ids.filter(i=>i<N).length,b=ids.length-a;
 return [a?a+' 条知识点':'',b?b+' 道考题':''].filter(Boolean).join(' · ')||'未匹配到本地资料'
}
function sourceName(i){
 if(i<N)return groupRefs(cards[i]).map(r=>docs[r.d].name+' 第 '+r.range+' 页').join('、');
 const x=questions[i-N];return x.source_label+'　'+x.source_ref
}
const answerCache=new Map();
function summaryPanel(question,ids,temp){
 current=-2;highlight();detail.scrollTop=0;document.body.classList.add('reading');
 const matches=ids.map((i,n)=>{
  const badge=i<N?'<span class="badge course">知识点</span>':tierBadge(questions[i-N]);
  return '<button data-jump="'+i+'" class="jump study refJump" title="'+esc(sourceName(i))+'"><b>['+(n+1)+']</b>'+badge+'<span>'+esc(titleOf(i))+'</span>'+icon('go',15)+'</button>'
 }).join('');
 const caption=sourceCount(ids)+(temp?'　正在生成回答…':ids.length?'　点击编号查看原文':'');
 const title=question.length>160?'<details class="fullQuery"><summary>'+esc(question.slice(0,120))+'…</summary><p>'+esc(question)+'</p></details>':'<h1>'+esc(question)+'</h1>';
 detail.innerHTML='<article>'+back+'<div class="meta"><span class="tag">综合结果</span>'+(temp?'':'<button class="ico" id="copyreply" title="复制结果及出处" aria-label="复制结果及出处">'+icon('copy')+'</button>')+'</div>'+title+'<div class="terms">'+esc(caption)+'</div><div class="body" id="fulltext" aria-live="polite"></div>'+(ids.length?'<h3>本次参考资料</h3>'+matches:'')+'</article>';
 jumps()
}
function showReply(){
 const {ids,question,answer}=reply;
 summaryPanel(question,ids,false);
 $('fulltext').innerHTML=esc(answer).replace(/[\[【［](\d{1,2}(?:\s*[,，、]\s*\d{1,2})*)[\]】］]/g,(m,group)=>{
  const nums=group.split(/\s*[,，、]\s*/).map(Number);
  if(nums.some(n=>n<1||n>ids.length))return m;
  return nums.map(n=>'<button class="cite" data-jump="'+ids[n-1]+'" title="'+esc(titleOf(ids[n-1]).slice(0,90))+'">['+n+']</button>').join(' ')
 });
 jumps();bind('copyreply',async()=>toast(await copyText([question,answer,...ids.map((i,n)=>'['+(n+1)+'] '+(i<N?'课程知识点':'考场资料')+'　'+titleOf(i)+'　'+sourceName(i))].join('\n'))?'已复制结果及出处':'未能复制'))
}
function localSearch(){
 syncInput();
 if(!q.value.trim()){q.focus();return}
 if(results.length){select(results.includes(current)?current:results[0],true);q.blur()}
 else toast('没有匹配的本地资料')
}
async function ask(explicit=false){
 if(composing)return;syncInput();
 const question=q.value.trim();
 const force=explicit===true&&hasClient&&prefs.mode!=='local';
 if((!usesDesktop()&&!force)||!question)return localSearch();
 const ids=mixedSources(),keys=ids.map(i=>allKeys[i]);
 const state=()=>JSON.stringify([scope,filters,q.value.trim(),prefs.mode]);
 const stamp=state(),key=JSON.stringify([question,keys]);
 const same=()=>stamp===state();
 if(answerCache.has(key)){reply=answerCache.get(key);rows();list.scrollTop=0;showReply();return}
 if(busy){toast('正在处理上一条搜索，请稍候。');return}
 busy=true;q.blur();summaryPanel(question,ids,true);const panel=$('fulltext');$('ask').setAttribute('aria-busy','true');
 try{
  const res=await fetch('ask',{method:'POST',headers:{'Content-Type':'application/json','X-Study':'1'},body:JSON.stringify({q:question,ids,keys})});
  const r=await res.json();if(!res.ok||!r.answer)throw new Error(r.error||'暂未获得结果。请重新启动知识库。');
  const response={question,ids,answer:r.answer};answerCache.set(key,response);
  if(answerCache.size>30)answerCache.delete(answerCache.keys().next().value);
  if(!same())return;
  const keepScroll=list.scrollTop;reply=response;rows();list.scrollTop=panel.isConnected?0:keepScroll;
  if(panel.isConnected)showReply();else{highlight();list.querySelector('.row.sel')?.scrollIntoView({block:'nearest'});toast('综合结果已在列表顶部显示')}
 }catch(e){
  if(!same())return;
  const message=e instanceof TypeError?'本地服务暂时不可用。请重新运行 serve.py，并使用新打开的页面。':e.message;
  if(panel.isConnected){
   detail.querySelector('.terms').textContent='综合检索未完成';
   panel.innerHTML='<p class="hint">'+esc(message)+'</p><button class="btn" id="retry">重试</button>';bind('retry',()=>ask(true));
  }else toast(message)
 }finally{busy=false;$('ask').removeAttribute('aria-busy')}
}
bind('ask',ask);bind('home',()=>switchTo('all',true));bind('clear',()=>{q.value='';refresh();q.focus()});
bind('submit',ask);
bind('menu',()=>menu(!$('left').classList.contains('show')));bind('shade',()=>menu(false));bind('sources',()=>{menu(false);files()});bind('help',help);bind('close',()=>dlg.close());
dlg.onclose=()=>{active=null;box.innerHTML=''};dlg.onclick=e=>{if(e.target===dlg&& (e.clientX<dlg.getBoundingClientRect().left||e.clientX>dlg.getBoundingClientRect().right||e.clientY<dlg.getBoundingClientRect().top||e.clientY>dlg.getBoundingClientRect().bottom))dlg.close()};
// Chromium can commit Chinese text with a final isComposing input and
// no plain input. compositionend is an event, not an oncompositionend IDL property.
q.addEventListener('compositionstart',()=>{composing=true});
q.addEventListener('compositionend',()=>{
 composing=false;syncInput();afterInput()
});
q.addEventListener('input',e=>{
 if(composing||e.isComposing){
  // A candidate can already be on screen before the IME emits compositionend.
  // Ignore the intermediate Latin spelling, but keep committed Han text current.
  if(!q.value||/\p{Script=Han}/u.test(e.data||''))afterInput();
  return
 }
 syncInput()
});
q.addEventListener('blur',()=>{composing=false;syncInput()});
for(const name of ['change','search'])q.addEventListener(name,syncInput);
window.addEventListener('pageshow',syncInput);
document.addEventListener('keydown',e=>{
 if(composing||e.isComposing||e.keyCode===229)return;
 if(dlg.open){if(active&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();active(e.key==='ArrowLeft'?-1:1)}return}
 if(e.key==='/'&&e.target!==q&&!e.ctrlKey&&!e.metaKey){e.preventDefault();q.focus();q.select();return}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();q.select();q.focus();return}
 if(e.key==='Escape'){menu(false);if(isSmall()&&document.body.classList.contains('reading'))document.body.classList.remove('reading');else if(q.value){q.value='';refresh()}return}
 if(e.key==='Enter'&&e.target===q){e.preventDefault();if(e.shiftKey)localSearch();else if(!online&&(e.metaKey||e.ctrlKey))toast('当前仅查本地。请运行 serve.py 启用综合检索，详见使用说明。');else ask(e.metaKey||e.ctrlKey);return}
 if(e.target===q&&results.length){

 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();select(results[Math.max(0,Math.min(results.length-1,results.indexOf(current)+(e.key==='ArrowDown'?1:-1)))],true)}
 }
});
function usesDesktop(){
 if(!hasClient)return false;
 if(prefs.mode==='auto')return scope!=='exam'&&!filters.type&&!filters.tier&&!filters.chapter&&current<N;
 return prefs.mode==='online'
}
function updateMode(){
 const use=usesDesktop();
 $('mode').hidden=!online;
 $('ask').textContent=use||!online?'搜索':'本地搜索';
 $('ask').title=use?'综合检索课程知识点和考题，Shift + 回车仅查本地':hasClient&&prefs.mode==='auto'?'回车仅查本地，'+modKey+' + 回车综合检索知识点和考题':'搜索本机资料';
 $('submit').title=$('ask').title
}
function searchMode(){
 if(online&&!hasClient){
  modal('当前仅查本地','<p>未找到兼容的 Codex 客户端。搜索、阅读和计算工具可以继续使用。</p><p>如需综合检索，请在这台设备上安装并登录兼容的 Codex，然后重启本地服务。也可将 <code>CODEX_BIN</code> 设置为可信可执行文件的绝对路径。</p>');
  return
 }
 const choices=[['auto','自动','查看试题时回车仅查本地，按 '+modKey+' + 回车可同时参考知识点和考题。'],['local','仅本地','只搜索本机资料，断网也能使用。'],['online','综合检索','回车或点击搜索，同时参考课程知识点和考场资料。']];
 modal('搜索模式',choices.map(([id,title,sub])=>'<button class="option" data-mode="'+id+'"><span><strong>'+title+'</strong><small>'+sub+'</small></span>'+(prefs.mode===id?icon('check'): '')+'</button>').join('')+'<p class="hint">输入时仅在本机匹配。Shift + 回车只查本地。综合检索将问题、最多 3 条课程知识点和 2 道考题的文字节选交给本机的 Codex CLI，不发送图片和原文件。</p>');
 by('[data-mode]',b=>b.onclick=()=>{prefs.mode=b.dataset.mode;applyPrefs();dlg.close();q.focus();if(busy&&current===-2)refresh()})
}
function applyPrefs(){
 prefs.size=Math.max(14,Math.min(23,Number(prefs.size)||17));
 document.body.style.setProperty('--read',prefs.size+'px');
 document.body.dataset.theme=prefs.theme;
 document.body.classList.toggle('compact',!!prefs.compact);
 const dark=prefs.theme==='dark';
 for(const [id,name,svg,on] of [['theme',dark?'浅色模式':'深色模式',dark?'sun':'moon',dark],['compact',prefs.compact?'标准列表':'紧凑列表',prefs.compact?'roomy':'list',prefs.compact]]){
  $(id).title=name;$(id).setAttribute('aria-label',name);$(id).innerHTML=icon(svg);$(id).setAttribute('aria-pressed',!!on)
 }
 updateMode();storeSetting('bioStudyView',prefs)
}
function appearance(){
 modal('阅读设置','<div class="pref"><strong>正文字号</strong><div class="step"><button id="smaller" aria-label="减小字号">'+icon('minus',16)+'</button><span id="textSize"></span><button id="bigger" aria-label="增大字号">'+icon('plus',16)+'</button></div></div><div class="sample">N50 和 L50 怎么计算</div>'+
 [['points','优先看采分点','打开试题时先折叠参考答案，点击标题可展开。'],['compact','紧凑列表','每条结果仅显示一行标题。'],['theme','深色模式','切换页面配色。']].map(([key,name,sub])=>'<label class="option"><span><strong>'+name+'</strong><small>'+sub+'</small></span><input type="checkbox" id="set-'+key+'" '+((key==='theme'?prefs.theme==='dark':prefs[key])?'checked':'')+'></label>').join('')+'<button id="defaults" class="btn">恢复默认阅读设置</button>');
 const display=()=>{$('textSize').textContent=prefs.size+' px';$('smaller').disabled=prefs.size<=14;$('bigger').disabled=prefs.size>=23};
 display();
 for(const [id,d] of [['smaller',-1],['bigger',1]])bind(id,()=>{prefs.size+=d;applyPrefs();display()});
 for(const k of ['theme','points','compact'])$('set-'+k).onchange=e=>{
  prefs[k]=k==='theme'?(e.target.checked?'dark':'light'):e.target.checked;
  applyPrefs();if(k==='points'&&$('answerBlock'))$('answerBlock').open=!prefs.points
 };
 bind('defaults',()=>{Object.assign(prefs,{size:17,compact:false,points:false,theme:'light'});applyPrefs();if($('answerBlock'))$('answerBlock').open=true;appearance()})
}
function help(){
 const local='<h3>离线使用</h3><p>双击 <code>index.html</code> 即可搜索、阅读和使用计算工具，不需要安装程序或登录。点击书签收藏资料，点击 Aa 调整阅读方式。收藏和阅读设置保存在当前浏览器中，换设备或打开地址后不会自动同步。</p>';
 const search='<h3>搜索与阅读</h3><p>输入时只在本机检索。可粘贴题干，也可用空格组合关键词。左侧可按来源、题型和章节筛选。按 / 或 '+modKey+' + K 聚焦搜索框，用上下键选择，Esc 清空。</p>';
 const sources='<h3>资料范围</h3><p>'+N+' 条知识点来自 '+Object.keys(docs).length+' 份课件。单文件保留课件名和页码。若要看课件预览，将仓库中的 <code>pages</code> 文件夹放在 <code>index.html</code> 同一目录。点图放大，左右键切换引用页。</p><p>'+questions.length+' 道试题来自《生物信息学考场资料.html》。题目、答案、出处和提示按原文保存，关联条目依据共同术语匹配。左下角可打开原版题库。单文件模式下原版窗口的收藏和阅读设置可能只保留到关闭该窗口。</p><p class="flag">'+esc(meta.exam_notes)+'</p>';
 const launch='<h3>可选的综合检索</h3><p>在完整仓库的根目录中运行 <code>python3 serve.py</code>，Windows 可用 <code>py -3 serve.py</code>。请使用自动打开的页面。每台设备需安装兼容的 Codex CLI 并登录 ChatGPT 账号，综合检索需要联网并消耗该账号的 Codex 用量。未登录时仍可用本地检索。</p>';
 const modes=hasClient?'<p>点击搜索旁的下箭头选择模式。默认自动模式下，查看试题或进入考场题库时回车只查本地，其他时候回车获取综合结果。自动模式下也可按 '+modKey+' + 回车直接综合检索。Shift + 回车始终只查本机。刷新可清除综合结果缓存，回到终端按 Ctrl + C 停止服务。</p>':'<p>当前页面只查本机。运行本地服务并安装兼容的 Codex 后方可使用综合检索。</p>';
 const privacy='<p>综合检索优先考虑当前列表中的匹配项。会向 Codex 提交问题、最多 3 条课程知识点及 2 道考题的相关文字，包括题干、采分点、答案和提示节选。不发送图片、原文件或整库。点击回答中的编号可核对原文。</p>';
 modal('使用说明',local+search+sources+launch+modes+privacy)
}
bind('mode',searchMode);bind('appearance',appearance);
bind('theme',()=>{prefs.theme=prefs.theme==='dark'?'light':'dark';applyPrefs()});
bind('compact',()=>{prefs.compact=!prefs.compact;applyPrefs();list.querySelector('.row.sel')?.scrollIntoView({block:'nearest'})});
bind('calc',()=>openCalculators());
const mobileHelp=document.createElement('button');
mobileHelp.className='mobileHelp';mobileHelp.innerHTML=icon('help',17)+'使用说明';
mobileHelp.onclick=()=>{menu(false);help()};$('left').querySelector('.foot').append(mobileHelp);
// A file: page can open a blob: URL with an opaque origin, where the
// original reader's unguarded localStorage reads would stop it rendering.
// Keep the original payload intact. The file preview alone gets a fallback
// in-memory store when the browser does not allow persistent storage.
function originalView(){
 const [head,tail]=JSON.parse($('original').textContent).map(v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0)));
 let prefix=head;
 if(location.protocol==='file:'){
  const fallback='<script>const localStorage=(()=>{try{return window.localStorage}catch{const cache=new Map();return {getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,String(v))}}})();<\/script>';
  prefix=new TextDecoder().decode(head).replace('</head>',fallback+'</head>')
 }
 const original=new Blob([prefix,$('examBank').textContent,tail],{type:'text/html;charset=utf-8'});
 $('originalLink').href=URL.createObjectURL(original)
}
originalView();
applyPrefs();nav();refresh();
// Only the optional loopback server can advertise a local Codex installation.
if(online)fetch('status',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(s=>{
 if(s?.codexAvailable===false){hasClient=false;updateMode()}
}).catch(()=>{});
