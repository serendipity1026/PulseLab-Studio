;(function(){
const q=k=>document.getElementById('q'+k),feed=q('feed'),entry=q('text'),bridge=window.chrome?.webview
const aiIssue=window.studioAiIssue||(!bridge?'请从桌面端使用本地 AI':'')
let pending,worker,busy=false,seq=0,memory=[],brief='',facts='',serial=0
function rangeSolve(e){
 const {o,t,p,accuracy,cfg}=e.data,m=o.m,B=boardCore()
 const abs=Math.abs,max=Math.max,min=Math.min
 try{
 function devices(stress,f,cfg){
 const d=cfg.part
 return Object.entries(stress).map(([id,z])=>{
 const current=Math.sqrt(z.ch2/Math.max(1e-10,z.timeOn)),v=z.block
 let sw=d.energy?d.energy*(v/d.vref)*(current/d.iref)*f/1000:.5*v*current*d.ns*f/1e6+.5*d.coss*v*v*f/1e9
 return {id,v,current,cond:z.heat/Math.max(z.period,1e-12),sw,peak:z.chpeak}
 })
}
function thermal(parts,cfg){
 const {part:d,sink,ambient,contact}=cfg,limit=Math.min(d.tj,cfg.limit)
 let R=contact+d.rjc,base=parts.map(x=>x.cond+x.sw),k=parts.map(x=>x.cond*d.alpha+x.sw*d.beta)
 let gains=k.map(x=>R*x),loop=gains.some(v=>v>=1)?Infinity:sink*k.reduce((s,x,i)=>s+x/(1-gains[i]),0)
 let vpk=Math.max(...parts.map(x=>x.v)),issues=[]
 if(vpk>d.volts)issues.push('阻断电压超额')
 if(!(loop<1))return {parts,loop:Number.isFinite(loop)?loop:null,issues:[...issues,'热反馈无稳定解'],vpk,limit,stable:false}
 let load=base.reduce((s,x,i)=>s+(x+k[i]*(ambient-25))/(1-gains[i]),0)/(1-loop)
 let ts=ambient+sink*load
 let chips=parts.map((x,i)=>{
 let watts=(base[i]+k[i]*(ts-25))/(1-gains[i]),tj=ts+R*watts
 return {...x,tj,watts,localGain:gains[i]}
 })
 let worst=chips.reduce((a,b)=>a.tj>=b.tj?a:b)
 if(!Number.isFinite(worst.tj)||worst.tj>=limit)issues.push('结温超限')
 let trace=[],rise=0,local=chips.map(()=>0)
 for(let i=0;i<=150;i++){
 let time=i*cfg.tau/20
 trace.push([time,ambient+rise,ambient+rise+Math.max(...local)])
 let powers=base.map((v,j)=>Math.max(0,v+k[j]*(ambient+rise+local[j]-25)))
 rise+=(sink*powers.reduce((s,x)=>s+x,0)-rise)*(1-Math.exp(-.05))
 local=local.map((v,j)=>v+(R*powers[j]-v)*(1-Math.exp(-cfg.tau/20/cfg.jt)))
 }
 return {parts:chips,ts,loop,issues,vpk,limit,stable:true,tj:worst.tj,id:worst.id,load,trace}
}
function dynamicTest(z,cfg,tech,o){
 const m=o.m,d=cfg.part,unit=1000,nom=z.rows.filter(x=>x.l===1),hot=z.rows.reduce((a,b)=>(a.heat?.tj??-1e6)>(b.heat?.tj??-1e6)?a:b)
 const temp=Object.fromEntries((hot.heat?.parts||[]).map(x=>[x.id,Math.min(x.tj??cfg.ambient,d.tj)]))
 let volts=[...new Set(nom.map(x=>x.v))].sort((a,b)=>a-b),loads=[...new Set(nom.map(x=>x.load))].sort((a,b)=>a-b)
 let low=volts[0],high=volts.at(-1),light=loads[0],target=m===3?-o.vo:o.vo
 const cases=[]
 if(volts.length>1)for(let load of new Set([light,100]))cases.push({name:'往返扫压 · '+load+'%',load})
 if(loads.length>1)for(let v of volts)cases.push({name:'加减载 · '+v+' V',v})
 function run(test,gain){
 let sweep=test.load!=null,M=sweep?cfg.cycles:cfg.hold,warm=m>=6?48:30,length=warm+2*M+(sweep?15:0)
 let load0=sweep?test.load:light,v0=sweep?low:test.v
 let grid=nom.filter(x=>x.load===load0).sort((a,b)=>a.v-b.v)
 let ref=grid.find(x=>x.v===v0),full=nom.find(x=>x.v===test.v&&x.load===100)
 let doc=physical(circuitTemplate(m,ref.input,tech,m?60:o.td),cfg,tech,temp)
 if(!m){
 let out=doc.parts.find(a=>a.id==='V2')
 out.t='C';out.id='C1';out.v=[cfg.cap,o.vo]
 for(let wire of doc.wires)for(let k of ['a','b'])wire[k]=wire[k].replace('V2.','C1.')
 doc.parts.push({id:'R1',t:'R',r:90,v:[o.vo**2/o.power],x:out.x+140,y:out.y})
 for(let i=0;i<2;i++)doc.wires.push({a:'C1.'+i,b:'R1.'+i,path:[]})
 doc.probes=[{mode:'V',at:'C1.0',ref:'C1.1'},{mode:'I',at:'L1'}]
 }
 const src=doc.parts.find(a=>a.id==='V1'),res=doc.parts.find(a=>a.id==='R1'),gates=doc.parts.filter(a=>a.t==='W')
 let carry={},timeline=[],time=0,peak=0,vpk=0,over=0,under=0,avgDev=0,err=0,integ=0,iMean=null,lastError=0,thermalPeak=-Infinity
 let local={},sinkRise=0,cycles=0
 const clamp=(x,a,b)=>max(a,min(x,b))
 const setV=j=>low+(high-low)*clamp(1-abs(j/M-1),0,1)
 const interpolate=v=>{
 let i=grid.findIndex(x=>x.v>=v)
 if(i<1)return i<0?grid.at(-1).u:grid[0].u
 let a=grid[i-1],b=grid[i]
 return a.u+(v-a.v)*(b.u-a.u)/(b.v-a.v)
 }
 for(let j=-warm;j<length-warm;j++){
 let v=sweep?setV(j):test.v,vEnd=sweep?setV(j+1):test.v
 let load=!sweep&&j>=0&&j<M?100:load0
 let past=j-cfg.delay,feed=sweep?interpolate(setV(past)):past>=0&&past<M?full.u:ref.u
 integ=clamp(integ+gain*.045*err,-.12,.12)

 let commandLoad=sweep?load0:past>=0&&past<M?100:light
 let amps=o.power/o.vo,refI=amps*commandLoad/100,feedback=gain*.9*err+integ
 if(m===1||m===5)feedback=gain*(2*err+.53*(refI-(iMean??refI))/amps)+integ
 else if(m>1&&m<5)feedback=gain*(err+6*(err-lastError))+integ
 let control=feed*(1+(m>=6?-1:1)*clamp(feedback,-.36,.36))
 let u=clamp(control,m>=6?o.fmin:m?5:0,m>=6?o.fmax:m===5?49:m?90:o.phase),f=m>=6?u:ref.f
 for(let [i,a] of gates.entries()){
 a.v[2]=f
 if(!m&&i>=4)a.v[4]=u+([5,6].includes(i)?180:0)
 if(m>0&&m<6)a.v[3]=u
 }
 src.v[0]=v;res.v[0]=o.vo*o.vo*100/(o.power*load)
 doc.duration=unit/f;doc.steps=m?240:400
 carry.endV=vEnd
 let sim=B.solve(doc,carry),sum=0,sumI=0,prev=0,pk=0,hi=-Infinity,lo=Infinity
 for(let row of sim.rows){
 sumI+=(row[0]-prev)*row[2];sum+=(row[0]-prev)*row[1];prev=row[0];pk=max(pk,abs(row[2]))
 let errNow=100*(row[1]/target-1)
 hi=max(hi,errNow);lo=min(lo,errNow)
 }
 let mean=sum/doc.duration;iMean=sumI/doc.duration;lastError=err;err=1-mean/target
 let parts=devices(sim.stress,f,cfg),dt=doc.duration*1e-6,net=0
 for(let part of parts){
 let id=part.id,tmp=temp[id]??cfg.ambient
 let w=part.cond+part.sw*max(0,1+d.beta*(tmp-25))
 net+=w
 local[id]=(local[id]||0)+((cfg.contact+d.rjc)*w-(local[id]||0))*(1-Math.exp(-dt/cfg.jt))
 }
 sinkRise+=(cfg.sink*net-sinkRise)*(1-Math.exp(-dt/cfg.tau))
 let tj=cfg.ambient+sinkRise+max(...Object.values(local))
 if(j===0){for(let row of timeline)row.time-=time;time=0}
 if(j>=0){
 peak=max(peak,pk);vpk=max(vpk,...parts.map(x=>x.v));thermalPeak=max(thermalPeak,tj)
 over=max(over,hi);under=max(under,-lo);avgDev=max(avgDev,abs(err)*100)
 }
 time+=doc.duration
 if(j>=-3)timeline.push({j,time,v:vEnd,load,u,mean,pk,hi,lo,tj})
 }
 function settle(start){
 let a=timeline.filter(x=>x.j>=start&&x.j<start+M)
 let last=a.findLastIndex(x=>max(abs(x.hi),abs(x.lo))>cfg.recover)
 if(last>=a.length-4)return null
 return last<0?0:a[last].time-timeline.find(x=>x.j===start-1).time
 }
 let up=sweep?null:settle(0),down=sweep?null:settle(M),issues=[]
 if(max(over,under)>cfg.band)issues.push('瞬时偏差')
 if(peak>o.limit)issues.push('动态过流')
 if(!sweep&&(up==null||down==null))issues.push('未恢复')
 if(vpk>d.volts)issues.push('动态耐压超额')
 if(thermalPeak>=min(cfg.limit,d.tj))issues.push('动态结温超限')
 return {name:test.name,sweep,over,under,avgDev,peak,vpk,thermalPeak,up,down,issues,timeline}
 }
 let trials=[]
 if(cases.length&&nom.every(x=>x.input)){
 for(let gain of [0,.5,1]){
 postMessage({stage:'方案 '+z.label+' · 扫压与阶跃 · 控制 '+(trials.length+1)+'/3'})
 let runs=cases.map(test=>{try{return run(test,gain)}catch(e){return {name:test.name,issues:['动态求解失败'],error:e.message}}})
 let peak=max(...runs.map(x=>x.peak??Infinity)),dev=max(...runs.map(x=>max(x.over??Infinity,x.under??Infinity)))
 let bad=runs.filter(x=>x.issues.length).length,errors=runs.filter(x=>x.error).length
 trials.push({gain,runs,peak,dev,bad,errors})
 }
 }
 trials.sort((a,b)=>a.bad-b.bad||a.errors-b.errors||a.dev-b.dev||a.peak-b.peak)
 let chosen=trials[0]||{bad:cases.length,dev:cases.length?Infinity:0,errors:cases.length,runs:[]}
 let thermalBad=z.rows.filter(x=>!x.heat||x.heat.issues.length).length
 let worst=z.rows.find(x=>x.heat&&!x.heat.stable)||hot
 let tj=worst.heat?.tj??Infinity,margin=min(cfg.limit,d.tj)-tj
 z.dynamic={...chosen,total:cases.length,alternatives:trials.map(({runs,...s})=>s)}
 z.thermal={bad:thermalBad,tj,margin,worst:z.rows.indexOf(worst)}
 z.groups=Number(!!z.bad)+Number(!!thermalBad)+Number(!!chosen.bad)
 z.risk=max(max(...z.rows.map(a=>a.heat?.vpk??Infinity))/d.volts,...chosen.runs.map(a=>a.vpk/d.volts||0),z.dev/goal,chosen.dev/cfg.band,z.peak/o.limit,(chosen.peak||0)/o.limit,(tj-cfg.ambient)/(min(cfg.limit,d.tj)-cfg.ambient))
}


 const shortlist=[],r=D.design(o,n=>postMessage({n:n*.1}),shortlist)
 const candidates=[r.best,...shortlist],res=[],goal=m>=6?min(accuracy,o.delta):accuracy
 let calls=0,done=0,total=candidates.length*r.tests
 function check(c,x,u){
 const f=m>=6?u:x.f,target=m?(m===3?-o.vo:o.vo):x.target
 let input={...p,vin:x.v,vo:o.vo,n:c.n,L:x.L,R:x.R,f,cmd:u,C:c.C,Lm:c.Lm,L2:c.L2,C2:c.C2}
 calls++
 try{
 let doc=physical(circuitTemplate(m,input,t,m?60:o.td),cfg,t),sim=B.solve(doc),T=1000/f,peak=0
 function mean(end){
 let start=end-T,sum=0
 for(let row of sim.rows){
 if(row[0]<=start)continue
 let next=min(end,row[0])
 peak=max(peak,abs(row[m?2:3]))
 sum+=(next-start)*(m?row[1]:o.vo*row[5]);start=next
 if(start>=end)break
 }
 return sum/T
 }
 let actual=mean(doc.duration),drift=abs((actual-mean(doc.duration-T))/target)*100,err=(actual/target-1)*100,dev=abs(err)
 if(![peak,drift,dev].every(Number.isFinite))throw Error('输出无效')
 let issues=[...x.problem]
 if(!m&&o.zvs){let edge=D.edge({vin:x.v,vout:o.vo,n:c.n,L:x.L,f,phi:u,td:o.td,cp:o.cp,cs:o.cs,zero:.3});if(min(edge.mp,edge.ms)<0)issues.push('调参后换流电荷不足')}
 if(dev>goal)issues.push('输出偏差')
 if(peak>o.limit)issues.push('电流超限')
 if(drift>.5)issues.push('周期均值漂移')
 return {u,f,actual,target,dev,err,drift,peak,issues,input,heat:thermal(devices(sim.stress,f,cfg),cfg)}
 }catch(err){return {u,f,target,issues:[...x.problem,'仿真失败'],error:err.message}}
 }
 function metrics(rows){
 let failures=rows.filter(a=>a.error).length,bad=rows.filter(a=>a.issues.length).length
 let dev=max(...rows.map(a=>a.dev??Infinity)),peak=max(...rows.map(a=>a.peak??Infinity))
 let avg=rows.reduce((s,a)=>s+(a.dev??Infinity),0)/rows.length
 return {failures,bad,dev,peak,avg}
 }
 function better(a,b){return a.bad-b.bad||a.failures-b.failures||a.dev-b.dev||a.peak-b.peak||a.avg-b.avg||0}
 for(let [index,z] of candidates.entries()){
 let groups=new Map(),rows=[],history=[]
 for(let x of z.rows){
 let k=x.v+'_'+x.load
 if(!groups.has(k))groups.set(k,[])
 groups.get(k).push(x)
 }
 for(let xs of groups.values()){
 let x=xs[0],base=m>=6?x.f:x.cmd,lo=m>=6?o.fmin:m?5:0,hi=m>=6?o.fmax:m===5?49:m?90:o.phase
 let rounds=[]
 function attempt(u){
 let a=xs.map(g=>check(z.c,g,u)),es=a.map(y=>y.err)
 let h={u,a,...metrics(a),mid:(max(...es)+min(...es))/2}
 rounds.push(h);return h
 }
 let best=attempt(base),prev=null
 for(let j=0;j<(m===0?5:3)&&best.dev>min(.35,goal*.5)&&!best.failures&&hi>lo;j++){
 let step=-base*best.mid/100*(m>=6?-.45:[2,3,4].includes(m)?.55:1)
 if(prev&&abs(best.mid-prev.mid)>.00001)step=-best.mid*(best.u-prev.u)/(best.mid-prev.mid)
 let bound=max(m===0?5:.1,base*.08),u=min(hi,max(lo,best.u+max(-bound,min(bound,step))))
 if(rounds.some(a=>abs(a.u-u)<.00001))break
 let v=attempt(u)
 if(v.failures)break
 if((v.bad+v.a.filter(x=>x.heat?.issues.length).length)-(best.bad+best.a.filter(x=>x.heat?.issues.length).length)<0||v.bad+v.a.filter(x=>x.heat?.issues.length).length===best.bad+best.a.filter(x=>x.heat?.issues.length).length&&better(v,best)<0){prev=best;best=v}else prev=v
 }
 let trialLog=rounds.map(h=>({u:h.u,dev:h.dev,bad:h.bad,peak:h.peak}))
 history.push({v:x.v,load:x.load,chosen:rounds.indexOf(best),trialLog})
 best.a.forEach((a,i)=>rows.push({...a,v:x.v,load:x.load,l:xs[i].l,before:rounds[0].a[i].dev,initial:base}))
 done+=xs.length
 postMessage({progress:10+90*done/total,done,total,calls})
 }
 let metricsAll=metrics(rows)
 res.push({label:'ABC'[index],c:z.c,rows,history,...metricsAll,initial:max(...rows.map(x=>x.before??Infinity))})
 }
 for(let z of res)dynamicTest(z,cfg,t,o)
 res.sort((a,b)=>a.groups-b.groups||a.failures+a.dynamic.errors-b.failures-b.dynamic.errors||a.bad+a.thermal.bad+a.dynamic.bad-b.bad-b.thermal.bad-b.dynamic.bad||a.risk-b.risk||better(a,b))
 postMessage({r,t,goal,res,calls,cfg})
 }catch(err){postMessage({err:err.message})}
}


function rangeReport({r,t,res,goal,calls,cfg}){
 const {o}=r,m=o.m,b=res[0],n=r.tests,unit=m?' V':' W',ctl=m>=6?'频率 kHz':m?'占空比 %':'移相角 °'
 const num=x=>Number.isFinite(x)?String(+x.toPrecision(5)):'—',percent=x=>Number.isFinite(x)?num(x)+'%':'未求解'
 const names=['DAB','Buck','Boost','反相 Buck-Boost','反激','正激','LLC','CLLC']
 const describe=c=>'L '+num(c.L)+' μH · '+(m>=6?'谐振 ':'')+num(c.f)+' kHz'+(m===0||m>=4?' · 匝比 '+num(c.n):'')+(m>=6?' · C '+num(c.C)+' nF · Lm '+num(c.Lm)+' μH':'')
 const where=x=>num(x.v)+' V 输入，'+num(x.load)+'% 负载，L '+num(x.l*100)+'%'
 const worst=z=>z.rows.reduce((a,v)=>(v.dev??Infinity)>(a.dev??Infinity)?v:a)
 const w=worst(b),second=res[1]
 function reason(z){
 if(b.groups!==z.groups)return '少 '+(z.groups-b.groups)+' 类超限'
 if(b.failures+b.dynamic.errors!==z.failures+z.dynamic.errors)return '求解失败更少'
 let total=a=>a.bad+a.thermal.bad+a.dynamic.bad
 if(total(b)!==total(z))return '未通过项更少（'+total(b)+' 对 '+total(z)+'）'
 if(b.risk!==z.risk)return '电压、电流、偏差与温升的最大限值占比更低（'+percent(100*b.risk)+' 对 '+percent(100*z.risk)+'）'
 if(b.bad!==z.bad)return '少 '+(z.bad-b.bad)+' 个未通过点'
 if(b.failures!==z.failures)return '少 '+(z.failures-b.failures)+' 个求解失败点'
 if(b.dev!==z.dev)return '最坏偏差更小（'+percent(b.dev)+' 对 '+percent(z.dev)+'）'
 if(b.peak!==z.peak)return '峰值电流更低（'+num(b.peak)+' 对 '+num(z.peak)+' A）'
 if(b.avg!==z.avg)return '平均偏差更小'
 return '指标持平，按初筛顺序排列'
 }
 const title=(!b.dynamic.total?'未执行动态试验 · 暂列第一 ':b.groups?'没有全部通过 · 暂列第一 ':'模型筛选推荐 ')+b.label+'　·　静态 '+(n-b.bad)+' / '+n
 const why=res.slice(1).map(z=>'与 '+z.label+' 相比，'+reason(z)).join('。')
 const counts={}
 for(let x of b.rows)for(let k of new Set(x.issues))counts[k]=(counts[k]||0)+1
 const problems=Object.entries(counts).map(([k,v])=>k+' '+v+' 点').join('，')


 let decision=cfg.part.name+' · '+names[m]+' · '+describe(b.c)+'。'+why+'。'
 let worstInfo=(w.error?'未求解点　':'最差输出点　')+where(w)+'，目标 '+num(w.target)+unit+(w.error?'，'+w.error:'，仿真 '+num(w.actual)+unit+'，偏差 '+percent(w.dev))+'。'
 let limit='电流峰值 '+num(b.peak)+' A，上限 '+o.limit+' A。'+(problems?'未通过原因包括'+problems+'。':'')
 let card=bubble('','sim envelope'),head=document.createElement('h3')
 head.textContent=title;head.className=b.bad?'warn':'pass';card.append(head)
 function line(s,kind=''){let a=document.createElement('p');a.textContent=s;a.className=kind;card.append(a)}
 line(decision,'strong');line(boardCore().types[t][0]+'　·　输入 '+num(o.vin)+' V ±'+o.range+'%　·　负载 '+o.light+'% ～ 100%　·　电感 ±'+o.tol+'%')
 line('最坏输出偏差　'+percent(b.initial)+' → '+percent(b.dev)+'　·　'+limit)
 line(worstInfo)
 if(b.bad)line('当前不能判为合格。'+(b.failures?'先排查未求解电路。':'')+(problems.includes('漂移')?'延长仿真并复核末段波形。':'')+(problems.includes('电流')||problems.includes('过流')?'优先检查电流应力与元件选型。':'')+(problems.includes('断续')?'轻载已进入断续区，需复核控制模式。':'')+'建议从未通过点打开画布检查。','warn')
 const table=(parent,cols)=>{
 let wrap=document.createElement('div'),tab=document.createElement('table');wrap.className='rangescroll';parent.append(wrap);wrap.append(tab)
 let h=tab.createTHead().insertRow()
 for(let col of cols){let th=document.createElement('th');th.textContent=col;h.append(th)}
 let body=tab.createTBody()
 return (vals,chosen=false)=>{let tr=body.insertRow();if(chosen)tr.className='chosen';for(let v of vals)tr.insertCell().textContent=v;return tr}
 }
 let row=table(card,['方案','静态','动态','热与耐压','最高结温','静态偏差','动态偏差','硬件参数'])
 for(let z of res)row([z.label,(n-z.bad)+' / '+n,z.dynamic.total?(z.dynamic.total-z.dynamic.bad)+' / '+z.dynamic.total:'无变化',(n-z.thermal.bad)+' / '+n,num(z.thermal.tj)+' °C',percent(z.dev),percent(z.dynamic.dev),describe(z.c)],z===b)
 function load(z,a){
 let doc=physical(circuitTemplate(m,a.input,t,m?60:o.td),cfg,t)
 doc.origin={model:m,power:o.power*a.load/100,load:a.load}
 doc.name=names[m]+' · '+z.label+' · '+where(a);board.loadTrial(doc,t,m?60:o.td)
 }
 const dyn=b.dynamic,ht=b.thermal
const tempName=z=>z.thermal.tj===Infinity?'无平衡解':num(z.thermal.tj)+' °C'
const failNames=z=>[...new Set([...z.dynamic.runs.flatMap(a=>a.issues),...z.rows.flatMap(a=>a.heat?.issues||['热数据缺失'])])].join('、')
const extra='动态 '+(dyn.total?(dyn.total-dyn.bad)+' / '+dyn.total+' 通过，最大电压偏差 '+percent(dyn.dev)+'，电流峰值 '+num(dyn.peak)+' A':'输入或负载无变化，无可执行试验')+'。热与耐压 '+(n-ht.bad)+' / '+n+' 通过，最高估算结温 '+tempName(b)+'。'+failNames(b)
line(extra,b.groups?'warn':'strong')
if(dyn.total<5)line('范围已缩减，未执行的扫压或加减载不算通过。','warn')
if(!dyn.total||!dyn.runs.length)line('请检查输入范围、最低负载及静态求解结果。')
if(ht.bad)line('当前器件或散热假设未通过，请先核对失效点的电压、开关能量与热阻。','warn')
const configuration=cfg.part.name+' · 环境 '+cfg.ambient+' °C · 每管结壳 '+cfg.part.rjc+' K/W · 界面 '+cfg.contact+' K/W · 共用散热 '+cfg.sink+' K/W · 结温限值 '+Math.min(cfg.limit,cfg.part.tj)+' °C'
line(configuration+'。按参考数据估算功率管，未计独立整流器与磁件的热耦合。')
let head13=document.createElement('div');head13.className='qbuttons';card.append(head13)
button(head13,'动态 CSV',()=>{
 let out=[['方案','试验','周期','时间μs','输入V','负载%','控制量','周期平均输出V','上偏差%','下偏差有符号%','电感峰值A','短时估算结温°C']]
 for(let z of res)for(let test of z.dynamic.runs)for(let a of test.timeline||[])out.push([z.label,test.name,a.j,a.time,a.v,a.load,a.u,a.mean,a.hi,a.lo,a.pk,a.tj])
 save('PulseLab-dynamic.csv','\uFEFF'+out.map(a=>csvRow51(a)).join('\r\n'),'text/csv')
})
button(head13,'热分析 CSV',()=>{
 let out=[['方案','输入V','负载%','L比例%','元件','阻断峰值V','25°C导通W','25°C开关W','热平衡损耗W','估算结温°C','热反馈增益','结果']]
 for(let z of res)for(let a of z.rows)for(let x of a.heat?.parts||[])out.push([z.label,a.v,a.load,a.l*100,x.id,x.v,x.cond,x.sw,x.watts,x.tj,a.heat.loop,a.heat.issues.join(' / ')||'通过'])
 save('PulseLab-thermal.csv','\uFEFF'+out.map(a=>csvRow51(a)).join('\r\n'),'text/csv')
})
function graph13(root,values,series,xlabel){
 if(!values?.length)return
 let first=values[0][0],span=values.at(-1)[0]-first||1
 const X=x=>70+765*(x-first)/span
 let html='<svg class="scope13" viewBox="0 0 900 '+(series.length*133+38)+'" role="img" aria-label="试验波形">'
 series.forEach(([label,col,key,ref],i)=>{
 let top=i*133+34,ys=values.map(a=>a[key]),low=Math.min(...ys,ref??Infinity),high=Math.max(...ys,ref??-Infinity)
 if(high-low<.0001){high+=.1;low-=.1}
 let Y=y=>top+85-80*(y-low)/(high-low)
 html+='<text x="70" y="'+(top-10)+'" fill="'+col+'">'+label+'</text>'
 for(let y of [low,high])html+='<path stroke="#31435d" d="M70 '+Y(y)+'H835"/><text x="63" y="'+(Y(y)+5)+'" text-anchor="end" fill="#c7d9ee">'+(+y.toPrecision(4))+'</text>'
 if(ref!=null)html+='<path stroke="#fff" stroke-dasharray="7 6" d="M70 '+Y(ref)+'H835"/>'
 html+='<polyline fill="none" stroke-width="2.6" stroke="'+col+'" points="'+values.map(a=>X(a[0])+','+Y(a[key])).join(' ')+'"/>'
 })
 for(let j=0;j<=4;j++){let x=first+span*j/4;html+='<text x="'+X(x)+'" y="'+(series.length*133+20)+'" fill="#d5e4f5" text-anchor="middle">'+num(x)+' '+xlabel+'</text>'}
 let plot=document.createElement('div');plot.innerHTML=html+'</svg>';root.append(plot)
}
for(let z of res){
 const h=z.thermal,x=z.rows[h.worst],heat=x.heat,tests=z.dynamic
 let box=document.createElement('details'),heading=document.createElement('summary');box.className='tests13'
 heading.textContent='方案 '+z.label+' · 动态波形与温升　'+(failNames(z)||'查看控制与热余量')
 box.append(heading);card.append(box)
 const note=s=>{let p=document.createElement('p');p.textContent=s;box.append(p)}
 note('控制量由静态表插值。反馈倍率 '+(tests.gain??'—')+'，前馈延迟 '+cfg.delay+' 周期。扫压单程 '+cfg.cycles+' 周期，阶跃保持 '+cfg.hold+' 周期。动态偏差上限 '+cfg.band+'%，恢复带 ±'+cfg.recover+'%。')
 if(!m)note('动态试验将 DAB 副边直流源替换为 '+cfg.cap+' μF 电容与电阻负载，观察输出电压。静态仍按功率比较。')
 let alt=table(box,['反馈倍率','失败试验','最大偏差','峰值 A','选中'])
 for(let a of tests.alternatives)alt([a.gain,a.bad,percent(a.dev),num(a.peak),a.gain===tests.gain?'✓':''],a.gain===tests.gain)
 let add=table(box,['试验','上冲','跌落','加 / 减载恢复 μs','电感峰值 A','判定'])
 let sel=document.createElement('select');sel.setAttribute('aria-label','选择试验波形')
 for(let a of tests.runs){
 add([a.name,percent(a.over),percent(a.under),a.sweep?'—':[a.up,a.down].map(v=>v==null?'未恢复':num(v)).join(' / '),num(a.peak),a.error||a.issues.join('、')||'通过'])
 if(a.timeline)sel.add(new Option(a.name,a.name))
 }
 if(sel.length){
 let region=document.createElement('div');box.append(sel,region)
 sel.onchange=()=>{
 region.replaceChildren()
 let a=tests.runs.find(k=>k.name===sel.value)
 graph13(region,a.timeline.map(x=>[x.time,x.v,x.load,x.mean,x.pk]),[[a.sweep?'输入 V':'负载 %','#ffba77',a.sweep?1:2],['周期平均输出 V · 虚线为目标','#52f0ce',3,m===3?-o.vo:o.vo],['周期电感峰值 A','#adc4ff',4]],'μs')
 };sel.onchange()
 }
 note('热最差点　'+where(x)+' · '+tempName(z)+' · '+(heat?.stable?'结温余量 '+num(h.margin)+' °C · 共用散热器 '+num(heat.ts)+' °C · 功率管合计 '+num(heat.load)+' W':'未取得有限稳定结温'))
 if(heat){
 let addChip=table(box,['器件','阻断 V','导通 W / 25°C','开关 W / 25°C','热平衡 W','结温 °C'])
 for(let chip of heat.parts)addChip([chip.id,num(chip.v),num(chip.cond),num(chip.sw),num(chip.watts),num(chip.tj)],chip.id===heat.id)
 graph13(box,heat.trace,[['共用散热器 °C','#70d9ff',1],['最高结温 °C · 虚线为限值','#ffbc76',2,heat.limit]],'s')
 }
 let thermalRow=table(box,['输入 V','负载 %','L 比例 %','最热管','结温 °C','阻断 V','热与耐压'])
 for(let a of z.rows)thermalRow([num(a.v),a.load,num(a.l*100),a.heat?.id||'—',num(a.heat?.tj),num(a.heat?.vpk),a.heat?a.heat.issues.join(' / ')||'通过':'无数据'])
}

 let actions=document.createElement('div');actions.className='qbuttons';card.append(actions)
 if(!w.error)button(actions,'查看最差输出点',()=>load(b,w))
 if(!b.rows[0].error)button(actions,'载入 '+b.label+' 额定电路',()=>load(b,b.rows[0]),'best')
 function save(file,text,type){
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type}));link.download=file;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 }
 button(actions,'工况 CSV',()=>{
 const a=[['方案','输入V','负载%','电感比例%','L μH','匝比','开关kHz','初始'+ctl,ctl,'目标'+unit,'仿真'+unit,'初始偏差%','偏差%','峰值A','周期均值变化%','判据']]
 for(let z of res)for(let x of z.rows)a.push([z.label,x.v,x.load,x.l*100,x.input?.L,z.c.n,x.f,x.initial,x.u,x.target,x.actual,x.before,x.dev,x.peak,x.drift,x.issues.join(' / ')||'通过'])
 save('PulseLab-'+names[m]+'-cases.csv','\uFEFF'+a.map(v=>csvRow51(v)).join('\r\n'),'text/csv')
 })
 button(actions,'完整报告',()=>save('PulseLab-comparison.json',JSON.stringify({o,t,goal,calls,cfg,conclusion:title,decision,worstInfo,limit,res},null,2),'application/json'))
 line('从 '+r.count+' 次参数初筛中选取 '+res.length+' 套硬件，共执行 '+calls+' 次静态开关仿真。先比未通过类别数，再比求解失败数、未通过项数和最大限值占比，平局再比较静态性能。')
 line('静态条件含初筛约束、偏差 ≤ '+goal+'%、末两周期均值变化 ≤ 0.5%、末两周期电感峰值 ≤ '+o.limit+' A。同一输入和负载共用控制量。静态点与动态试验分开统计。结温为模型估算，不能证明实物安全。')
 for(let z of res){
 let detail=document.createElement('details'),h=document.createElement('summary')
 h.textContent='方案 '+z.label+' · 静态数据与控制量　'+(z.bad?z.bad+' 点未通过':'全部通过');detail.append(h);card.append(detail)
 let add=table(detail,['输入 V','负载 %','L 比例 %',ctl,'目标'+unit,'输出'+unit,'原偏差','现偏差','峰值 A','均值变化','判定','波形'])
 for(let x of [...z.rows].sort((a,b)=>Number(!!b.issues.length)-Number(!!a.issues.length)||(b.dev??Infinity)-(a.dev??Infinity))){
 let tr=add([num(x.v),num(x.load),num(100*x.l),num(x.u),num(x.target),num(x.actual),percent(x.before),percent(x.dev),num(x.peak),percent(x.drift),x.error||x.issues.join(' / ')||'通过'])
 if(x.issues.length)tr.classList.add('warn')
 if(!x.error)button(tr.insertCell(),'看图',()=>load(z,x))
 }
 let log=table(detail,['输入 V','负载 %','轮次',ctl,'最坏偏差','未通过点','选用'])
 for(let group of z.history)group.trialLog.forEach((v,i)=>log([group.v,group.load,i||'初始',num(v.u),percent(v.dev),v.bad,group.chosen===i?'✓':''],i===group.chosen))
 }
 const summary14=document.createElement('div')
