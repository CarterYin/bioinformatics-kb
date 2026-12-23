// Opening the HTML directly never probes for a service. Only the local
// launcher can confirm a ChatGPT login, without sending a model request.
const useStatement='<p><strong>离线检索供考试使用。</strong>仅在考试规则允许查阅电子资料时使用，具体范围以考试要求为准。</p><p><strong>连接桌面端 Codex 仅供复习使用，考试期间请勿使用。</strong>输入文字、按回车和点击「搜索」始终只查本地资料。</p>';
bind('usage',()=>modal('使用声明',useStatement));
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
function showConnection(connected,label){
 if(hasClient!==connected)connectionId++;
 hasClient=connected;
 $('connection').textContent=label;
 $('ask').hidden=!connected;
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
  else if(info.codexConnected===true)showConnection(true,'Codex 已连接');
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
