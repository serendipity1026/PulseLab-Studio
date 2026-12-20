function designEngine(dab,edge,fha,tank){
const {abs,min,max,sqrt,PI}=Math,seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)),cl=(x,a,b)=>min(b,max(a,x)),rnd=x=>+x.toPrecision(7),unique=a=>[...new Set(a.map(rnd))],lin=(l,h,n)=>unique(seq(n,i=>l+(h-l)*i/(n-1)))
const presets=[
[400,48,2000,30],[24,12,60,12],[24,48,120,18],[24,12,36,12],[48,12,48,12],[48,12,72,12],[400,100,1000,20],[400,100,1000,20]]
function defaults(m){
 let [vin,vo,power,limit]=presets[m]
 return {m,vin,vo,power,limit,range:m>=6?5:10,light:25,tol:5,fmin:m>=6?60:70,fmax:m>=6?160:140,peak:30,priority:0,delta:5,cp:180,cs:650,td:100,phase:75,zvs:0}
}
function check(o){
 if(!Number.isInteger(o.m)||!presets[o.m])throw Error('请选择拓扑。')
 for(let k in defaults(o.m))if(!Number.isFinite(o[k]))throw Error('存在未填写的设计参数。')
 if(o.fmin>o.fmax)throw Error('最低频率应小于或等于最高频率。')
 let low=o.vin*(1-o.range/100),high=o.vin*(1+o.range/100)
 if(o.m===1&&low<=o.vo)throw Error('最低输入电压不高于目标输出，Buck 无法全程降压。可改选升降压结构。')
 if(o.m===2&&high>=o.vo)throw Error('最高输入电压不低于目标输出，Boost 无法全程升压。')
 if(o.m===0&&(low<100||high>800||o.vo<10))throw Error('DAB 仿真台要求输入范围 100～800 V，副边不低于 10 V。')
 if(o.m>=6&&(low<100||high>800||o.vo**2/o.power<(o.lab50 ? 0.5 : 2)||o.vo**2/o.power*100/o.light>80))throw Error('谐振台要求输入 100～800 V，负载超出范围，V50 实验室允许 0.5～80 Ω，原设计面板为 2～80 Ω。请调整功率或最低负载。')
 if(o.m>0&&o.m<6&&(o.vo**2/o.power<.5||o.vo**2/o.power*100/o.light>100))throw Error('工作台负载范围为 0.5～100 Ω，请调整功率、输出或最低负载比例。')
}
function conditions(o){
 let list=[]
 for(let v of unique([o.vin,o.vin*(1-o.range/100),o.vin*(1+o.range/100)]))
 for(let load of unique([100,(100+o.light)/2,o.light]))
 for(let l of unique([1,1-o.tol/100,1+o.tol/100])){
 let target=o.power*load/100
 list.push({v,load,l,target,R:o.vo**2/target})}
 return list
}
function ratio(o){let {vin:v,vo:u,m}=o
 return m===4?cl(v/u*.4/.6,.1,30):m===5?cl(v*.36/u,.1,30):!m||m>=6?cl(v/u,.5,12):1}