summary14.className='metrics14'
for(let [title,value] of [['静态最大偏差',percent(b.dev)],['动态最大偏差',dyn.total?percent(dyn.dev):'未执行'],['动态电流峰值',dyn.total?num(dyn.peak)+' A':'未执行'],['最高估算结温',tempName(b)]]){
 let slot=document.createElement('div'),amount=document.createElement('strong')
 slot.textContent=title;amount.textContent=value;slot.append(amount);summary14.append(slot)
}
head.after(summary14)
const notes14=document.createElement('details'),summaryTitle=document.createElement('summary')
summaryTitle.textContent='排名依据与计算条件';notes14.append(summaryTitle)
const more=document.createElement('details'),titleMore=document.createElement('summary')
titleMore.textContent='导出数据与报告';more.append(titleMore)
for(let a of [...card.children]){
 if(a.tagName==='P'&&!a.classList.contains('warn')&&a.textContent!==decision&&a.textContent!==worstInfo)notes14.append(a)
}
const direct=document.createElement('div');direct.className='qbuttons'
for(let btn of [...actions.children])if(!/CSV|报告/.test(btn.textContent))direct.append(btn)
more.append(head13,actions)
let comparison=card.querySelector(':scope>.rangescroll')
comparison.after(direct)
card.append(notes14,more)
card.scrollIntoView({block:'nearest'});feed.scrollTop+=card.getBoundingClientRect().top-feed.getBoundingClientRect().top
 return [title,decision,extra,worstInfo,limit,'原最坏偏差 '+percent(b.initial)+'，调整后 '+percent(b.dev)+'。仅代表所测离散点。'].join(' ')
}

