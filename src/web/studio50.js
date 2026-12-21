// V50 experiment coordinator. The solver and the editable canvas share the same device model.
function specification50({o,errors,requested,bi,peak,device},range){
 if(!o||errors.length)throw Error(errors.join(' ')||'请给出输入、输出电压及功率。')
 if(requested!=null&&![0,6,7].includes(requested))throw Error('一键实验室支持 DAB、LLC 和 CLLC，其他拓扑请转到自动设计。')
 if(bi&&requested!=null&&requested!==0)throw Error('一键实验室只对 DAB 做反向复算。请改用双向 DAB，或去掉双向要求后只检查正向。')
 const lo=range?+range[1]:+(o.vin*(1-o.range/100)).toPrecision(12)
 const hi=range?+range[2]:+(o.vin*(1+o.range/100)).toPrecision(12)
 if(lo>hi)throw Error('最低输入超过最高输入。')
 if(!(lo>=100&&hi<=800&&o.vo>=10&&o.vo<=500&&o.power>=1&&o.power<=50000&&o.light>=1&&o.light<=99))throw Error('一键实验室支持输入 100～800 V、输出 10～500 V、功率 1～50000 W、轻载 1～99%。请核对规格。')
 if(peak!=null&&!(peak>=1&&peak<=500))throw Error('原边峰值需在 1～500 A 之间。')
 return {lo50:lo,hi50:hi,vo50:o.vo,pow50:o.power,load50:o.light,mode50:bi?1:requested==null?0:({0:2,6:3,7:4})[requested],...(peak==null?{}:{limit50:peak}),...(device?{tech50:'UBQN'.indexOf(device)}:{})}
}
function parallel50(cfg,n,sink){
 const c=structuredClone(cfg),p=c.part
 c.sink=sink;c.contact/=n;p.rjc/=n;p.ron/=n;p.ciss*=n;p.coss*=n
 return c
}
function assess50(z){
 const faults=new Map()
 function count(s){faults.set(s,(faults.get(s)||0)+1)}
 for(const row of z.rows){
  for(const s of [...row.issues,...(row.heat?.issues||[])])count(s)
  if(row.error)count(row.error)
 }
 for(const test of z.dynamic.runs)for(const s of test.issues)count(s)
 const missing=z.rows.filter(r=>!r.input||!r.heat||![r.dev,r.drift,r.peak].every(Number.isFinite)).length
 const failed=z.bad+z.thermal.bad+z.dynamic.bad
 const ok=z.rows.length>0&&!faults.size&&!missing&&!failed&&z.dynamic.total>0&&z.dynamic.runs.length===z.dynamic.total&&Number.isFinite(z.risk)&&z.risk<=1
 return {ok,missing,failed,faults:[...faults].sort((a,b)=>b[1]-a[1])}
}
function order50(a,b){
 return Number(b.ok)-Number(a.ok)||a.missing-b.missing||a.failed-b.failed||(a.z.risk??Infinity)-(b.z.risk??Infinity)||a.cost-b.cost
}
function initLab50(){
 const host=el('page27')
 const area=(k)=>'<div id="x_'+k+'" hidden></div>'
 const lab=['一键设计','交叉验证','孪生回放','实验档案','器件精度','稳定性证明']
 host.innerHTML='<div class="l50"><div class="nav50">'+lab.map((n,i)=>button('nav50'+i,n)).join('')+'</div>'+lab.map((_,i)=>area('zone50'+i)).join('')+'</div>'
 const home=el('zone500')
 home.innerHTML='<section class="banner50"><div><small>01　/　隔离电源实验</small><h2>从规格到可编辑电路</h2><p>先筛选参数，再逐点调整驱动，复核扫压、负载突变与器件温升。</p></div><div>'+button('demo50','3 kW 示例')+button('small50','快速体验')+'</div></section>'+
 panel('设计目标','<div class="text50"><input id=x_brief50 aria-label="需求" value="输入 350～450 V，输出 48 V，3 kW，轻载 25%">'+button('parse50','提取参数')+'</div>'+
 fields35(['lo50','最低输入 V',350,100,800],['hi50','最高输入 V',450,100,800],['vo50','目标输出 V',48,10,500],['pow50','满载 W',3000,1,50000],['load50','轻载 %',25,1,99],['limit50','原边峰值 A',45,1,500],
 pick('mode50','比较范围',['DAB · LLC · CLLC','双向需求 · DAB','DAB','LLC','CLLC']),pick('tech50','功率器件',['SiC · C3M0065090D','GaN · GS66508T','IGBT · IKW40N120H3','MOS · IRF540N']),
 pick('iter50','自动改进',['只运行基准','失败后复算一次']),['goal50','静态偏差 %',5,.1,30],['price50','单管估价 ¥',30,0,100000],['cool50','可选热阻 K/W',.3,.01,50])+
 note('DAB 检查传输功率，LLC / CLLC 使用二极管整流并检查电压。双向模式追加反向移相复算。器件参数为估计，可在设计助手调整热参数。')+
 line(button('go50','开始实验',true),button('resume50','接着运行'),button('stop50','暂停计算'),button('heat50','动态与热参数'))+
 '<progress id=x_prog50 value=0 max=1></progress><p role=status id=x_state50>每个拓扑检查三档输入、三档负载、三档电感及动态变化。完成一轮后自动保存。</p>')+
 div('result50')
 el('iter50').value='1'
 const storeKey='PulseLab.50'
 let run=null,running=false,choice=0,dirtyText=false
 const state=s=>el('state50').textContent=s
 const ids='lo50 hi50 vo50 pow50 load50 limit50 mode50 tech50 iter50 goal50 price50 cool50 brief50'.split(' ')
 function view(i){
  if(!task)notice('')
  lab.forEach((_,k)=>{el('zone50'+k).hidden=i!==k;el('nav50'+k).classList.toggle('main',k===i)})
  if(i===3)archive().catch(e=>notice('档案读取失败 · '+e.message,true))
 }
 lab.forEach((_,i)=>btn('nav50'+i,()=>view(i)));view(0)
 const twin=mountTwin50(el('zone502'))
 mountValidation50(el('zone501'))
 vendor51(el('zone504'));proof51(el('zone505'))
 const shortcut=document.createElement('button')
 shortcut.textContent='一键实验室';shortcut.id='start50'
 shortcut.onclick=()=>{open(27);view(0)}
 document.getElementById('qbar').prepend(shortcut)
 btn('heat50',()=>{
  const options=document.getElementById('dynOptions')
  options.hidden=false;options.open=true
  document.getElementById('settings14').showModal()
 })
 const changed=()=>{if(!running){run=null;el('result50').replaceChildren();state('规格已更改，等待重新计算。');el('prog50').value=0}}
 document.getElementById('dynOptions').addEventListener('input',()=>{
  if(run&&!running){changed();state('动态与热参数已修改，请重新计算。')}
 })
 for(let k of ids)el(k).oninput=()=>{changed();dirtyText=k==='brief50';if(dirtyText)state('请先点提取参数，核对数值与拓扑。')}
 function fill(a){dirtyText=false;for(let [k,v] of Object.entries(a))if(ids.includes(k))el(k).value=v}
 btn('demo50',()=>{changed();fill({lo50:350,hi50:450,vo50:48,pow50:3000,load50:25,limit50:45,iter50:1,tech50:0,mode50:0,brief50:'输入 350～450 V，输出 48 V，3 kW，轻载 25%'})})
 btn('small50',()=>{changed();fill({lo50:380,hi50:420,vo50:96,pow50:1000,load50:25,limit50:25,iter50:0,tech50:0,mode50:2,brief50:'380～420 V 转 96 V，1000 W'})})
 btn('parse50',()=>{
  notice('');dirtyText=true;changed()
  const s=val('brief50').normalize('NFKC'),v=s.match(/([\d.]+)\s*[V伏]?\s*[-~至到–]\s*([\d.]+)\s*[V伏]/i)
  const range=v&&/转|输出|→|另接/.test(s.slice(v.index+v[0].length))?v:null
  const spec=range?s.replace(range[0],(+range[1]+ +range[2])/2+' V'):s
  const parsed=proTools.parseBrief(spec,proTools.eng.defaults)
  if(/非隔离|不隔离/.test(s))throw Error('一键实验室暂不支持非隔离拓扑。')
  fill(specification50(parsed,range))
  state('已提取，请核对拓扑、器件与峰值。未指定的器件和峰值沿用表单设置。')
 })
 function plan(){
  if(dirtyText)throw Error('需求文字已编辑，请先提取参数，或改动数值栏确认使用表单。')
  const [lo,hi,vo,power,light,limit,goal,price,cool]=nums35('lo50 hi50 vo50 pow50 load50 limit50 goal50 price50 cool50')
  if(lo>hi)throw Error('最低输入超过最高输入。')
  const t='UBQN'[+val('tech50')],cfg=proTools.dynamicOptions(t),mode=+val('mode50')
  if(hi>=cfg.part.volts||vo>=cfg.part.volts)throw Error('目标电压达到器件耐压，请核对型号。')
  return {id:Date.now(),version:document.title,values:Object.fromEntries(ids.map(k=>[k,val(k)])),o:{vin:(lo+hi)/2,vo,power,range:100*(hi-lo)/(lo+hi),light,limit,lab50:true},goal,price,cool,t,cfg,mode,jobs:[[0,6,7],[0],[0],[6],[7]][mode].map(m=>({m,n:1,why:'基准'})),done:[],errors:[],cursor:0}
 }
 function disk(action){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open(storeKey,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('runs',{keyPath:'id'})
   r.onerror=()=>reject(r.error)
   r.onsuccess=()=>{const db=r.result,tx=db.transaction('runs','readwrite'),st=tx.objectStore('runs'),req=action(st)
    tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onabort=()=>{db.close();reject(tx.error)}}
  })
 }
 async function archive(){
  const rows=(await disk(st=>st.getAll())).reverse()
  el('zone503').innerHTML=panel('本机实验记录',note('每次完成一个拓扑的求解后存盘。中断时会从未完成的拓扑开始重算。')+rows.map((r,i)=>line(button('hist50'+i,'打开记录'),esc(new Date(r.id).toLocaleString()+' · '+r.o.vin+' → '+r.o.vo+' V · '+r.o.power+' W · '+r.cursor+'/'+r.jobs.length+' 轮 · '+r.version))).join(''))
  rows.forEach((r,i)=>btn('hist50'+i,()=>{if(running)throw Error('请先暂停');if(r.version!==document.title&&r.cursor<r.jobs.length)throw Error('旧版本记录请使用原版本续算。');run=r;fill(r.values);choice=0;view(0);renderRun();el('prog50').value=r.cursor/r.jobs.length;state('已恢复存档，续算沿用原热参数。')}))
 }
 function busy(b){running=b;for(let k of [...ids,'demo50','small50','parse50','go50','resume50','heat50'])el(k).disabled=b;el('stop50').disabled=!b}
 busy(false)
 async function solve(resume){
  ensure()
  if(!resume){run=plan();choice=0;el('result50').replaceChildren()}
  if(!run||run.cursor===run.jobs.length)throw Error('没有待续算的实验，请在实验档案打开未完成记录。')
  const a=run,tag=revision
  busy(true)
  try{
   if(!resume)try{await disk(st=>st.put(a))}catch{a.unsaved=true}
   for(;a.cursor<a.jobs.length&&revision===tag;){
    const job=a.jobs[a.cursor],{m,n,why}=job,t=a.t,cfg=parallel50(a.cfg,n,job.sink??a.cfg.sink)
    const o={...proTools.eng.defaults(m),...a.o,...job.override,m}
    const title=topNames[m]+' · '+why
    state(title+' · 参数筛选中')
    try{
     const out=await work(proTools.source(),{o,t,cfg,accuracy:a.goal,auto:true,p:{...DT.profile(m),co50:job.co50??100}},x=>{
      state(title+' · '+(x.stage||'筛选与复算 '+fmt(x.progress??x.n)+'%'))
      el('prog50').value=(a.cursor+Math.min(.9,(x.progress??x.n??90)/110))/a.jobs.length
     },1200000)
     const best=out.res[0],check=assess50(best)
     if(!check.ok&&why==='基准'&&+a.values.iter50){
      const hot=best.thermal.bad>0
      a.jobs.push({m,n:hot&&t!=='Q'&&o.power/o.vo>30?4:1,sink:hot?Math.min(a.cool,cfg.sink):cfg.sink,co50:m&&best.dynamic.bad?330:100,why:hot?'散热复算':'调整频段复算',override:hot?{}:{fmin:Math.max(20,Math.round(best.c.f*.82)),fmax:Math.round(best.c.f*1.25)}})
     }
     const batch=[]
     for(const z of out.res){
      const ref=z.rows.find(x=>x.input&&!x.error&&x.l===1&&x.load===100&&x.v===o.vin)
      if(!ref)continue
      const doc=physical(circuitTemplate(m,ref.input,t,m?60:o.td),cfg,t)
      doc.origin={model:m,power:o.power,load:100,parallel:n,part:cfg.part.name}
      const qty=doc.parts.filter(x=>x.t===t).length*n
      z.rows.forEach(x=>{if(x.heat)delete x.heat.trace})
      let reverse=[];if(a.mode===1){const data=await work([boardCore,circuitTemplate,physical].map(f=>f.toString()).join("\n")+";const DT={types:['DAB']};onmessage="+reverse50.toString(),{rows:z.rows,cfg,t,o,goal:a.goal});reverse=data.output}
      batch.push({reverse,title:title+' '+z.label,m,t,n,cfg,o,z,qty,ref,doc,calls:out.calls,cost:qty*a.price,...assess50(z)})
     }
     if(!batch.length)throw Error(best.rows[0]?.error||'额定点无有效解')
     for(const b of batch){const issues=b.reverse.filter(x=>!x.ok).length;if(issues){b.ok=false;b.failed+=issues;b.faults.push(["反向工况失败",issues])}}
     a.done.push(...batch)
    }catch(e){if(revision!==tag)break;a.errors.push(title+' · '+e.message)}
    a.cursor++;a.done.sort(order50);choice=0
    try{await disk(st=>st.put(a))}catch(e){a.unsaved=true}
    renderRun()
    if(revision!==tag)break
   }
   state((a.cursor===a.jobs.length?'计算结束':'已暂停，可继续')+' · '+a.cursor+'/'+a.jobs.length+' 轮 · '+(a.unsaved?'本地写入失败，请导出记录':'已完成轮次已保存'))
  }finally{busy(false);renderRun()}
 }
 btn('go50',()=>solve(false));btn('resume50',()=>solve(true));btn('stop50',stop)


 function renderRun(){
  if(!run)return
  const a=run,r=a.done[choice],root=el('result50')
  el('prog50').value=a.cursor/a.jobs.length
  root.innerHTML=note(esc(a.errors.join(' · ')))
  if(!r)return
  const {z,doc,ref,n,t,cfg}=r
  const conclusion=a.cursor<a.jobs.length?'结果尚不完整':a.done[0].ok?(a.errors.length?'部分求解失败，其他候选通过':'当前筛选通过')+' · '+a.done[0].title:'没有方案全部达标'
  const compare=table(['候选','静态失败','热失败','动态失败','反向失败','最差偏差 %','结温 °C','管价 ¥'],a.done.map(v=>[v.title,v.z.bad+'/'+v.z.rows.length,v.z.thermal.bad,v.z.dynamic.bad+'/'+v.z.dynamic.total,v.reverse?.length?v.reverse.filter(q=>!q.ok).length:'—',fmt(v.z.dev),fmt(v.z.thermal.tj),fmt(v.cost)]))
  const explain='按是否通过、缺解数、失败项数、最大约束利用率和开关估价排序。没有计入磁件体积、驱动和完整损耗。'+(a.mode===1?'反向只校核额定电感下的功率、电流与周期漂移，不含热与负载阶跃。':'')
  const bom=doc.parts.filter(x=>!['J','G','V','W'].includes(x.t)).map(x=>[x.id,x.t===t?cfg.part.name:boardCore().types[x.t][0],x.t===t?n:1,x.t===t?'单支路等效':x.v[0]+' '+(boardCore().types[x.t][2]?.[1]??'')])
  const status=r.faults.map(([s,k])=>s+' × '+k).join('，')||(r.ok?'已检查的静态、热和动态约束均通过。':'仍有未验证的工况或超限风险。')
  const planText=['核对模型参数、驱动死区和器件耐压，当前等效开关不含完整封装寄生。','复算最低、标称及最高输入各档负载，优先检查 '+status,'对比加减载与往返扫压，延长时窗检查漂移。','将选中电路载入画布，复核换流波形并进行双步长检查。','在孪生页回放独立记录，保留后 30% 检查预测误差。']
  const rows=z.rows.map(x=>[fmt(x.v),x.load,x.l,fmt(x.u),fmt(x.actual),fmt(x.dev),fmt(x.drift),fmt(x.heat?.tj),[...x.issues,...(x.heat?.issues||[])].join(' / ')||'通过'])
  const heads=['输入 V','负载 %','L 倍率','驱动 ° 或 kHz',r.m?'输出 V':'功率 W','偏差 %','漂移 %','结温 °C','诊断']
  const summary=metrics([['额定点 f',fmt(ref.f)+' kHz'],['原边 L',fmt(ref.input.L)+' μH'],['原副匝比',fmt(ref.input.n)],['开关数量',r.qty+' 只'],['初始偏差',fmt(z.initial)+'%'],['调整后',fmt(z.dev)+'%']])
  const conditions='输入 '+a.values.lo50+'～'+a.values.hi50+' V · '+r.o.vo+' V / '+r.o.power+' W · '+cfg.part.name+' · 每位 '+n+' 管 · 热阻 '+fmt(cfg.sink)+' K/W · 输出电容 '+(r.m?(ref.input.co50||100):cfg.cap)+' μF · 环境 '+cfg.ambient+' °C · 峰值限值 '+r.o.limit+' A · 静态偏差限值 '+a.goal+'% · 动态限值 '+cfg.band+'% · 结温限值 '+Math.min(cfg.limit,cfg.part.tj)+' °C。'+(n>1?'并联假设理想均流，电阻与单管热阻按数量折算，电容相加，需检查驱动能力。':'')
  const details=table(heads,rows)+(r.reverse?.length?note('反向功率复算')+table(['输入 V','负载 %','移相 °','目标 W','实际 W','峰值 A','漂移 %','判断'],r.reverse.map(x=>[x.v,x.load,fmt(x.cmd),x.target,fmt(x.W),fmt(x.peak),fmt(x.drift),x.ok?'通过':x.error||'未达标'])):''),bill=table(['位号','器件','数量','数值'],bom)
  root.innerHTML+=panel(conclusion,note(explain)+compare)+panel('查看方案',line('<select id=x_choice50>'+a.done.map((v,i)=>'<option value="'+i+'">'+esc(v.title)+'</option>').join('')+'</select>',button('board50','送到画布',true),button('toTwin50','孪生回放'),button('review50','本机 Qwen 解读'))+note(esc(conditions))+summary+note(esc(status))+div('advice50')+
  '<details><summary>每档工况与失败原因</summary>'+details+'</details><details><summary>初步 BOM 与实验计划</summary>'+bill+planText.map(x=>note(esc(x))).join('')+'</details>'+
  line(button('report50','保存实验报告'),button('bom50','BOM CSV'),button('data50','工况 CSV'),button('project50','画布工程'),button('record50','完整记录')))+
  panel('动态响应',line('<select id=x_test50>'+z.dynamic.runs.map((v,i)=>'<option value="'+i+'">'+esc(v.name)+'</option>').join('')+'</select>')+div('dyn50'))
  el('choice50').value=choice;el('choice50').onchange=()=>{choice=+val('choice50');renderRun()}
  function plot(){
   const test=z.dynamic.runs[+val('test50')]
   el('dyn50').innerHTML=note(esc(test?.error||test?.issues.join(' / ')||'周期均值 · 输出电压 V'))
   if(test?.timeline){el('dyn50').insertAdjacentHTML('beforeend','<div id=x_trace50></div>');draw('trace50',[{name:test.name,points:test.timeline.map(x=>[x.time,x.mean])}],'μs / V')}
  }
  el('test50').onchange=plot;plot()
  btn('review50',()=>consult23('根据仿真结果解释所选方案，不推断未测效率。'+conditions+status+el('result50').innerText.slice(0,1100),'advice50'))
  btn('board50',()=>board.loadTrial(structuredClone(doc),t,r.m?60:r.o.td))
  btn('toTwin50',()=>{view(2);twin.setPlan({...ref.input,amps:r.o.limit,ambient:cfg.ambient})})
  btn('record50',()=>save('PulseLab-run.json',a))
  btn('project50',()=>save('PulseLab-board.json',doc))
  btn('data50',()=>csv('Conditions',heads,rows))
  btn('bom50',()=>csv('BOM',['位号','器件','数量','数值'],bom))
  btn('report50',()=>save('PulseLab-report.html','<!doctype html><meta charset=utf-8><style>body{font:16px/1.7 system-ui;max-width:1100px;margin:auto;color:#16354a}table{width:100%;border-collapse:collapse}th,td{padding:6px;border-bottom:1px solid #ccc}b{margin-left:1em}svg{width:90%;background:#142134}svg text{fill:#eee}</style><h1>'+esc(a.version)+'</h1><p>'+new Date(a.id).toLocaleString()+'</p><h2>'+esc(conclusion)+'</h2>'+compare+note(explain)+'<h2>'+esc(r.title)+'</h2>'+note(esc(conditions))+summary+note(esc(status))+note(esc(a.errors.join('，')))+details+'<h2>动态响应</h2>'+table(['工况','过冲 %','下冲 %','判定'],z.dynamic.runs.map(x=>[x.name,fmt(x.over),fmt(x.under),x.issues.join(' / ')||'通过']))+esc(el('test50').selectedOptions[0]?.textContent||'')+el('dyn50').innerHTML+'<h2>初步 BOM</h2>'+bill+'<h2>实验计划</h2>'+planText.map(x=>note(esc(x))).join(''),'text/html'))
 }
}