function pwm(o,c,x){
 let m=o.m,v=x.v,u=o.vo,k=c.n,down=m===1||m===5,d=down?u*k/v:m===2?1-v/u:u*k/(v+u*k),h=down?1:(1-d)*k,mid=x.target/u/h
 let amp=(down?v/k-u:v)*d*1000/(c.f*c.L*x.l)
 return {d,mid,amp}
}
function initial(o){
 let n=ratio(o),f=cl(100,o.fmin,o.fmax),L
 if(!o.m)L=cl(o.vin*n*o.vo*1000/(2*f*o.power)*5/36,10,150)
 else if(o.m<6){let {amp,mid}=pwm(o,{n,f,L:1},{v:o.vin,l:1,target:o.power});L=cl(amp/(.3*mid),5,500)}
 else L=cl(o.vin**2/o.power*.14*1000/(2*PI*f),10,140)
 return make(o,n,L,f,5)
}
function make(o,n,L,f,k){
 let c={n,L,f}
 if(o.m>=6){
 let C=1e9/(4*PI*PI*f*f*L)
 Object.assign(c,{C,Lm:L*k,L2:L,C2:C,Co:100,r:.15})
 }
 return c
}
function passTank(c){return c.C>=20&&c.C<=400&&c.Lm>=50&&c.Lm<=1200&&c.L>=10&&c.L<=150}
function calc(o,c,x,full=false){
 let {v,load,l,target,R}=x,L=c.L*l,n=c.n,f=c.f,m=o.m
 let pk,rms,P,cmd,vo=o.vo,margin=null,ripple=null,problem=[],rows=null,bal=null
 if(!m){
 let cap=v*n*o.vo*1000/(8*f*L),phi=90*(1-sqrt(max(0,1-target/cap)))
 cmd=min(o.phase,phi)
 let q={vin:v,vout:o.vo,n,L,f,phi:cmd,td:o.td,cp:o.cp,cs:o.cs,zero:.3}
 let a=dab(q,full),e=edge(q);pk=a.pk;rms=a.rms;P=a.p;rows=a.rows
 margin=min(e.mp,e.ms)
 if(P<target*.999999)problem.push('移相功率不足')
 if(margin<0&&o.zvs)problem.push('换流电荷不足')
 }else if(m<6){
 let {d,mid,amp}=pwm(o,c,x),down=m===1||m===5
 cmd=d*100
 if(d<.05-1e-9||d>(m===5?.49:.9)+1e-9)problem.push('占空比越界')
 if(mid-amp/2<0)problem.push('进入断续区')
 pk=mid+amp/2;rms=Math.hypot(mid,amp/sqrt(12));P=target;vo=m===3?-o.vo:o.vo
 ripple=100*amp/mid
 if(load===100&&ripple>o.peak+1e-7)problem.push('满载纹波超限')
 if(full)rows=seq(601,i=>{let y=i/600;return [1000*y/f,y<d?1:0,vo,mid+amp*((y<d?y/d:(1-y)/(1-d))-.5)]})
 }else{
 let q={...c,vin:v,L,R},cllc=m===7
 let best=Infinity
 function probe(freq){
 let y=fha({...q,f:freq},cllc),de=abs(y.vo-o.vo)/o.vo
 let loss=de+1e-6*y.rms
 if(loss<best){best=loss;f=freq;vo=y.vo;rms=y.rms}
 }
 for(let i=0;i<=40;i++)probe(o.fmin+(o.fmax-o.fmin)*i/40)
 let span=(o.fmax-o.fmin)/40
 for(let j=0;j<7;j++){span/=2;let center=f;probe(max(o.fmin,center-span));probe(min(o.fmax,center+span))}
 pk=rms*sqrt(2);P=vo*vo/R;cmd=f
 if(full){
 let bestSim=null
 function sim(freq){
 let z=tank({...q,f:freq},cllc,256)
 if(!Number.isFinite(z.p)||!z.ok||z.bal>.5)return null
 if(!bestSim||abs(z.vo-o.vo)<abs(bestSim.z.vo-o.vo))bestSim={freq,z}
 return z
 }
 let z=sim(f)
 if(z&&abs(z.vo-o.vo)>.003*o.vo){
 let f2=cl(f+(z.vo-o.vo>0?1:-1)*max(1,.035*f),o.fmin,o.fmax)
 if(abs(f2-f)>.01){
 let b=sim(f2)
 if(b&&abs(b.vo-z.vo)>.01)sim(cl(f+(o.vo-z.vo)*(f2-f)/(b.vo-z.vo),o.fmin,o.fmax))
 }}
 if(bestSim){
 let z=bestSim.z;f=cmd=bestSim.freq;vo=z.vo;rms=z.rms;pk=z.pk;P=z.p;bal=z.bal
 rows=z.rows.map(r=>[r[0],r[1],r[6],r[2]])
 }else problem.push('开关解未收敛')
 }
 if(abs(vo-o.vo)>o.vo*o.delta/100)problem.push('输出偏差超限')
 }
 if(pk>o.limit)problem.push('峰值过流')
 return {...x,L,f,cmd,pk,rms,P,vo,margin,ripple,bal,problem,rows}
}
function evalAll(o,c,tests,full=false){
 let rows=tests.map(x=>calc(o,c,x,full))
 let bad=rows.filter(v=>v.problem.length).length,pk=max(...rows.map(z=>z.pk)),avg=rows.reduce((t,z)=>t+z.rms,0)/rows.length
 let zvs=rows.filter(v=>v.margin!=null&&v.margin>=0).length,stress=avg/(o.power/(o.m===0||o.m>=6?o.vin:o.vo))
 let volume=o.m===0?100/c.f:o.m>=6?c.L/50:c.L/100
 let ripple=max(...rows.filter(z=>z.load===100).map(z=>z.ripple||0))
 let de=max(...rows.map(z=>abs(abs(z.vo)-o.vo)/o.vo))
 let score=stress*(o.priority===1?3:1)+pk/o.limit*(o.priority===1?2:.5)+volume*(o.priority===2?1:.13)+c.f/100*(o.priority===3?1:.12)
 score+=o.m===0?(1-zvs/rows.length)*.8:o.m>=6?de*10:ripple/o.peak*.2
 return {c,rows,bad,pk,avg,zvs,ripple,de,score}
}
function compare(a,b){return a.bad-b.bad||a.score-b.score}
function design(o,progress=()=>{},shortlist=null){const variants=[];
 check(o);let tests=conditions(o),init=initial(o),rank=[],count=0
 function trial(c){
 if(o.m>=6&&!passTank(c))return
 let a=evalAll(o,c,tests);count++;if(shortlist)variants.push({c,bad:a.bad,score:a.score})
 rank.push(a);rank.sort(compare);rank.length=min(rank.length,8)
 }
 if(o.m<6||passTank(init))trial(init)
 let ratios=unique((!o.m||o.m>=4?[.85,.92,.96,1,1.04,1.08,1.15]:[1]).map(k=>cl(init.n*k,o.m===0||o.m>=6?.5:.1,o.m===0||o.m>=6?12:30)))
 let fs=lin(o.fmin,o.fmax,o.m>=6?4:11)
 for(let [j,n] of ratios.entries()){
 for(let f of fs){
 if(o.m>=6){
 for(let L of unique([12,20,30,45,70,105,140,init.L]))for(let k of [3,5,8])trial(make(o,n,L,f,k))
 }else{
 let levels=lin(o.m?5:10,o.m?500:150,26)
 if(o.m){
 let req=max(...tests.filter(t=>t.load===100).map(t=>{let a=pwm(o,{n,f,L:1},t);return a.amp/a.mid*100/o.peak}))
 levels.push(cl(req*1.00001,5,500))
 }
 for(let L of levels)trial(make(o,n,L,f,0))
 }}
 progress(5+50*(j+1)/ratios.length)
 }
 if(!rank.length)throw Error('无可建模的谐振参数，请调整频率范围。')
 if(o.m>=6&&!passTank(init))init=rank.at(-1).c
 const base=evalAll(o,init,tests,true);let best=base
 let pool=rank.slice(0,o.m>=6?3:1)
 for(let [j,a] of pool.entries()){
 let b=evalAll(o,a.c,tests,true)
 if(compare(b,best)<0)best=b
 progress(60+38*(j+1)/pool.length)
 }
 if(shortlist){
 const selected=[best.c]
 const distance=(c,a)=>Math.max(...['L','n','f','Lm','C'].map(k=>a[k]?Math.abs(c[k]/a[k]-1):0))
 const sorted=variants.sort(compare)
 for(let gap of [.12,.04,.00001]){
 for(let v of sorted){
 if(selected.length>=3)break
 if(v.bad>sorted[0].bad&&gap>.00001)break
 if(selected.every(c=>distance(c,v.c)>=gap)){
 let z=evalAll(o,v.c,tests,true)
 for(let x of z.rows)delete x.rows
 selected.push(v.c);shortlist.push(z)
 }
 }
 }
}

 const wave=[base,best].map(a=>a.rows.map(x=>x.rows?.map(r=>[r[0],r[3]])||[]))
 for(let a of [base,best])for(let x of a.rows)delete x.rows
 return {o,base,best,count,tests:tests.length,verified:pool.length+1,wave}
}
return {defaults,conditions,calc,design,edge}
}