function tune(e){
 const {o,t,p,auto}=e.data,m=o.m
 try{
 const r=D.design(o,n=>postMessage({n})),x=r.best.rows[0],c=r.best.c
 Object.assign(p,{vin:x.v,vo:o.vo,n:c.n,L:x.L,f:x.f,cmd:x.cmd,R:x.R,C:c.C,Lm:c.Lm,L2:c.L2,C2:c.C2})
 let target=m?(m===3?-o.vo:o.vo):o.power,base=m>=6?p.f:p.cmd
 let lo=m>=6?o.fmin:m?5:0,hi=m>=6?o.fmax:m===5?49:m?90:o.phase
 const trials=[],B=boardCore()
 function test(u){
 let doc=circuitTemplate(m,{...p,...(m>=6?{f:u,cmd:u}:{cmd:u})},t,m===0?o.td:60)
 let sim=B.solve(doc),T=1000/(m>=6?u:p.f),peak=0
 function mean(end){
 let sum=0,start=end-T
 for(let row of sim.rows){
 if(row[0]<=start)continue
 let next=Math.min(end,row[0])
 peak=Math.max(peak,Math.abs(row[m?2:3]))
 sum+=(next-start)*(m?row[1]:p.vo*row[5]);start=next
 if(start>=end)break
 }
 return sum/T
 }
 let actual=mean(doc.duration),drift=100*Math.abs((actual-mean(doc.duration-T))/target),dev=100*Math.abs(actual/target-1)
 if(![actual,dev,peak,drift].every(Number.isFinite))throw Error('求解值无效')
 let z={u,actual,dev,peak,drift,doc}
 trials.push(z);postMessage({step:{u,actual,dev,peak,drift}})
 return z
 }
 let best=test(base),prev=null,reason=''
 if(auto&&!r.best.bad){
 for(let j=1;j<=5&&best.dev>.35;j++){
 let diff=(target-best.actual)/target
 let delta=base*diff*(m>=6?-.4:m===2||m===3||m===4?.55:1)
 if(prev&&Math.abs(best.actual-prev.actual)>1e-7)delta=(target-best.actual)*(best.u-prev.u)/(best.actual-prev.actual)
 let bound=Math.max(.1,base*.08)
 let u=Math.min(hi,Math.max(lo,best.u+Math.max(-bound,Math.min(bound,delta))))
 if(trials.some(v=>Math.abs(v.u-u)<.0001))break
 try{
 let v=test(u);prev=v
 if(v.peak<=o.limit&&v.dev<best.dev&&v.drift<=Math.max(.5,best.drift+.05)){prev=best;best=v}
 }catch(err){reason=err.message;break}
 }
 }
 postMessage({r,t,reason,idx:trials.indexOf(best),trials})
 }catch(err){postMessage({err:err.message})}
}

