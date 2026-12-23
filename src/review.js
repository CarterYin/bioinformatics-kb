// Opening the HTML directly never probes for a service. Only the local
// launcher can confirm a ChatGPT login, without sending a model request.
const useStatement='<p><strong>离线检索供考试使用。</strong>仅在考试规则允许查阅电子资料时使用，具体范围以考试要求为准。</p><p><strong>连接桌面端 Codex 仅供复习使用，考试期间请勿使用。</strong>输入文字、按回车和点击「搜索」始终只查本地资料。</p>';
bind('usage',()=>modal('使用声明',useStatement));
// The local service supplies the catalog. The browser only offers entries
// in that list and the automatic option, never a free-form model name.
const savedModel=getSetting('bioStudyModel','');
let selectedModel=typeof savedModel==='string'?savedModel:'';
let modelOptions=new Map();
function modelLabel(id){
 return id?(modelOptions.get(id)||'请重新选择'):'自动选择'
}
function updateModelButton(){
 const name=modelLabel(selectedModel);
 $('modelName').textContent=name;
 $('modelButton').title='选择模型，当前为'+name
}
function showModels(){
 if(!hasClient||busy)return;
 modal('选择模型','<div id="modelList"></div><div class="modelFoot"><span id="modelInfo"></span><button id="reloadModels">刷新列表</button></div>','modelDialog');
 bind('reloadModels',async()=>{
  const button=$('reloadModels');button.disabled=true;button.textContent='正在刷新…';
  await checkService(true,true);
  button.disabled=false;button.textContent='刷新列表'
 });
 drawModelList()
}
function drawModelList(){
 const list=$('modelList');
 if(!list)return;
 list.replaceChildren();
 const add=(id,name)=>{
  const button=document.createElement('button');
  button.type='button';button.className='modelChoice';button.dataset.model=id;
  button.setAttribute('aria-pressed',String(selectedModel===id));
  const label=document.createElement('span');
  label.textContent=name;
  if(!id){
   const hint=document.createElement('small');
   hint.textContent='根据问题类型自动匹配';label.append(hint)
  }
  button.append(label);
  if(selectedModel===id)button.insertAdjacentHTML('beforeend',icon('check',18));
  button.onclick=()=>{
   if(!hasClient||busy||(id&&!modelOptions.has(id)))return;
   selectedModel=id;storeSetting('bioStudyModel',id);
   updateModelButton();dlg.close();q.focus()
  };
  list.append(button)
 };
 add('','自动选择');
 for(const [id,name] of modelOptions)add(id,name);
 $('modelInfo').textContent=selectedModel&&!modelOptions.has(selectedModel)?'原模型不在当前列表，请重新选择。':
  modelOptions.size?'选择后再提问，不会自动发送。':'暂无本机模型列表，可以使用自动选择。'
}
function syncModels(models){
 const next=new Map();
 if(Array.isArray(models))for(const row of models){
  if(typeof row?.id==='string'&&row.id)next.set(row.id,typeof row.name==='string'&&row.name?row.name:row.id)
 }
 const changed=next.size!==modelOptions.size||[...next].some(([id,name])=>modelOptions.get(id)!==name);
 modelOptions=next;
 updateModelButton();
 if(changed)drawModelList()
}
bind('modelButton',showModels);
function renderExplain(){
 const tools=detail.querySelector('article .actions');
 const existing=$('explain');
 if(!tools||!hasClient||current<0){existing?.remove();return}
 if(existing)return;
 const b=document.createElement('button');
 b.id='explain';b.textContent='让 Codex 讲解';
 b.title='发送当前条目标题或题干及匹配的文字节选，仅供复习';
 b.onclick=()=>{
  if(!hasClient||current<0)return;
  if(busy){toast('正在处理上一条问题，请稍候。');return}
  const title=titleOf(current);
  if(title.length>4000){toast('题干较长，请选取需要讲解的内容放入搜索框');return}
  q.value=title;refresh();ask()
 };
 tools.prepend(b)
}
let quick=false,stopped=false,heartbeat=0,statusPending=false,connectionId=0;
function showConnection(connected,label,models){
 if(hasClient!==connected)connectionId++;
 hasClient=connected;
 $('connection').textContent=label;
 $('ask').hidden=!connected;
 $('modelButton').hidden=!connected;
 if(connected)syncModels(models);
 else if($('modelList'))dlg.close();
 $('retryConnection').hidden=!online||connected||stopped;
 $('stopService').hidden=!quick||stopped;
 document.body.classList.toggle('connected',connected);
 if(!connected){
  answerCache.clear();
  if(current===-2||reply||trail.some(item=>item.reply))refresh()
 }
 renderExplain()
}
async function checkService(force=false,manual=false){
 if(!online||stopped||statusPending)return;
 statusPending=true;
 const button=$('retryConnection');
 button.disabled=true;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),9000);
 try{
  const res=await fetch(force?'status?refresh=1':'status',{cache:'no-store',signal:controller.signal});
  if(!res.ok)throw Error('unavailable');
  const info=await res.json();
  if(stopped)return;
  if(info.mode!=='desktop')throw Error('unavailable');
  quick=info.quick===true;
  if(navigator.onLine===false)showConnection(false,'离线 · 仅本地');
  else if(info.codexConnected===true)showConnection(true,'Codex 已连接',info.models);
  else showConnection(false,info.codexAvailable?'Codex 未登录':'Codex 未连接');
  if(manual&&!hasClient)toast(navigator.onLine===false?'当前处于离线状态':info.codexAvailable?'请用 ChatGPT 账号登录 Codex 后重新检测':'未找到 Codex，仍可搜索本地资料')
 }catch{
  if(!stopped){
   quick=false;showConnection(false,'仅本地检索');
   if(manual)toast('本机服务未响应，请重新打开知识库。')
  }
 }finally{
  clearTimeout(timeout);statusPending=false;button.disabled=false
 }
}
bind('retryConnection',()=>checkService(true,true));
bind('stopService',async()=>{
 if(!online||stopped||!quick)return;
 if(busy){toast('请等待当前回答完成后再关闭服务');return}
 const b=$('stopService');b.disabled=true;
 try{
  const res=await fetch('stop',{method:'POST',headers:{'Content-Type':'application/json','X-Study':'1'},body:'{}'});
  const info=await res.json();
  if(res.ok&&info.ok){
   stopped=true;clearInterval(heartbeat);showConnection(false,'服务已关闭');
   toast('仍可查阅本页文字。需要重新连接或查看课件图片时，请重新打开知识库。')
  }else toast(info.error||'暂时无法退出，请稍后重试。')
 }catch{toast('无法确认服务状态，请重新打开知识库。');checkService()}
 finally{b.disabled=false}
});
function monitorConnection(){
 if(!online)return;
 $('connection').textContent='正在检测 Codex';
 $('ask').title='仅供复习，'+modKey+' + 回车向 Codex 提问';
 checkService();
 heartbeat=setInterval(()=>{if(!document.hidden)checkService()},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkService(!hasClient)});
 window.addEventListener('focus',()=>{if(!hasClient&&!document.hidden)checkService(true)});
 window.addEventListener('pageshow',e=>{if(e.persisted)checkService(true)});
 window.addEventListener('online',()=>checkService(true));
 window.addEventListener('offline',()=>{if(!stopped)showConnection(false,'离线 · 仅本地')})
}