const designer=(()=>{
const el=s=>document.getElementById('a'+s),D=designEngine(dab,Lab.edge,fha,tank),types=DT.types,num=(x,n=5)=>x==null?'—':typeof x==='number'?Math.abs(x)<1e-10?'0':String(+x.toPrecision(n)):x
let model=0,worker=null,result=null,sel=0,dirty=true,fail=false,pointer=null,plans=[],active=false
const specs={vin:['额定输入',5,800,'V'],vo:['输出幅值',1,800,'V'],power:['额定功率',1,50000,'W'],range:['输入浮动 ±',0,40,'%'],light:['最低负载',5,100,'%'],limit:['峰值电流上限',.1,1000,'A'],tol:['电感偏差 ±',0,25,'%'],fmin:['频率下限',50,200,'kHz'],fmax:['频率上限',50,200,'kHz'],phase:['移相角上限',5,90,'°'],td:['死区时间',1,1000,'ns'],cp:['原边 Coss',1,5000,'pF'],cs:['副边 Coss',1,5000,'pF'],peak:['满载纹波上限',5,80,'%'],delta:['输出偏差上限',.1,20,'%']}
function message(t){el('status').textContent=t}
function steps(n){
 el('steps').innerHTML=['初选参数','建立模型','批量工况','寻优','波形对比','设计建议','孪生校正'].map((s,i)=>'<span class="'+(i<n?'ok':i===n?'wait':'')+'"><i>'+(i<n?'✓':'0'+(i+1))+'</i>'+s+'</span>').join('')
}
function invalidate(){
 if(worker)worker.terminate();worker=null;dirty=true;el('out').hidden=true;el('bar').hidden=true;el('go').textContent='一键设计与验证'
 for(let id of ['report','save','json'])el(id).disabled=true
 steps(0);message('输入要求后点击运行。')
}
function fill(o){
 invalidate();model=o.m;el('mode').value=model;el('priority').selectedIndex=o.priority
 let html=k=>{let [n,l,h,u]=specs[k];return '<label>'+n+'<input type=number min="'+l+'" max="'+h+'" step=any required data-k="'+k+'" value="'+o[k]+'" title="'+l+' ～ '+h+'"><small>'+u+'</small></label>'}
 el('fields').innerHTML=['vin','vo','power','range','light','limit'].map(html).join('')
 el('more').innerHTML=['tol','fmin','fmax',...model===0?['phase','td','cp','cs']:model>=6?['delta']:['peak']].map(html).join('')+(model===0?'<label style="display:flex;gap:10px"><input style="width:auto" id=azvs type=checkbox '+(o.zvs?'checked':'')+'>要求全部工况通过 ZVS 初筛</label>':'')
 el('notes').textContent=!model?'单移相 DAB，正向功率。输入、负载与电感容差组合。峰值限值针对原边电流。':model>=6?'采用正向全桥谐振。扫描谐振网络并逐点调频，峰值限值针对原边电流。':'按连续导通模式设计。'+(model===3?'输出为负，填写电压绝对值。':'')+(model===4?'电流为原边励磁电流。':model===5?'电流为输出电感电流。':'')
}
function read(){
 let o=D.defaults(model);o.priority=+el('priority').selectedIndex
 for(let i of document.querySelectorAll('#designer [data-k]')){
 let k=i.dataset.k
 if(!i.checkValidity()){if(i.closest('details'))i.closest('details').open=true;i.focus();throw Error(specs[k][0]+' 请输入 '+i.min+' ～ '+i.max)}
 o[k]=i.valueAsNumber
 }
 o.zvs=el('zvs')?.checked?1:0;return o
}
function start(){
 if(worker){invalidate();message('已停止。');return}
 let o
 try{o=read()}catch(e){message(e.message);return}
 invalidate();el('bar').hidden=false;el('bar').value=1;el('go').textContent='停止计算';steps(2);message('正在生成候选并遍历工况…')
 let src='const PI=Math.PI,abs=Math.abs;const fha='+fha.toString()+';const D=('+designEngine.toString()+')('+[dab,Lab.edge,fha,tank].map(x=>x.toString()).join(',')+');onmessage=e=>{try{postMessage({data:D.design(e.data,p=>postMessage({p}))})}catch(e){postMessage({err:e.message})}}'
 let url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 try{
 worker=new Worker(url)
 worker.onerror=e=>{invalidate();message('计算失败：'+e.message)}
 worker.onmessage=e=>{
 let a=e.data
 if(a.err){invalidate();message(a.err);return}
 if(a.p){el('bar').value=a.p;steps(a.p<54?2:3);message(a.p<54?'批量计算初选与候选方案…':'复核入围工况…');return}
 worker.terminate();worker=null;result=a.data;dirty=false;fail=false;sel=0
 el('go').textContent='重新设计';el('bar').hidden=true
 for(let id of ['report','save','json'])el(id).disabled=false
 steps(6);render()
 }
 worker.postMessage(o)
 }catch(e){invalidate();message(e.message)}finally{URL.revokeObjectURL(url)}
}
function compare(){
 let {o,base,best}=result,m=o.m
 let pairs=[['匝比 Np/Ns',a=>a.c.n],['电感 μH',a=>a.c.L],[m>=6?'原边谐振 kHz':'开关频率 kHz',a=>a.c.f],...m>=6?[['励磁电感 μH',a=>a.c.Lm],['原边电容 nF',a=>a.c.C],...(m===7?[['折算 L₂ μH',a=>a.c.L2],['折算 C₂ nF',a=>a.c.C2]]:[])]:[],['最坏峰值 A',a=>a.pk],['工况平均 RMS A',a=>a.avg],['峰值余量 A',a=>o.limit-a.pk],['未通过工况',a=>a.bad],...m===0?[['ZVS 候选数',a=>a.zvs],['最小电荷裕量 nC',a=>Math.min(...a.rows.map(x=>x.margin))]]:m>=6?[['最大输出偏差 %',a=>100*a.de]]:[['满载最坏纹波 %',a=>a.ripple]],['综合评分 ↓',a=>a.score]]
 return [['指标','初选','搜索结果'],...pairs.map(([s,f])=>[s,f(base),f(best)])]
}
function advice(){
 let {o,base,best:b,tests}=result,r=b.rows,peak=r.reduce((u,v)=>u.pk>=v.pk?u:v),m=o.m
 let a=['最坏电流出现在 '+num(peak.v)+' V、'+num(peak.load)+'% 负载、L = '+num(peak.L)+' μH。峰值 '+num(peak.pk)+' A，'+(peak.pk>o.limit?'超过限值 '+num(peak.pk-o.limit)+' A。':'距限值 '+num(o.limit-peak.pk)+' A。')]
 let failed=[...new Set(r.flatMap(v=>v.problem))]
 if(failed.length)a.push('未满足：'+failed.join('、')+'。'+(failed.includes('峰值过流')?'先检查功率与电流限值是否相容。':'')+(failed.includes('移相功率不足')?'降低频率或漏感后重算。':'')+(failed.includes('输出偏差超限')?'检查匝比与可调频率范围。':'')+(failed.includes('进入断续区')?'需要更大的电感或独立 DCM 模型。':''))
 if(!m){
 let weak=r.filter(z=>z.margin<0)
 a.push(weak.length?'有 '+weak.length+' 个工况换流电荷不足，优先复核 '+num(weak[0].v)+' V、'+num(weak[0].load)+'% 负载。可勾选全工况 ZVS 再筛选。':'全部工况通过换流电荷初筛，仍需非线性电容与死区波形验证。')
 a.push('额定点采用 '+num(r[0].cmd)+'° 移相。匝比为连续设计值，确定整数绕组后应重新核算。')
 }else if(m>=6)a.push('各工况调频覆盖 '+num(Math.min(...r.map(x=>x.f)))+' 至 '+num(Math.max(...r.map(x=>x.f)))+' kHz。最坏输出偏差 '+num(b.de*100)+'%，建议到专用仿真台减半步长复核。')
 else{
 let c=Math.max(...r.map(x=>{let d=x.cmd/100,io=x.target/o.vo;return (m===1||m===5?x.ripple*.01*io/8:io*d)*1000/x.f/(.01*o.vo)}))
 a.push('以 1% 输出纹波为例，理想储能电容初估下限约 '+num(c)+' μF。未计 ESR、负载瞬变和偏压降容。')
 }
 if(b.pk>base.pk*1.001)a.push('峰值电流比初选高 '+num((b.pk/base.pk-1)*100,4)+'%，请核对电流裕量，或选择优先降低电流后重算。');let diff=(1-b.avg/base.avg)*100
 a.push('相比初选，平均 RMS '+(Math.abs(diff)<.005?'基本不变':(diff>0?'降低 ':'增加 ')+num(Math.abs(diff),4)+'%')+'。未通过工况从 '+base.bad+' 个变为 '+b.bad+' 个。')
 return a
}
function method(){
 let {o}=result
 return (!o.m?'DAB 按额定 30° 反推初始漏感，全范围搜索匝比、频率和漏感。每个点独立反求移相并积分分段电流，电荷初筛按 I·td − 2 Coss·V。':o.m>=6?'以额定电压比和归一化特征阻抗 0.14 初选。基波近似逐点扫频，入围参数以 256 步每周期开关模型复核并局部修正频率。Co = 100 μF，原边电阻 0.15 Ω。未收敛时指标为基波预估，不作为通过依据。':'以额定 30% 电流纹波初选，理想 CCM 伏秒平衡与三角波积分，各工况独立调整占空比。超出连续导通或占空比边界时，数值仅用于诊断。')+' 优先减少未通过的工况数，再按归一化平均电流、峰值占比、磁件指标、频率和拓扑特有约束加权排序。磁件指标取 DAB 的相对伏秒积或其他拓扑的相对电感，不能直接换算体积。仅比较有限搜索集合，无全局最优保证。'
}
function table(a){
 return '<table><thead><tr>'+a[0].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+a.slice(1).map(r=>'<tr>'+r.map(t=>'<td>'+num(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function render(){
 let {o,best:b,count,tests}=result,ok=!b.bad
 el('out').hidden=false
 message(count.toLocaleString()+' 组初筛 × '+tests+' 个工况。'+(o.m>=6?'含初选复核 '+result.verified+' 组。':'')+' 第 7 步需连接遥测。')
 el('verdict').textContent=ok?'搜索结果通过 '+tests+' 个必选工况检查':'无全通过方案 · '+b.bad+' 个工况超限'
 el('verdict').style.color=ok?'#60e7c5':'#ffb379'
 el('info').textContent=types[o.m]+'　'+num(o.vin)+' V → '+(o.m===3?'−':'')+num(o.vo)+' V　/　'+num(o.power)+' W　·　'+(ok?'点击任意工况查看波形。':'仅显示违约较少的候选，请调整约束后重算。')
 if(!o.m)el('info').textContent+='　ZVS 初筛 '+b.zvs+'/'+tests+(o.zvs?'（必选）':'（参考）')
 el('kpis').innerHTML=[['额定电感',b.c.L,'μH'],[o.m>=6?'额定点频率':'开关频率',b.rows[0].f,'kHz'],[!o.m?'额定移相':o.m>=6?'额定输出':'额定占空比',o.m>=6?b.rows[0].vo:b.rows[0].cmd,!o.m?'°':o.m>=6?'V':'%'],['最坏峰值',b.pk,'A']].map(([n,x,u])=>'<div class=ap><small>'+n+'</small><strong>'+num(x)+' <span>'+u+'</span></strong></div>').join('')
 el('matrix').innerHTML=table(compare());el('advice').innerHTML=advice().map(s=>'<p>'+s+'</p>').join('')
 el('method').textContent=method()
 el('case').replaceChildren(...b.rows.map((z,i)=>new Option((i===0?'额定 · ':'')+num(z.v)+' V / '+num(z.load)+'% 负载 / L '+num(z.l*100)+'%',i)))
 el('edit').disabled=false;el('edit').textContent=b.bad?'编辑未达标方案':'在画布中编辑';el('bench').hidden=o.m>0&&o.m<6
 el('wtitle').textContent=o.m===4?'励磁电流 · A':o.m===5?'输出电感电流 · A':o.m===0||o.m>=6?'原边电流 · A':'电感电流 · A'
 select(0)
}
function select(i){
 sel=i;pointer=null;el('case').value=i
 let {o,best,base}=result,z=best.rows[i]
 el('bench').disabled=best.bad>0||z.L<10||z.L>150
 el('twin').disabled=best.bad>0||z.L<5||z.L>500
 el('condition').textContent='目标 '+num(z.target)+' W　·　模型 '+num(z.P)+' W　·　'+(o.m===0?'移相 '+num(z.cmd)+'°':o.m>=6?'频率 '+num(z.f)+' kHz':'占空比 '+num(z.cmd)+'%')+'　·　'+(z.problem.join('、')||'通过')
 el('condition').className=z.problem.length?'gold':'mint'
 el('fail').textContent=fail?'显示全部':'仅看未通过'
 let html=best.rows.map((r,j)=>{
 if(fail&&!r.problem.length&&!base.rows[j].problem.length)return ''
 return '<tr data-row="'+j+'" class="'+(i===j?'sel':'')+'">'+[r.v,r.load,r.L,r.f,r.target,r.P,r.rms,r.pk,base.rows[j].problem.join('、')||'通过',r.problem.join('、')||'通过'].map((a,k)=>'<td class="'+(k>=8&&a!=='通过'?'gold':'')+'">'+num(a)+'</td>').join('')+'</tr>'
 }).join('')
 el('table').innerHTML=html?'<table><thead><tr>'+['输入 V','负载 %','L μH','f kHz','目标 W','模型 W','RMS A','峰值 A','初选','搜索结果'].map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+html+'</tbody></table>':'<p>两套方案都没有未通过的工况。</p>'
 draw()
}
function cycle(id){
 let a=result.wave[id][sel]
 if(result.o.m<6)return a
 return a.slice(0,a.length/2+1)
}
function draw(){
 let c=el('wave'),w=c.clientWidth,h=c.clientHeight
 if(!active||!w||dirty)return
 c.width=w*2;c.height=h*2;let g=c.getContext('2d');g.scale(2,2)
 let waves=[cycle(0),cycle(1)],all=waves.flat()
 el('wcsv').disabled=!all.length
 if(!all.length){el('read').textContent='开关模型未收敛，无法提供波形。';return}
 let vals=all.map(a=>a[1]),hi=Math.max(...vals),lo=Math.min(...vals),pad=(hi-lo)*.12||.01
 hi+=pad;lo-=pad
 let T=Math.max(...all.map(a=>a[0])),X=t=>63+t/T*(w-89),Y=v=>13+(hi-v)/(hi-lo)*(h-48)
 function line(x,y,u,v,color){g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 g.font='12px Consolas';g.fillStyle='#95b2c8'
 for(let i=0;i<=4;i++){
 let x=X(T*i/4),v=lo+(hi-lo)*i/4;line(x,13,x,h-35,'#253647');line(63,Y(v),w-26,Y(v),'#253647')
 g.textAlign='right';g.fillText(num(v,4),55,Y(v)+4,50);g.textAlign='center';g.fillText(num(i*T/4,4),x,h-13,44)}
 g.fillText('μs',27,h-13)
 let t=pointer??T/3
 line(X(t),13,X(t),h-35,'#aebecc88')
 let read=[num(t)+' μs']
 waves.forEach((a,j)=>{
 g.strokeStyle=j?'#58e7c8':'#ffc27c';g.lineWidth=j?2:1.5;g.setLineDash(j?[]:[6,4]);g.beginPath();for(let [x,y] of a)g.lineTo(X(x),Y(y));g.stroke()
 let k=a.findIndex(y=>y[0]>=t),v='—'
 if(k>=0){let [x,y]=a[k],[x0,y0]=a[k-1]||a[k];v=num(x===x0?y:y0+(y-y0)*(t-x0)/(x-x0))+' A'}
 read.push((j?'搜索结果 ':'初选 ')+v)})
 el('read').textContent=read.join('　');c.toTime=x=>Math.max(0,Math.min(1,(x-63)/(w-89)))*T
}




function spec(){
 let {o,best}=result,c=best.c,x=best.rows[sel],m=o.m
 let p={...DT.profile(m),name:types[m]+' · 设计 '+num(o.power)+' W',vin:x.v,vo:o.vo,n:c.n,L:x.L,f:x.f,cmd:x.cmd,amps:o.limit}
 if(m)p.R=x.R
 if(m>=6){p.C=c.C;p.Lm=c.Lm;if(m===7){p.L2=c.L2;p.C2=c.C2}}
 return p
}
function toTwin(){
 let p=spec()
 try{
 if(result.best.bad)throw Error('当前方案有未通过的工况。')
 station.verifyDesign(p)
 if(station.run?.rows.length&&!confirm('将以选中工况开始新的孪生实验，替换工作台当前显示的记录。已保存的快照和原有设备档案会保留。继续吗？'))return
 choose(4);station.applyDesign(p,result.o);window.scrollTo(0,0)
 }catch(e){message(e.message)}
}
function toBench(){
 let p=spec(),m=p.m===0?0:p.m-5
 let q=m===0?{vin:p.vin,vout:p.vo,n:p.n,f:p.f,L:p.L,phi:p.cmd}:{vin:p.vin,n:p.n,L:p.L,C:p.C,Lm:p.Lm,R:p.R,Co:100,r:p.r/1000,f:p.f,...m===2?{L2:p.L2,C2:p.C2}:{}}
 for(let k in q)if(q[k]<fields[k][3]||q[k]>fields[k][4]){message('当前工况的 '+k+' 超出专用仿真台范围。');return}
 saved[m]=q;choose(m);window.scrollTo(0,0)
}
function file(end,s){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download=types[model]+'_'+result.o.power+'W_'+end;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function csv(wave){
 let a=[wave?['方案','时间_us','电流_A']:['方案','输入_V','负载_%','L_uH','频率_kHz','目标_W','模型_W','输出_V','控制量_角度或占空比百分数或kHz','RMS_A','峰值_A','电荷裕量_nC','纹波_%','功率残差_%','检查']]
 for(let j of [0,1]){
 let name=j?'搜索结果':'初选'
 if(wave){for(let row of cycle(j))a.push([name,...row])}
 else for(let z of (j?result.best:result.base).rows)a.push([name,z.v,z.load,z.L,z.f,z.target,z.P,z.vo,z.cmd,z.rms,z.pk,z.margin,z.ripple,z.bal,z.problem.join('、')||'通过'])
 }
 file(wave?'wave.csv':'cases.csv','\uFEFF'+a.map(r=>r.join(',')).join('\r\n'))
}
function report(){
 let {o,base,best,count,tests}=result
 file('design.txt',['PulseLab Studio 44.0 · 自动设计报告',el('info').textContent,el('verdict').textContent,'初筛参数组合 '+count+' 组，每组 '+tests+' 个工况。',...compare().map(r=>r.map(x=>num(x)).join('\t')),'','设计条件',JSON.stringify(o,null,2),'','建议',...advice(),'','模型',method(),'','搜索结果各工况',el('table').querySelector('thead')?.innerText||'输入、负载、L、频率、目标、功率、RMS、峰值、初选、搜索结果',...best.rows.map((r,i)=>[r.v,r.load,r.L,r.f,r.target,r.P,r.rms,r.pk,base.rows[i].problem.join('、')||'通过',r.problem.join('、')||'通过'].map(x=>num(x)).join('\t')),'','本报告仅含模型计算，不代表实测或硬件安全认证。'].join('\r\n'))
}
function shelf(){
 el('old').replaceChildren(...(plans.length?plans.map(v=>new Option(v.name)):[new Option('暂无已存设计')]))
 el('open').disabled=!plans.length
}
try{plans=JSON.parse(localStorage.getItem('auto7')||'[]')}catch{}
el('save').onclick=()=>{
 let o=result.o,a={name:types[o.m]+' '+o.power+' W · '+new Date().toLocaleString(),o}
 try{localStorage.setItem('auto7',JSON.stringify([a,...plans]));plans.unshift(a);shelf();message('已保存输入条件，可从列表重新计算。')}catch{message('保存失败，请导出完整 JSON。')}
}
el('open').onclick=()=>{fill(plans[el('old').selectedIndex].o);start()}
el('mode').replaceChildren(...types.map((v,i)=>new Option(v,i)))
el('mode').onchange=()=>{fill(D.defaults(+el('mode').value));start()}
el('default').onclick=()=>{fill(D.defaults(model));start()}
for(let k of ['fields','more','priority'])el(k).oninput=invalidate
el('edit').onclick=()=>{try{board.fromDesign(spec(),result.best.rows[sel],result.o)}catch(e){message(e.message)}};el('go').onclick=start;el('report').onclick=report;el('bench').onclick=toBench;el('twin').onclick=toTwin
el('case').onchange=()=>select(+el('case').value)
el('table').onclick=e=>{let row=e.target.closest('tr[data-row]');if(row)select(+row.dataset.row)}
el('fail').onclick=()=>{fail=!fail;select(sel)}
el('wave').onpointermove=e=>{pointer=el('wave').toTime?.(e.offsetX);draw()}
el('wave').onpointerleave=()=>{pointer=null;draw()}
el('csv').onclick=()=>csv(false);el('wcsv').onclick=()=>csv(true)
el('json').onclick=()=>file('design.json',JSON.stringify({version:7,topology:types[model],...result,selection:sel,profile:result.best.bad?null:spec(),advice:advice(),method:method()}))
window.addEventListener('resize',draw)
shelf();fill(D.defaults(0))
return {read,accept(r,t){fill(r.o);result=r;dirty=fail=false;sel=0;pointer=null;el('tech').value=t;el('go').textContent='重新设计';for(let k of ['report','save','json'])el(k).disabled=false;steps(6);render()},show(){active=true;window.scrollTo(0,0);if(!result&&!worker)start();else draw()},hide(){active=false},get result(){return result}}
})()

;