function checkBounds(o,errors){if(!o)return; for(let [k,l,h,n] of [['vin',5,800,'输入 V'],['vo',1,800,'输出幅值 V'],['power',1,50000,'功率 W'],['range',0,40,'输入浮动 %'],['light',5,100,'最低负载 %'],['limit',.1,1000,'峰值 A'],['fmin',50,200,'频率下限 kHz'],['fmax',50,200,'频率上限 kHz'],['td',1,1000,'死区 ns']])if(!(o[k]>=l&&o[k]<=h))errors.push(n+' 超出求解范围 '+l+'～'+h+'。')
}
const eng=designEngine(dab,Lab.edge,fha,tank);const schema={type:'object',properties:{action:{type:'string',enum:['design','talk']},brief:{type:'string'},reply:{type:'string'}},required:['action','brief','reply'],additionalProperties:false}
const instructions='你是脉冲实验室的中文电源工程助手。用户要求设计、仿真、更改参数、继续优化时，输出 action=design，brief 填合并历次修改后的完整单行规格，格式如 输入24V，输出12V，5A，Buck，MOSFET。保留最低负载百分比、满载、输入浮动百分比、电感容差、输入范围、功率或电流、拓扑、开关管、频率和限制，不填未提供的数据，切勿把旧电流换算的功率锁死。reply简短说明改动，不要编造仿真值，禁止把仿真选出的频率或电感当作用户要求。缺输入电压、输出电压、输出电流或功率时用talk追问缺项。咨询解释时用talk直接用中文回答，brief留空。只支持直流 DAB、Buck、Boost、反相Buck-Boost、反激、正激、LLC、CLLC。无法验证的要求明确指出。'
function scroll(){feed.scrollTop=feed.scrollHeight}
function bubble(s,cls=''){let a=document.createElement('div');a.className=cls;a.textContent=s;feed.append(a);scroll();return a}
function button(p,s,fn,cls=''){let a=document.createElement('button');a.textContent=s;a.className=cls;a.onclick=fn;p.append(a)}
function keep(role,content){memory.push({role,content:content.slice(0,380)});memory=memory.slice(-5)}
function reset(){
 document.getElementById('pilot').classList.remove('inChat');feed.replaceChildren();brief=facts='';memory=[];lastSpec=null;entry.value=''
 bubble(aiIssue?aiIssue+'。请填写完整的输入、输出和功率或电流，按 Enter 直接仿真。修改方案时请重新填写完整条件。':'你好，我是 PulseLab 设计助手。告诉我输入、输出和功率或电流，我会调起本机仿真。你可以接着改条件，也可以问我为什么。')
}
function state(s){q('state').textContent=s}
function lock(v){busy=v;q('send').textContent=v?'停止':aiIssue?'开始仿真':'发送 ↑';q('auto').disabled=v;q('full').disabled=q('run').disabled=q('accuracy').disabled=v;document.querySelectorAll('#dynOptions input,#dynOptions select').forEach(a=>a.readOnly=v);partChoice.disabled=v;if(!v)state('Enter 发送 · Shift + Enter 换行')}
function stop(){
 serial++;if(pending){clearTimeout(pending.timer);pending.reject(Error('已停止'));bridge?.postMessage('chat:stop')}
 worker?.terminate();worker=null;pending=null;lock(false)
}
function ask(messages,format){
 return new Promise((resolve,reject)=>{
 if(aiIssue)return reject(Error(aiIssue+'，可使用快速检查或直接仿真。'))
 if(pending)return reject(Error('已有本地模型请求，请稍后重试。'))
 let id=String(++seq)
 let timer=setTimeout(()=>{if(pending?.id===id){pending=null;bridge.postMessage('chat:stop');reject(Error('本机模型响应超时，请缩短需求再试。'))}},240000)
 pending={id,resolve,reject,timer,format}
 bridge.postMessage('chat:'+JSON.stringify({id,messages,format}))
 })
}
bridge?.addEventListener('message',e=>{
 if(typeof e.data!=='string'||!e.data.startsWith('chat:'))return
 let a=JSON.parse(e.data.slice(5))
 if(!pending||pending.id!==a.id)return
 if(a.progress!=null){state(a.progress<100?'正在加载本地模型 '+a.progress+'%':pending.format?'Qwen3.5 正在理解需求…':'Qwen3.5 正在解读仿真…');return}
 let p=pending;pending=null;clearTimeout(p.timer)
 if(a.error||!a.content)p.reject(Error(a.error||'模型返回为空'));else p.resolve(a.content)
})
function simulate(o,t,auto,full=false){let cfg=full?dynamicOptions(t):null
 return new Promise((resolve,reject)=>{
  let src='const PI=Math.PI,abs=Math.abs,DT={types:'+JSON.stringify(DT.types)+'};const fha='+fha.toString()+';const D=('+designEngine.toString()+')('+[dab,Lab.edge,fha,tank].map(x=>x.toString()).join(',')+');'+boardCore.toString()+';'+circuitTemplate.toString()+';'+physical.toString()+';onmessage='+(full?rangeSolve:tune).toString()
 let url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 worker=new Worker(url);URL.revokeObjectURL(url)
 worker.onerror=e=>reject(Error(e.message))
 worker.onmessage=e=>{
 let a=e.data
 if(a.stage)return state(a.stage);if(a.progress!=null)return state('复核 '+a.done+' / '+a.total+' 点 · 已仿真 '+a.calls+' 次');if(a.n!=null)return state('工况搜索 '+Math.round(a.n)+'%')
 if(a.step)return state('开关复算 · 偏差 '+fmt(a.step.dev)+'%')
 worker.terminate();worker=null
 if(a.err)reject(Error(a.err));else resolve(a)
 }
 worker.postMessage({o,t,auto,cfg,accuracy:+q("accuracy").value,p:DT.profile(o.m)})
 })
}
const fmt=x=>+x.toPrecision(5),pct=x=>x>0&&x<.001?'小于 0.001':fmt(x)
function report({r,t,idx,trials,reason},auto){
 let {o,best:z}=r,m=o.m,unit=m?' V':' W',ctl=m>=6?'频率 kHz':m?'占空比 %':'移相角 °',a=trials[0],b=trials[idx]
 let trouble=z.rows.find(v=>v.problem.length)
 let summary='基础方案通过 '+(r.tests-z.bad)+' / '+r.tests+' 个工况'+(trouble?'，异常为'+trouble.problem.join('、'):'')+'。额定点'+ctl+' 从 '+fmt(a.u)+' 到 '+fmt(b.u)+'，输出从 '+fmt(a.actual)+unit+' 到 '+fmt(b.actual)+unit+'，偏差 '+fmt(a.dev)+'% → '+pct(b.dev)+'%。末两周期变化 '+fmt(b.drift)+'%，电感峰值 '+fmt(b.peak)+' A，上限 '+o.limit+' A。'
 let status=z.bad?'基础方案存在超限，未自动调参':b.peak>o.limit?'电流超限，请复核':b.drift>.5?'末周期仍在变化，请延长仿真':b.dev>5?'偏差超过 5%，仍需调整':idx?'已选取偏差更小的仿真副本':auto?'保留原方案':'仅运行原方案'
 let card=bubble(status+'\n'+summary+'\n调整只在额定点复算。有限周期结果不能证明稳态、全工况或实物安全。'+(reason?'\n停止原因 '+reason:''),'sim')
 let table=document.createElement('details');table.open=trials.length>1
 table.innerHTML='<summary>复算记录 · '+trials.length+' 次</summary><table><thead><tr><th>轮次</th><th>'+ctl+'</th><th>输出</th><th>偏差</th><th>峰值 A</th><th>操作</th></tr></thead><tbody></tbody></table>'
 card.append(table)
 function load(i){let doc=structuredClone(trials[i].doc);doc.origin={model:m,power:o.power,load:100};doc.name=DT.types[m]+' · 对话方案 '+i;board.loadTrial(doc,t,m?60:o.td)}
 trials.forEach((v,i)=>{
 let tr=table.querySelector('tbody').insertRow();if(i===idx)tr.className='chosen'
 for(let item of [i||'原始',fmt(v.u),fmt(v.actual)+unit,pct(v.dev)+'%',fmt(v.peak)])tr.insertCell().textContent=item
 button(tr.insertCell(),'看图',()=>load(i))
 })
 let div=document.createElement('div');div.className='qbuttons';card.append(div)
 button(div,'基础设计与工况',()=>{designer.accept(r,t);choose(7)})
 button(div,'载入选中电路与波形',()=>load(idx),'best')
 scroll();return status+'。'+summary
}
const partData={
 N:['IRF540N',100,175,44,0,3,1960,250,1.15,.006,70,0,0,0,0,10],
 Q:['IKW40N120H3',1200,175,20,1.25,5.8,2330,185,.31,.0022,0,4400,600,40,.00394,15],
 U:['C3M0065090D',900,150,65,0,2.1,760,66,1,.00308,0,298,400,20,0,15],
 B:['GS66508T',650,150,50,0,1.8,242,65,.5,.01264,0,55.5,400,15,0,6]
}
const settings={
 cycles:['扫压单程 / 周期',40,10,400,1],hold:['阶跃保持 / 周期',50,15,400,1],band:['动态偏差上限 %',10,.1,100],recover:['恢复带 ±%',3,.1,20],delay:['控制滞后 / 周期',1,0,10,1],cap:['DAB 输出电容 μF',1000,1,100000],
 ambient:['环境 °C',40,-40,125],limit:['结温上限 °C',125,40,175],contact:['每管界面 K/W',.5,0,50],sink:['共用散热器 K/W',2,.01,100],tau:['散热时间常数 s',30,.1,600],jt:['结壳时间常数 s',.08,.0001,100]
}
const props=['name','volts','tj','ron','knee','vt','ciss','coss','rjc','alpha','ns','energy','vref','iref','beta','gate']
const labels=['自定义料号','耐压 V','最大结温 °C','导通斜阻 mΩ','IGBT 拐点 V','阈值 V','Ciss pF','Coss pF','结壳 K/W','导通温度系数 /K','上升＋下降 ns','每周期开关能量 μJ','能量参考电压 V','能量参考电流 A','开关温度系数 /K','驱动高电平 V']
const inputs=document.getElementById('dynInputs'),partChoice=document.getElementById('dynType')
function input(root,k,label,val,min,max,step='any'){
 let l=document.createElement('label'),a=document.createElement('input')
 l.textContent=label;a.id='dc_'+k;a.type=min==null?'text':'number';a.required=true;a.value=val
 if(min!=null){a.min=min;a.max=max;a.step=step}else a.maxLength=60
 l.append(a);root.append(l)
}
for(let [k,[title,v,min,max,step]] of Object.entries(settings))input(inputs,k,title,v,min,max,step)
function loadPart(){
 let t=partChoice.value,root=document.getElementById('dynProps')
 root.replaceChildren();root.hidden=!t
 if(!t)return
 let lows=[null,1,25,.01,0,.05,0,0,.001,0,0,0,0,0,0,1],highs=[null,10000,300,10000,10,30,100000,100000,500,.05,5000,1e6,5000,10000,.05,25]
 props.forEach((k,i)=>input(root,k,labels[i],partData[t][i],lows[i],highs[i]))
}
partChoice.onchange=loadPart;loadPart()
function parseDynamic(text,t){
 const src=text.normalize('NFKC').replace(/\s+/g,'')
 let matches=Object.entries(partData).filter(([,data])=>src.toUpperCase().includes(data[0]))
 if(matches.length>1)throw Error('本次仅支持同一功率管型号，请在参数面板选择一种。')
 if(matches.length){
 let key=matches[0][0]
 if(partChoice.value&&document.getElementById('dc_name').value!==partData[key][0])throw Error('指定料号与自定义器件不一致。请在动态与热参数中核对。')
 t=key
 }
 let changed=[]
 for(let [key,re] of Object.entries({ambient:/环境(?:温度|温)?(?:设为|为|改为|[:=])?(-?\d+(?:\.\d+)?)/,limit:/结温(?:上限|限制|不超过|最高)(?:为|[:=])?(\d+(?:\.\d+)?)/,sink:/散热器热阻(?:为|[:=])?(\d+(?:\.\d+)?)/,cycles:/扫压(?:单程)?(\d+)周期/,hold:/阶跃保持(\d+)周期/,band:/动态偏差(?:上限|不超过)?(\d+(?:\.\d+)?)%/,recover:/恢复带±?(\d+(?:\.\d+)?)%/})){
 let hit=src.match(re)
 if(hit){let field=document.getElementById('dc_'+key);field.value=hit[1];changed.push(settings[key][0]+' '+hit[1])}
 }
 let cfg=dynamicOptions(t)
 if(changed.length)bubble('已更新动态面板　'+changed.join(' · '),'sim')
 bubble('动态复核　'+cfg.part.name+' · 环境 '+cfg.ambient+' °C · 结温限值 '+Math.min(cfg.limit,cfg.part.tj)+' °C · 散热器 '+cfg.sink+' K/W · 扫压单程 '+cfg.cycles+' 周期 · 阶跃保持 '+cfg.hold+' 周期','sim')
 return t
}

