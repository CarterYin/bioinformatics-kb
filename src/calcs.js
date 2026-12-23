// All calculator state is scoped to the active page. User input goes only to
// textContent or .value, never to HTML or the knowledge base's search box.
const calcDrafts = new Map();
function openCalculators(initial = 'n50'){
  const select = id => document.getElementById(id);
  const normal = s => s.normalize('NFKC').replace(/[−﹣–]/g,'-').trim();
  const value = id => normal(select(id).value);
  const check = (ok, message) => { if (!ok) throw new Error(message) };
  const count = id => {
    const s = value(id);
    check(/^\+?\d+(?:\.0*)?$/.test(s) && +s <= 1e14, '请在每一栏填写 0 到 100 万亿之间的整数。');
    return Number(s);
  };
  const number = (s, label) => {
    check(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) && Number.isFinite(+s) && Math.abs(+s)<=1e14 && (Math.abs(+s)>=1e-12 || !/[^+.\-0]/.test(s)), label);
    return Number(s);
  };
  // Use integer sums in the smallest decimal unit. This preserves the exact
  // half-length cutoff and cancels opposite signed energy increments.
  function decimals(values){
    const decimal = s => {
      const [m,e='0']=s.toLowerCase().replace(/^\+/,'').split('e');
      const [a,b='']=m.split('.');
      return [BigInt(a+b), b.length-Number(e)];
    };
    const dec = values.map(n=>decimal(String(n)));
    const scale = Math.max(0,...dec.map(a=>a[1]));
    const ints = dec.map(([m,d])=>m*10n**BigInt(scale-d));
    const asDec = (n,d=scale) => {
      if(n<0n)return '-'+asDec(-n,d);
      const s=String(n).padStart(d+1,'0');
      return d ? (s.slice(0,-d)+'.'+s.slice(-d)).replace(/0+$/,'').replace(/\.$/,'') : s;
    };
    return {ints,asDec,scale};
  }
  function assembly(){
    const unit = value('n50Unit') || 'kb';
    const genome = value('n50GenomeSize');
    const lengths = value('n50Input').split(/[\s,;、]+/).filter(Boolean);
    const msg = '请使用正数表示每段长度，用逗号、空格、顿号或换行分隔。';
    check(lengths.length, msg);
    const sorted = lengths.map(s=>number(s,msg)).sort((a,b)=>b-a);
    check(sorted[sorted.length-1]>0, msg);
    if(genome){
      const g=number(genome,'基因组大小请填写正数，或留空。');
      check(g>0,'基因组大小请填写正数，或留空。');
      sorted.push(g);
    }
    const {ints,asDec,scale}=decimals(sorted);
    const genomeLen=genome?ints.pop():null;
    const half = x=>asDec(x*5n,scale+1);
    const total = ints.reduce((a,b)=>a+b,0n);
    const cutoff = size => {
      let sum=0n;
      const steps=[];
      for(const n of ints){
        sum+=n;
        steps.push(asDec(sum));
        if(2n*sum>=size)return {length:asDec(n),index:steps.length,steps,sum:asDec(sum)};
      }
    };
    const n=cutoff(total);
    const ng=genomeLen&&cutoff(genomeLen);
    const result=`N50 = ${n.length} ${unit}　L50 = ${n.index}`;
    const ngResult=ng?`NG50 = ${ng.length} ${unit}　LG50 = ${ng.index}`:'累计长度未达到基因组大小的 50%，NG50 和 LG50 无法确定。';
    const terms=ints.map(x=>asDec(x));
    const steps=[
      `Contig 总数 = ${ints.length} 条，拼接总长度 = ${asDec(total)} ${unit}，50% 阈值 = ${half(total)} ${unit}。`,
      `1. 将所有片段按长度从大到小排序，得到 ${terms.join(', ')}（${unit}）。`,
      `2. Total = ${terms.join(' + ')} = ${asDec(total)} ${unit}，总长度的 50% 阈值为 ${asDec(total)} × 50% = ${half(total)} ${unit}。`,
      `3. 从最长片段开始依次累加，得到 ${n.steps.join(' → ')}（${unit}）。`,
      `4. 累加到第 ${n.index} 条片段时，累计长度 ${n.sum} ${unit} 首次 ≥ ${half(total)} ${unit}，因此 N50 = ${n.length} ${unit}，L50 = ${n.index}。`
    ];
    if(genomeLen)steps.push(`5. 按估计基因组大小 ${asDec(genomeLen)} ${unit} 的 50%（${half(genomeLen)} ${unit}）计算，${ngResult}`);
    return [result+(genomeLen?'\n'+ngResult:''),steps];
  }
  function matrix(){
    const [tp,fn,tn,fp]=['cmTP','cmFN','cmTN','cmFP'].map(count);
    const total=tp+fn+tn+fp;
    const pct=(a,b)=>b?(a/b*100).toFixed(2)+'%':'分母为 0';
    const ratio=(a,b)=>b?`${a} / ${b} ≈ ${pct(a,b)}（小数 ${(a/b).toFixed(4)}，保留一位小数为 ${(a/b*100).toFixed(1)}%）`:'分母为 0，无法计算';
    return [`准确率 ${pct(tp+tn,total)}　F1 ${pct(2*tp,2*tp+fp+fn)}`,[
      `TP = ${tp}（真阳性），FN = ${fn}（假阴性），TN = ${tn}（真阴性），FP = ${fp}（假阳性），总样本数 N = ${total}。`,
      `1. 特异性 Specificity = TN / (TN + FP) = ${tn} / (${tn} + ${fp}) = ${ratio(tn,tn+fp)}`,
      `2. 灵敏度 Sensitivity（召回率 Recall）= TP / (TP + FN) = ${tp} / (${tp} + ${fn}) = ${ratio(tp,tp+fn)}`,
      `3. 精确率 Precision = TP / (TP + FP) = ${tp} / (${tp} + ${fp}) = ${ratio(tp,tp+fp)}`,
      `4. 准确率 Accuracy = (TP + TN) / (TP + FN + TN + FP) = (${tp} + ${tn}) / ${total} = ${ratio(tp+tn,total)}`,
      `5. F1 Score = 2 × Precision × Recall / (Precision + Recall) = 2TP / (2TP + FP + FN) = 2×${tp} / (2×${tp} + ${fp} + ${fn}) = ${ratio(2*tp,2*tp+fp+fn)}`
    ]];
  }
  function frequency(){
    const [a,h,b]=['afAA','afAa','afaa'].map(count);
    const n=a+h+b;
    check(n,'总个体数 N 必须大于 0。');
    const p=(2*a+h)/(2*n), q=(2*b+h)/(2*n);
    const ratio=x=>`${x.toFixed(4)}（${(x*100).toFixed(2)}%）`;
    const expected=x=>`${x.toFixed(4)}（期望 ${(x*n).toFixed(2)} 人）`;
    return [`p(A) = ${p.toFixed(4)}　q(a) = ${q.toFixed(4)}`,[
      `1. 群体总个体数 N = ${a} + ${h} + ${b} = ${n}，二倍体总等位基因数 2N = ${2*n}。`,
      `2. 基因型频率 f(AA) = ${a}/${n} = ${ratio(a/n)}，f(Aa) = ${h}/${n} = ${ratio(h/n)}，f(aa) = ${b}/${n} = ${ratio(b/n)}。`,
      `3. 等位基因 A 的频率 p(A) = (2×N_AA + N_Aa) / (2N) = (2×${a} + ${h}) / ${2*n} = ${2*a+h} / ${2*n} = ${ratio(p)}。\n也可由基因型频率计算，p(A) = f(AA) + ½ f(Aa) = ${(a/n).toFixed(4)} + 0.5×${(h/n).toFixed(4)} = ${p.toFixed(4)}。`,
      `4. 等位基因 a 的频率 q(a) = (2×N_aa + N_Aa) / (2N) = (2×${b} + ${h}) / ${2*n} = ${2*b+h} / ${2*n} = ${ratio(q)}，校验 p + q = ${(p+q).toFixed(4)}。`,
      `5. Hardy-Weinberg 平衡期望值参考　p² = ${expected(p*p)}，2pq = ${expected(2*p*q)}，q² = ${expected(q*q)}。`
    ]];
  }
  function energy(){
    const raw = value('rnaInput');
    const msg = '请输入各堆叠碱基对与环的 ΔG 数值，如 -1.10, -2.36, +4.58。';
    const tokens = raw.split(/[\s,;、]+/).filter(Boolean);
    const nums=[];
    for(const t of tokens){
      if(!/[\d.+-]/.test(t))continue;
      const match=t.match(/^(?:[^\d.+-]+[=:])?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:kcal\/mol)?$/i);
      check(match,msg);
      nums.push(number(match[1],msg));
    }
    check(nums.length,msg);
    const {ints,asDec}=decimals(nums);
    const sum=ints.reduce((a,b)=>a+b,0n);
    const show=x=>{
      const [base,frac='']=asDec(x).split('.');
      return base+'.'+frac.padEnd(2,'0');
    };
    const expr = ints.map((n,i)=>i===0?show(n):(n<0?'- ':'+ ')+show(n<0?-n:n)).join(' ');
    const note=sum<0?`形成该二级结构释放能量 ${show(-sum)} kcal/mol。注意区分 ΔG 值和释放的自由能大小。`:sum>0?'ΔG > 0，请核对是否漏输入负号。':'各项自由能增量相互抵消，ΔG = 0。';
    return [`ΔG = ${show(sum)} kcal/mol`,[`共提取 ${nums.length} 项自由能增量。`,`ΔG_total = ${expr} = ${show(sum)} kcal/mol`,note]];
  }
  const reference = `<details class="calc-ref" open><summary>读图数环五大结构速查口诀</summary><ol>
      <li><strong>发夹环 (Hairpin loop)</strong>：1 条双链茎 (stem) 末端直接闭合形成的单链顶环（最基础单元）。</li>
      <li><strong>凸起环 (Bulge loop)</strong>：双链茎内部<strong>仅单侧</strong>有未配对碱基，另一侧正常连续配对。</li>
      <li><strong>内部环 (Internal / Interior loop)</strong>：双链茎内部被未配对碱基打断，<strong>茎的两侧都有</strong>未配对单链碱基。</li>
      <li><strong>多分支环 (Multi-branch loop / Helical junction)</strong>：一个单链环同时连接 <strong>3 条及以上</strong>独立的双链茎。</li>
      <li><strong>假结 (Pseudoknot)</strong>：至少两个茎环穿插嵌套——其中一个茎的一半插在另一个茎的两半之间（跨区域配对）。</li>
    </ol></details>`;
  const tools=[
    ['n50','N50 / L50','n50Output',assembly,[
      ['n50Input','Contig / Scaffold 长度','80, 60, 50, 48, 35, 27, 22, 19, 19, 13, 8, 5','统一单位，用逗号、空格、顿号或换行分隔。'],
      ['n50Unit','长度单位','kb'],
      ['n50GenomeSize','基因组大小（可选）','']
    ]],
    ['confusion_matrix','混淆矩阵','cmOutput',matrix,[
      ['cmTP','TP 真阳性','160',null,'真患者 → 正确判为患病'],
      ['cmFN','FN 假阴性','24',null,'真患者 → 漏判/误判为非患病'],
      ['cmTN','TN 真阴性','490',null,'非患者 → 正确判为非患病'],
      ['cmFP','FP 假阳性','60',null,'非患者 → 误判为患病']
    ]],
    ['allele_freq','等位基因频率','afOutput',frequency,[
      ['afAA','显性纯合子 AA 个体数','49'],['afAa','杂合子 Aa 个体数','42'],['afaa','隐性纯合子 aa 个体数','9']
    ]],
    ['rna_structure','RNA 自由能','rnaOutput',energy,[
      ['rnaInput','碱基堆叠对与末端环的 ΔG 值','AU/UA -1.10, UA/AU -1.33, AU/UA -1.10, CG/GC -2.36, GU/UG -1.25, loop +4.58','每项可带文字备注，如 AU/UA -1.10，也可直接用空格分隔数字。']
    ]]
  ];
  const current = tools.find(t=>t[0]===initial)?.[0] || 'n50';
  function field([id,label,example,hint,description]){
    const mode = id==='n50GenomeSize'?'decimal':id==='n50Unit'?'text':'numeric';
    const placeholder = id==='n50GenomeSize'?'例如 400，同时计算 NG50':'';
    const input = hint?
      `<textarea id="${id}" rows="${id==='rnaInput'?3:2}" maxlength="16000" spellcheck="false"></textarea><small>${hint}</small>`:
      `<input type="text" id="${id}" inputmode="${mode}" maxlength="32" autocomplete="off" placeholder="${placeholder}">`;
    return `<label class="${hint?'calc-wide':''}"><span>${label}</span>${description?'<small>'+description+'</small>':''}${input}</label>`;
  }
  const tabs = tools.map(([key,name])=>`<button type="button" role="tab" aria-controls="calc-${key}" id="calc-tab-${key}" data-calc-tab="${key}" aria-selected="${current===key}" tabindex="${current===key?0:-1}">${name}</button>`).join('');
  const panes = tools.map(([key,name,id,run,fields])=>`
    <div role="tabpanel" data-calc="${key}" id="calc-${key}" aria-labelledby="calc-tab-${key}" ${current===key?'':'hidden'}>
      <div class="calc-fields">${fields.map(field).join('')}</div>
      <div class="calc-actions">
        <button type="button" data-run>立即计算</button>
        <button type="button" data-copy>${key==='rna_structure'?'复制算式':'复制步骤'}</button>
        <button type="button" data-reset>恢复示例</button>
      </div>
      <div class="calc-output" id="${id}"><strong aria-live="polite"></strong><div></div></div>
      ${key==='rna_structure'?reference:''}
    </div>`).join('');
  modal('计算工具',`<div class="calc-tabs" role="tablist" aria-label="选择计算工具">${tabs}</div>${panes}`,'calc-dialog');
  const body = select('inside');
  const tabButtons = [...body.querySelectorAll('[data-calc-tab]')];
  function choose(i){
    tabButtons.forEach((button,j)=>{
      button.setAttribute('aria-selected',String(i===j));
      button.tabIndex=i===j?0:-1;
      select(button.getAttribute('aria-controls')).hidden=i!==j;
    });
    tabButtons[i].focus({preventScroll:true});
    body.scrollTop=0;
  }
  tabButtons.forEach((button,i)=>{
    button.addEventListener('click',()=>choose(i));
    button.addEventListener('keydown',e=>{
      const n=tabButtons.length;
      const next=({ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1})[e.key];
      if(Number.isInteger(next)){e.preventDefault();e.stopPropagation();choose(next)}
    });
  });
  for(const [key,name,id,run,fields] of tools){
    const pane = select('calc-'+key);
    const out = select(id);
    const copy = pane.querySelector('[data-copy]');
    const copyLabel = copy.textContent;
    let plain='',timer;
    function update(){
      copy.textContent=copyLabel;
      const title=out.firstElementChild, detail=out.lastElementChild;
      try{
        const [headline,steps]=run();
        title.textContent=headline;
        detail.textContent=steps.join('\n\n');
        plain=headline+'\n\n'+detail.textContent;
        out.classList.remove('calc-invalid');
      }catch(error){
        title.textContent=error.message;
        detail.textContent='';
        plain='';
        out.classList.add('calc-invalid');
      }
      copy.disabled=!plain;
    }
    function restore(reset){
      for(const [fieldId,,defaultValue] of fields){
        if(reset)calcDrafts.delete(fieldId);
        select(fieldId).value=calcDrafts.get(fieldId)??defaultValue;
      }
      update();
    }
    pane.addEventListener('input',e=>{
      if(!e.target.matches('input,textarea'))return;
      calcDrafts.set(e.target.id,e.target.value);
      if(!e.isComposing)update();
    });
    pane.addEventListener('compositionend',update);
    pane.querySelector('[data-run]').addEventListener('click',()=>{
      update();
      out.scrollIntoView({block:'nearest'});
    });
    pane.querySelector('[data-reset]').addEventListener('click',()=>restore(true));
    copy.addEventListener('click',async()=>{
      if(!plain)return;
      const text=plain;
      let ok=false;
      try{ok=await copyText(text)}catch{}
      if(text!==plain)return;
      if(!ok){
        const range=document.createRange();
        range.selectNodeContents(out);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
      copy.textContent=ok?'已复制':'请手动复制';
      clearTimeout(timer);
      timer=setTimeout(()=>copy.textContent=copyLabel,2200);
    });
    restore(false);
  }
}