function mountTwin50(host){
 let p=DT.profile(0),rows=[],timer,index,e
 host.innerHTML=panel('回放与漂移检测',line(pick('tpl50','模型',['DAB','LLC','CLLC']),button('fake50','生成虚拟实验',true),dataFile('source50','.csv'),button('import50','读入 CSV'))+note('虚拟实验共 300 点。第 60 点注入电感漂移，第 150 点增加损耗。前 70% 在线辨识，最后 30% 冻结参数检验预测。')+
 note('CSV 需要按下列顺序填写。时间严格递增，温度可空。附加列 model 标识拓扑，learn 为 0 的帧冻结辨识。实时只读串口与 WebSocket 入口在左侧数字孪生。')+note(DT.fields.join(', '))+div('origin50')+line(button('play50','播放'),button('pause50','暂停'),button('end50','算到末尾'),button('reset50','回到起点'),button('export50','导出数据'))+div('scores50')+'<div id=x_stream50></div>'+div('flags50'))
 function reset(){clearInterval(timer);index=0;e=DT.engine(p);el('stream50').replaceChildren();el('scores50').textContent='等待回放';el('flags50').replaceChildren()}
 function setPlan(v){p=structuredClone(v);el('tpl50').value=[0,6,7].indexOf(p.m);rows=[];reset();el('origin50').textContent=DT.types[p.m]+' · '+p.vin+' V · '+fmt(p.L)+' μH · '+fmt(p.f)+' kHz'}
 el('tpl50').onchange=()=>setPlan(DT.profile([0,6,7][+val('tpl50')]))
 setPlan(p)
 btn('fake50',()=>{setPlan(p);const sim=DT.simulator(p);rows=Array.from({length:300},(_,i)=>({raw:sim(i,p.cmd,i>=60,i>=150,i===130),learn:true}));el('origin50').textContent+=' · 虚拟数据 300 点';advance(300)})
 btn('import50',async()=>{
  const selected=p,raw=await fileText('source50')
  if(p!==selected)throw Error('模型已切换，请重新导入。')
  const data=DT.parseCSV(raw,p,10,true)
  setPlan(p);rows=data;el('origin50').textContent+=' · 导入 '+rows.length+' 点'
 })
 function advance(n){
  const split=Math.floor(.7*rows.length)
  while(n-->0&&index<rows.length){e.ingest(rows[index].raw,index<split&&rows[index].learn);index++}
  if(index===rows.length)clearInterval(timer)
  if(!index)return
  const history=e.rows,last=history.at(-1),valid=index>split,s=e.stats(valid?index-split:index)
  el('scores50').innerHTML=metrics([['进度',index+'/'+rows.length],[valid?'留出 RMSE':'在线 RMSE',fmt(s.online)+' W'],['固定模型 RMSE',fmt(s.fixed)+' W'],[p.m?'功率系数':'L μH',fmt(last.estimate)],['拒绝更新',s.skipped],['数据缺口',s.gapCount]])
  el('flags50').innerHTML=note('青色为观测，橙色为预测。')+table(['秒','告警与恢复'],e.events.slice(-10).map(x=>[fmt(x.t),x.msg]))
  draw('stream50',['out','pred'].map(k=>({name:k==='out'?'观测':'预测',points:history.map(x=>[x.t,x[k]])})),'s / W')
 }
 btn('play50',()=>{if(!rows.length)throw Error('先生成或导入数据');if(index===rows.length)reset();clearInterval(timer);timer=setInterval(()=>{try{advance(Math.ceil(rows.length/200))}catch(e){clearInterval(timer);notice(e.message,true)}},60)})
 btn('pause50',()=>clearInterval(timer));btn('reset50',reset);btn('end50',()=>advance(rows.length));btn('export50',()=>{if(!rows.length)throw Error('请先生成或导入数据。');save('Twin.csv',DT.fields.join(',')+',model,learn\n'+rows.map(r=>[...r.raw,p.m,+r.learn].join(',')).join('\n'),'text/csv')})
 return {setPlan}
}
function mountValidation50(host){
 const lt=JSON.parse(__REFERENCE50__)
 const circ=__DECK50__
 host.innerHTML=panel('标准电路 · LTspice 与 ngspice',note('5 V 阶跃，1 kΩ 和 1 μF 串联。LTspice 24.0.12 参考值来自本机保存的 518 点轨迹。在线重算两档最大步长，与解析解逐点比较。')+line(button('rc50','运行标准测试',true),button('ref50','导出网表'),button('log50','保存结果'))+div('tab50')+'<div id=x_vrc50></div>')+
 panel('选中电路 · 步长与开通检查',note('读取当前画布，保持时窗不变，加倍积分步数。列出末段第一探头均值、开通前残压及电流。采样结果只用于筛查软开关。')+line(button('check50','复核当前画布'),button('jump50','打开画布'))+div('audit50'))
 let record
 btn('ref50',()=>save('RC.cir',circ));btn('log50',()=>{if(record)save('RC.json',record)})
 btn('rc50',async()=>{
  ensure();record=null;el('tab50').textContent='运行中…'
  try{
   const sets=[lt]
   for(let dt of [10,5]){
    const d=(await singleNg(circ.replace('0 10u uic','0 '+dt+'u uic'))).data
    const t=d[0].values,y=d.find(x=>x.name.toLowerCase()==='v(out)').values
    sets.push(Array.from(t,(x,i)=>[x,y[i]]))
   }
   const summary=sets.map((a,i)=>{
    if(Math.abs(a.at(-1)[0]-.005)>1e-9||a.some(r=>!r.every(Number.isFinite)))throw Error('时窗不完整或数据异常')
    const err=Math.max(...a.map(([t,v])=>Math.abs(v-5*(1-Math.exp(-1000*t)))))
    return [['LTspice 存档','ngspice 10 μs','ngspice 5 μs'][i],a.length,fmt(err*1000),err<.001?'通过':'复查步长']
   })
   record={summary,sets,circ};el('tab50').innerHTML=table(['来源','点数','最大绝对误差 mV','限值 1 mV'],summary)
   draw('vrc50',sets.map((a,i)=>({name:summary[i][0],points:a.map(([x,y])=>[x*1000,y])})),'ms / V')
  }catch(e){el('tab50').textContent='验证未完成 · '+e.message}
 })
 btn('jump50',()=>choose(8))
 btn('check50',async()=>{
  ensure();const d=structuredClone(board.doc)
  if(!d.probes.length||d.steps>15000)throw Error('请放置探头，并缩减至 15000 步以内')
  el('audit50').textContent='正在复核…'
  try{
   const out=await work(boardCore.toString()+';onmessage='+steps50.toString(),d)
   el('audit50').innerHTML=table(['积分步数','末窗均值','相邻窗漂移','开通样本','最大 |V|','最大 |A|'],out.data.map(row=>row.map(x=>Number.isFinite(x)?fmt(x,6):x)))+note('末段均值差 '+fmt(out.diff)+'。'+(out.diff>.01*Math.max(1e-6,Math.abs(out.data[1][1]))?'差异超过 1%，请细化步长。':'两档均值接近，仍需检查漂移和峰值。'))
  }catch(e){el('audit50').textContent='检查拓扑、浮空节点和积分步数 · '+e.message}
 })
}
function steps50(e){
 try{
 const d=e.data,B=boardCore()
 const data=[d.steps,d.steps*2].map(steps=>{
  const r=B.solve({...d,steps}),a=r.rows,drive=d.parts.find(x=>x.t==='W')
  const span=drive?Math.min(d.duration/2,1000/drive.v[2]):d.duration/10
  function mean(end){let t=end-span,sum=0;for(const x of a){if(x[0]<=t)continue;const b=Math.min(x[0],end);sum+=(b-t)*x[1];t=b;if(t>=end)break}return sum/span}
  const m=mean(d.duration),diff=Math.abs(m-mean(d.duration-span))
  if(!Number.isFinite(diff))throw Error('波形含无效数据')
  const events=r.switches23.filter(x=>x.t>d.duration*.5)
  return [steps,m,diff,events.length,...['v','i'].map(v=>events.length?Math.max(...events.map(x=>Math.abs(x[v]))):'—')]
 })
 postMessage({data,diff:Math.abs(data[0][1]-data[1][1])})
 }catch(e){postMessage({err:e.message})}
}