function dynamicOptions(t){
 let get=k=>{
 let a=document.getElementById('dc_'+k)
 if(!a.value.trim()||a.type==='number'&&(!Number.isFinite(a.valueAsNumber)||a.valueAsNumber<+a.min||a.valueAsNumber>+a.max||a.step==='1'&&!Number.isInteger(a.valueAsNumber)))throw Error('请核对动态与热参数中的 '+a.parentElement.textContent)
 return a.type==='text'?a.value.trim():a.valueAsNumber
 }
 let custom=partChoice.value
 if(custom&&custom!==t)throw Error('器件技术不匹配，请统一设计需求与动态设置中选择的功率管类型。')
 let cfg=Object.fromEntries(Object.keys(settings).map(k=>[k,get(k)]))
 let part=Object.fromEntries(props.map((k,i)=>[k,custom?get(k):partData[t][i]]))
 if(part.gate<=part.vt||part.energy&&(!part.iref||!part.vref)||!part.energy&&!part.ns)throw Error('请检查驱动电压、开关时间或参考能量的测试条件。')
 if(cfg.ambient>=Math.min(cfg.limit,part.tj))throw Error('环境温度已达结温限制。')
 return {...cfg,part,custom:!!custom}
}

window.proTools={getParts:()=>partData,simulate,dynamicOptions,parseBrief,eng,ask,ready:()=>!busy&&!pending,source:()=>{const full=true;  let src='const PI=Math.PI,abs=Math.abs,DT={types:'+JSON.stringify(DT.types)+'};const fha='+fha.toString()+';const D=('+designEngine.toString()+')('+[dab,Lab.edge,fha,tank].map(x=>x.toString()).join(',')+');'+boardCore.toString()+';'+circuitTemplate.toString()+';'+physical.toString()+';onmessage='+(full?rangeSolve:tune).toString();return src}};let lastSpec=null;function modeRange(){document.getElementById('dynOptions').hidden=!q('full').checked;q('auto').parentElement.hidden=q('full').checked;q('accuracy').parentElement.hidden=!q('full').checked;q('run').hidden=!q('full').checked}
q('full').onchange=modeRange;modeRange()
q('run').onclick=()=>{let text=entry.value.trim()||brief;if(text)send(text,true,!entry.value.trim()&&lastSpec?structuredClone(lastSpec):null);else{entry.placeholder='填写完整需求，例如输入 24 V ±10%，输出 12 V，5 A，轻载 20%';entry.focus()}}
button(q('examples'),'全工况示例',()=>{q('full').checked=true;modeRange();entry.value='输入 24 V ±10%，输出 12 V，5 A，轻载 20%，电感容差 ±5%，Buck，MOSFET';entry.focus()})
document.getElementById('asweep').onclick=()=>{
 let o,t=document.getElementById('atech').value
 try{o=designer.read()}catch(e){document.getElementById('astatus').textContent=e.message;return}
 if(t==='simple'){document.getElementById('astatus').textContent='请选择分立功率管后再优化。';return}
 choose(9);page(true)
 if(busy){bubble('已有计算正在运行，请等待或先停止。');return}
 q('full').checked=true;modeRange()
 let spec=DT.types[o.m]+' 输入 '+o.vin+' V ±'+o.range+'%，输出 '+(o.m===3?'-':'')+o.vo+' V，'+o.power+' W，最低负载 '+o.light+'%，电感容差 ±'+o.tol+'%，峰值电流 '+o.limit+' A，'+o.fmin+'~'+o.fmax+' kHz，'+boardCore().types[t][0]
 send(spec,true,{o,tech:t,errors:[],fields:[],assume:['采用自动设计面板的参数与约束']})
}

async function send(text,direct=false,manual=null){
 if(busy){stop();bubble('已停止。');return}
 let input=text.trim();if(!input)return
 const token=++serial,auto=q('auto').checked,full=!!manual||q('full').checked
 entry.value='';lock(true);bubble(input,'mine')
 if(!document.getElementById('pilot').hidden){document.getElementById('pilot').classList.add('inChat');window.scrollTo(0,0)}
 let done=false
 try{
 if(/一键实验|完整实验|全流程实验/.test(input)){Pro.open(27);document.getElementById('x_brief50').value=input;document.getElementById('x_parse50').click();return}
 if(/自主实验|自主优化/.test(input)){Pro.open(10);document.getElementById("x_intent").value=input;return}
 if(/比较拓扑|比选拓扑|拓扑比选|对比拓扑|跨拓扑|选最优拓扑/.test(input)){Pro.compare(input);return}
 let spec=input
 if(!direct){
 state('正在连接本机 Qwen3.5，首次加载可能需要约一分钟…')
 const content=await ask([{role:'system',content:instructions+'\n当前规格 '+brief+'\n最近仿真 '+facts},...memory,{role:'user',content:input}],schema)
 let plan=JSON.parse(content)
 if(typeof plan.reply!=='string'||typeof plan.brief!=='string')throw Error('模型没有给出完整需求，请重试。')
 keep('user',input);keep('assistant',plan.reply)
 if(plan.reply&&plan.action!=='design')bubble(plan.reply)
 if(plan.action!=='design')return
 spec=plan.brief.trim()
 const raw=parseBrief(input,eng.defaults)
 if(raw.o&&(!brief||/重新设计|全新方案/.test(input)))spec=input
 if(!spec)throw Error('请补充输入、输出和功率或电流。')
 }
 let {o,tech,errors,fields,warnings=[],assume=[]}=manual||parseBrief(spec,eng.defaults)
 if(o&&lastSpec&&!direct&&!manual&&!/全新|重新设计|新方案|另一个|重置/.test(input)&&!parseBrief(input,eng.defaults).o&&o.m===lastSpec.o.m){
 let old=lastSpec.o
 for(let [pattern,keys] of [
 [/hz|赫|频率|调频|锁频|固定频|开关频/i,['fmin','fmax']],
 [/波动|输入|浮动|±|范围|vin/i,['range']],
 [/负载|轻载|满载|负荷/,['light']],
 [/容差|电感偏差|电感误差/,['tol']],
 [/峰值|峰流|限流|电流上限/,['limit']],
 [/死区|ns/i,['td']],
 [/zvs|软开关/i,['zvs']],
 [/优先/,['priority']],
 [/纹波/,['peak']],
 [/偏差上限/,['delta']],
 [/移相/,['phase']],
 [/coss|电容/i,['cp','cs']]
 ])if(!pattern.test(input))for(let k of keys)o[k]=old[k]
 if(!/mos|sic|igbt|gan|碳化硅|氮化镓|功率管/i.test(input))tech=lastSpec.tech
 let frequency=o.fmin+(o.fmax===o.fmin?'':'~'+o.fmax)+' kHz'
 fields=fields.map(([k,v])=>[k,k==='开关频率'?frequency:v])
 assume=['沿用未修改的设计约束，峰值上限 '+o.limit+' A']
 spec=[['DAB','Buck','Boost','反相 Buck-Boost','反激','正激','LLC','CLLC'][o.m],'输入 '+o.vin+' V ±'+o.range+'%','输出 '+(o.m===3?'-':'')+o.vo+' V',o.power+' W','最低负载 '+o.light+'%','电感容差 ±'+o.tol+'%','峰值电流 '+o.limit+' A',frequency,boardCore().types[tech][0]].join('，')
}
checkBounds(o,errors)

 if(errors.length){bubble('请核对　'+spec+'\n'+errors.join('\n'),'warning');facts='本次未计算，'+errors.join(' ');return}
 if(full){tech=parseDynamic(input,tech);document.getElementById('dynOptions').open=false;}lastSpec=structuredClone({o,tech,errors:[],fields,warnings,assume});brief=spec;facts='本次仿真尚未完成'
 bubble('采用规格　'+spec+'\n'+fields.map(v=>v.join(' ')).join('　')+'　'+boardCore().types[tech][0]+'\n'+assume.join(' · ')+(warnings.length?'\n'+warnings.join('\n'):''),'sim')
 if(full)bubble('比选范围　'+fmt(o.vin*(1-o.range/100))+' ～ '+fmt(o.vin*(1+o.range/100))+' V　·　'+o.light+'% ～ 100% 负载　·　电感 ±'+o.tol+'%　·　共 '+eng.conditions(o).length+' 个离散点。','sim')
 state('准备仿真…')
 let data=await simulate(o,tech,auto,full)
 facts=full?rangeReport(data):report(data,auto);done=true
 if(!direct){
 state('Qwen3.5 正在解读仿真值…')
 let reply=await ask([{role:'system',content:'你是中文电源设计助手。仅根据数据，用两句话解释变化并建议一项软件复核。以比选结论为准，若未全部通过，必须指出仍有超限。禁止声称方案稳定、安全或实物可用。本次包括扫压、阶跃及热估算。不可把估算当硬件实测。相邻周期均值变化不是纹波，不能证明已稳态。不要列出精确数字。限80字。'},{role:'user',content:brief+'\n'+facts}])
 if(/纹波仅|稳定可靠|方案稳定|安全范围|已达稳态|安全可用|可以直接|完全满足|已稳定/.test(reply))reply='还不能确认稳态与安全性。建议在画布中延长仿真，比较末段波形，再复核负载变化。';keep('assistant',reply);let top=feed.scrollTop;bubble('Qwen3.5 · 建议　'+reply);if(full){let card=feed.querySelector('.envelope:last-of-type')||feed.querySelectorAll('.envelope')[feed.querySelectorAll('.envelope').length-1];if(card)card.insertBefore(feed.lastElementChild===card?document.createTextNode(''):feed.lastElementChild,card.querySelector('details'));feed.scrollTop=top}
 }
 }catch(e){
 if(token!==serial)return
 let a=bubble((done?'仿真已保留，解读失败。':'')+e.message,'warning')
 if(!done){button(a,'重新填写',()=>{entry.value=input;entry.focus()});if(!direct)button(a,'按原文直接仿真',()=>send(input,true))}
 }finally{if(token===serial){worker?.terminate();worker=null;lock(false)}}
}
function page(chat){
 document.getElementById('pilot').classList.toggle('inChat',chat&&feed.children.length>1);q('panel').hidden=!chat;q('new').hidden=!chat;q('tag').hidden=!chat
 for(let el of document.querySelectorAll('#pilot .pbox,#pex,#pout'))el.hidden=chat
 q('chat').classList.toggle('on',chat);q('fast').classList.toggle('on',!chat)
}
q('new').onclick=()=>{stop();reset()};q('chat').onclick=()=>page(true);q('fast').onclick=()=>page(false)
q('send').onclick=()=>send(entry.value,!!aiIssue)
entry.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)send(entry.value,!!aiIssue)}}
for(let [title,text] of [['降压电源','我要做个24伏转12伏的电源，输出5安，用MOSFET'],['双向 DAB','400V 转 48V，2kW，双向 DAB，用 SiC'],['修改输出','把输出电流改为 8 A，其他条件不变，重新仿真'],['解释结果','刚才的偏差可能是什么原因？']])button(q('examples'),title,()=>{entry.value=text;entry.focus()})
if(aiIssue){
 q('chat').textContent='直接仿真';entry.setAttribute('aria-label','输入完整电源规格')
 q('send').textContent='开始仿真'
}
reset();page(!aiIssue)
})()