function reverse50(e){
 try{
  const {rows,cfg,t,o}=e.data,B=boardCore(),output=[]
  for(const row of rows.filter(x=>x.l===1)){
   if(!row.input){output.push({v:row.v,load:row.load,error:'正向未求解'});continue}
   const target=-o.power*row.load/100
   function sample(angle){
    const input={...row.input,cmd:-angle},doc=physical(circuitTemplate(0,input,t,o.td),cfg,t)
    doc.duration*=2;doc.steps*=2
    const sim=B.solve(doc),T=1000/input.f
    function average(end){
     let sum=0,cursor=end-T
     for(const s of sim.rows){
      if(s[0]<=cursor)continue
      sum+=(Math.min(end,s[0])-cursor)*s[5]*o.vo
      cursor=s[0];if(cursor>=end)break
     }
     return sum/T
    }
    const W=average(doc.duration),drift=Math.abs((W-average(doc.duration-T))/target)*100
    const peak=Math.max(...sim.rows.map(x=>Math.abs(x[3])))
    const dev=100*Math.abs(W/target-1)
    if(![W,drift,peak,dev].every(Number.isFinite))throw Error('反向求解无效')
    return {v:row.v,load:row.load,target,W,drift,peak,dev,cmd:-angle,ok:dev<=e.data.goal&&peak<=o.limit&&drift<=.5}
   }
   try{
    let best=sample(row.u)
    if(!best.ok){
     let l=0,h=o.phase
     for(let j=0;j<7;j++){
      const q=sample((l+h)/2)
      if(q.W<target)h=-q.cmd;else l=-q.cmd
      if((q.ok&&!best.ok)||q.ok===best.ok&&q.dev<best.dev)best=q
     }
    }
    output.push(best)
   }catch(err){output.push({v:row.v,load:row.load,error:err.message})}
  }
  postMessage({output})
 }catch(err){postMessage({err:err.message})}
}
