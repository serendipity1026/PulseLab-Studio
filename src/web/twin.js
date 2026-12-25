const DT=(()=>{
const types=['DAB','Buck','Boost','反相 Buck-Boost','Flyback','Forward','LLC','CLLC'],fields=['t_s','vin_V','vout_V','n','f_kHz','phi_deg','pin_W','pout_W','irms_A','duty','load_ohm','temp_C']
const clip=(x,a,b)=>Math.min(b,Math.max(a,x)),sq=x=>x*x,rm=(a,k)=>Math.sqrt(a.reduce((s,x)=>s+sq(x[k]),0)/a.length)
function profile(m){
 let res=m>=6
 return {m,name:types[m]+' · 01',vin:[400,24,24,24,48,48,400,400][m],vo:96,n:[1,2,3].includes(m)?1:4,f:100,L:m===0?45:res?35:m===4?220:100,C:72,Lm:200,L2:25,C2:100,r:res?150:80,R:[10,4,20,10,4,3,10,10][m],cmd:m===0?30:res?100:40,lambda:.94,ambient:25,rt:1.4,tau:15,limit:85,amps:[14,6,8,8,7,5,9,9][m],dt:.1,alarm:10,gain:1,bias:0}
}
function baseline(p,a){
 let [t,v,o,n,f,phi,,,I,d,R]=a,m=p.m
 if(!m){let u=dab({vin:v,vout:o,n,f,phi,L:p.L},false);return {w:u.p,i:u.rms}}
 if(m>=6){let u=fha({...p,vin:v,n,f,R,r:p.r/1000},m===7);return {w:u.vo*u.vo/R,i:u.rms,vo:u.vo}}
 let down=m===1||m===5,k=m>=4?n:1,vo=down?v*d/k:m===2?v/(1-d):v*d/((1-d)*k)
 let mid=vo/R/(down?1:(1-d)*k),ripple=(down?v/k-vo:v)*1000*d/(p.L*f)
 return {vo:m===3?-vo:vo,w:vo*vo/R,i:Math.hypot(mid,ripple/Math.sqrt(12)),ccm:mid>=ripple/2}
}
function simulator(p){
 let seed=7,heat=p.ambient,cache=new Map()
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296-.5}
 function bridge(v,vo,n,f,phi,l,r){
 const h=500/f,d=h*Math.abs(phi)/180,V=vo*n,s=phi<0?-1:1
 const segments=[[d,s*v,-s*V],[h-d,v,V]]
 function at(i,u,dt){return i+(u/r-i)*(-Math.expm1(-r*dt/l))}
 let i=0
 for(let [dt,a,b] of segments)i=at(i,a-b,dt)
 i=-i/(1+Math.exp(-r*h/l))
 let pin=0,pout=0,I=0
 for(let [dt,a,b] of segments){
 for(let [x,w] of [[-.7745966692414834,5/18],[0,4/9],[.7745966692414834,5/18]]){
 let j=at(i,a-b,dt*(1+x)/2),k=dt*w/h
 pin+=a*j*k;pout+=b*j*k;I+=j*j*k
 }
 i=at(i,a-b,dt)
 }
 return [pin,pout,Math.sqrt(I)]
 }
 return function(index,cmd=p.cmd,drift=false,loss=false,spike=false){
 let {m,n,R,vin:v,vo}=p,f=m>=6?cmd:p.f,phi=m===0?cmd:0,d=m>0&&m<6?cmd/100:0,t=index*p.dt
 let r=p.r/1000*(loss?2:1),l=p.L*(drift?1.15:1),pin,pout,I
 if(!m)[pin,pout,I]=bridge(v,vo,n,f,phi,l,r)
 else if(m>=6){
 let key=[cmd,drift,loss].join()
 if(!cache.has(key)){
 let z=tank({...p,Co:p.co50||100,f,L:l,r},m===7,256)
 if(!z.ok||z.bal>.5||!Number.isFinite(z.p))throw Error('开关模型未通过周期与能量检查，请调整频率或参数。')
 cache.set(key,[z.vo,z.p+z.loss,z.p,z.rms])
 }
 ;[vo,pin,pout,I]=cache.get(key)
 }else{
 let a=baseline(p,[t,v,0,n,f,0,0,0,0,d,R])
 let down=m===1||m===5,k=m>=4?n:1,h=down?1:(1-d)*k
 vo=a.vo*(drift?.92:1)/(1+r/(R*h*h));pout=vo*vo/R
 let ripple=(down?v/k-Math.abs(vo):v)*1000*d/(p.L*f)
 I=Math.hypot(vo/R/h,ripple/Math.sqrt(12));pin=pout+r*I*I
 }
 heat+=(p.ambient+p.rt*(pin-pout)-heat)*(1-Math.exp(-p.dt/p.tau))
 let noise=.0004*Math.abs(pout)+.002
 return [t,v,vo,n,f,phi,pin+random()*noise,pout+random()*noise+(spike?Math.max(200,2*Math.abs(pout)):0),I*(1+random()*.002),d,R,heat+random()*.25]
 }
}
function engine(p){
 let theta=1,r=p.r/1000,pl=10,pr=10,T=p.ambient,prev=null,prevAlarm='',gapCount=0,skipped=0,energy=0,rows=[],events=[],count=0
 function event(t,msg){events.push({t,msg});if(events.length>2000)events.shift()}
 function ingest(raw,learn=true){
 let a=raw.slice();a[7]=raw[7]*p.gain+p.bias
 let [t,v,vo,n,f,phi,pin,out,I,d,R,temp]=a
 if(!valid(a,p)||prev&&t<=prev.t)throw Error('时间戳重复、倒序或输入超出范围')
 let dt=prev?t-prev.t:0,gap=dt>p.dt*1.6
 if(gap){gapCount+=Math.max(1,Math.round(dt/p.dt)-1);event(t,'数据间隔 '+dt.toFixed(3)+' s，跳过缺口积分')}
 let ref=baseline(p,a),base=p.m?ref.w:ref.w-.5*(p.r/1000)*ref.i**2
 let pred=p.m?ref.w*theta:ref.w*theta-.5*r*(ref.i*theta)**2,err=out-pred
 let loss=pin-out,skip=Math.abs(err)>Math.max(2,.65*Math.abs(pred))||loss< -Math.max(.5,.03*Math.abs(pin))
 let weak=Math.abs(base)<(p.m?1:100),lam=p.lambda,updated=false,ru=false
 if(!prev||gap)T=prev?T:p.ambient
 else T+=(p.ambient+p.rt*Math.max(0,prev.loss)-T)*(1-Math.exp(-dt/p.tau))
 if(prev&&!gap&&!prev.skip&&!skip)energy+=dt*(prev.out+out)/7200
 if(skip)skipped++
 if(!skip&&learn){
 if(!weak&&ref.ccm!==false){
 let scale=Math.max(1,Math.abs(ref.w)),x=ref.w/scale,y=(p.m?out:(pin+out)/2)/scale
 let k=pl*x/(lam+x*x*pl)
 theta=clip(theta+k*(y-x*theta),.3,3)
 pl=pl/(lam+x*x*pl);updated=true
 }
 if(I>=(p.m?.25:3)){
 let x=I*I/(p.m?4:50),k=pr*x/(lam+x*x*pr)
 r=clip(r+k*(loss/(p.m?4:50)-x*r),0,5);pr=pr/(lam+x*x*pr);ru=true
 }
 }
 let flags=[]
 if(skip)flags.push('功率异常，拒绝更新')
 if(I>p.amps)flags.push('电流越限')
 if((temp??T)>p.limit)flags.push(temp==null?'估温越限':'温度越限')
 if(ref.ccm===false)flags.push('超出 CCM 假设')
 if(weak)flags.push('激励不足')
 if(Math.abs(theta-1)*100>p.alarm)flags.push(p.m?'增益偏移':'传输系数偏移')
 if(r>p.r*.0015)flags.push('损耗升高')
 let status=flags.join(' · ')
 if(status!==prevAlarm){event(t,status||'恢复至监测范围');prevAlarm=status}
 let z={raw,t,pin,out,pred,base,err,be:out-base,I,vo,ip:ref.i*(p.m?Math.sqrt(theta):theta),loss:skip?0:loss,T,temp,estimate:p.m?theta:p.L/theta,res:r*1000,theta,skip,updated,ru,learn,status,gap,energy,actualLoss:loss}
 prev=z;rows.push(z);if(rows.length>50000)rows.shift();count++;return z
 }
 function stats(n=rows.length){
 let a=rows.slice(-n),online=rm(a,'err'),fixed=rm(a,'be')
 return {online,fixed,mae:a.reduce((s,z)=>s+Math.abs(z.err),0)/a.length,peak:a.reduce((s,z)=>Math.max(s,Math.abs(z.err)),0),skipped,gapCount,count,energy}
 }
 return {ingest,stats,rows,events,event}
}
function validateSplit(p,rows){
 if(rows.length<20)throw Error('至少需要 20 帧才能分段验证。')
 const e=engine(p),split=Math.floor(.7*rows.length)
 let allowed=0,updates=0
 rows.forEach(({raw,learn},i)=>{
  const use=i<split&&learn===true
  const z=e.ingest(raw,use)
  if(use)allowed++
  if(z.updated||z.ru)updates++
 })
 return {split,allowed,updates,...e.stats(rows.length-split)}
}
function valid(row,p){
 if(!Array.isArray(row)||row.length!==12||!row.slice(0,11).every(x=>Number.isFinite(x)&&Math.abs(x)<1e10))return false
 let [t,v,o,n,f,a,i,w,r,d,l,temp]=row
 return t>=0&&v>0&&v<=5000&&Math.abs(o)<=5000&&n>=.01&&n<=100&&f>=.1&&f<=5000&&Math.abs(a)<=90&&r>=0&&r<=1e5&&(temp==null||Number.isFinite(temp)&&temp>=-100&&temp<=1000)&&(p.m!==0||o>0)&&(p.m===0||l>=.01&&l<=1e6)&&(p.m===0||p.m>=6||d>0&&d<1)
}
function parseLine(s,p){
 let x=s.trim().split(',');if(x.length<9||x.slice(0,9).some(y=>!y.trim()))throw Error('缺少测量字段')
 let row=x.slice(0,9).map(Number)
 row.push(p.m>0&&p.m<6?Number(x[9]):0,x[10]?.trim()?Number(x[10]):(p.m?NaN:p.R),x[11]?.trim()?Number(x[11]):null)
 if(!valid(row,p))throw Error('数据范围错误')
 return row
}
function parseCSV(text,p,min=1,allowBare=false){
 const lines=text.trim().split(/\r?\n/)
 const cells=line=>line.split(',').map(x=>x.trim().replace(/^"([^"]*)"$/,'$1').trim())
 const head=cells(lines[0]),named=head[0]==='t_s',required=p.m?11:9
 if(!named&&!allowBare)throw Error('CSV 缺少表头，请下载样例核对。')
 if(named){
  lines.shift()
  const count=Math.min(head.length,12)
  if(count<required||head.slice(0,count).some((v,i)=>v!==fields[i])||new Set(head).size!==head.length)
   throw Error('CSV 表头或列顺序不匹配，请按样例检查功率、电流和温度列。')
 }
 if(lines.length<min||lines.length>50000)throw Error('需要 '+min+'～50000 点')
 const model=named?head.indexOf('model'):-1,learn=named?head.indexOf('learn'):-1
 let prev=-1
 return lines.map((line,j)=>{
  try{
   const a=cells(line)
   if(named&&a.length!==head.length&&!(head.length===12&&a.length===11))throw Error('数据列数与表头不一致')
   if(!named&&a.length>12)throw Error('含附加字段的记录需要表头')
   if(model>=0&&a[model]!==String(p.m))throw Error('记录拓扑不匹配，请核对当前模型')
   if(learn>=0&&!/^[01]$/.test(a[learn]))throw Error("learn 必须是 0 或 1")
   const raw=parseLine(a.slice(0,12).join(','),p)
   if(raw[0]<=prev)throw Error('时间戳重复或倒序')
   prev=raw[0]
   return {raw,learn:learn<0||a[learn]!=='0'}
  }catch(e){throw Error('第 '+(j+(named?2:1))+' 行：'+e.message)}
 })
}
return {engine,validateSplit,simulator,profile,types,fields,parseLine,parseCSV,valid}
})()



const station=(()=>{
const $=s=>document.getElementById('d'+s),types=DT.types,fmt=(n,k=2)=>n==null?'—':Number(n).toFixed(k),note=s=>$('note').textContent=s,keys=DT.fields.join(','),colors=['#e3edfc','#5ce4c5','#f8bd77']
const spec={vin:['模拟输入 V',1,1000],vo:['DAB 副边 V',1,1000],n:['匝比 Np/Ns',.1,30],f:['频率 kHz',5,500],L:['电感 μH',5,500],C:['谐振电容 nF',20,400],Lm:['励磁电感 μH',50,1200],L2:['折算 L₂ μH',5,150],C2:['折算 C₂ nF',20,500],r:['串联电阻 mΩ',1,1000],R:['负载 Ω',.5,100],cmd:['控制量',-90,200],lambda:['遗忘因子',.5,1],ambient:['环境温度 °C',-40,80],rt:['热阻 K/W',.01,50],tau:['热时间常数 s',.1,600],limit:['温度提醒 °C',1,250],amps:['电流提醒 A',.01,5000],dt:['帧间隔 s',.01,1],alarm:['系数偏移提醒 %',1,100],gain:['输出功率比例',.01,10],bias:['输出功率偏置 W',-5000,5000]}
const ctrl=m=>!m?['移相角 °',-90,90]:m>=6?['开关频率 kHz',50,200]:['占空比 %',5,m===5?49:90]
function check(p){
 if(!p||!Number.isInteger(p.m)||!types[p.m]||typeof p.name!=='string'||!p.name.trim()||p.name.length>36)throw Error('设备名称或类型不正确')
 for(let k in spec){let [n,a,b]=k==='cmd'?ctrl(p.m):spec[k];if(!Number.isFinite(p[k])||p[k]<a||p[k]>b)throw Error(n+' 范围 '+a+' ～ '+b)}
 return Object.fromEntries(Object.keys(DT.profile(p.m)).map(k=>[k,p[k]]))
}
function get(m){try{return check(JSON.parse(localStorage.getItem('dt5-'+m)))}catch{return DT.profile(m)}}
let p=get(0),run,sim,source='sim',stream=false,playing=false,active=false,legacy=false,queue=[],seq=0,auto=true,drift=false,loss=false,spike=false,cmd,bad=0,last=0,clock=0,cursor=null,ws=null,dirty=true,cache=null,origin='',archive=null,validation='',serial=null,initialized=false
let native=window.studioDesktop&&window.chrome?.webview
const send=s=>native&&native.postMessage('dt:'+s)
const names={sim:'模拟设备 · 合成数据',csv:'CSV 回放',archive:'快照回放',serial:'串口遥测',socket:'本机数据流'}
function stop(opening=false){
 if(!opening)devices.end()
 if(stream){stream=false;playing=false;send('stop')}
 if(ws){ws.onclose=ws.onmessage=ws.onerror=null;ws.close();ws=null}
 if(serial){serial.cancel().catch(()=>{});serial=null}
}
function begin(kind,config,rows=[],from=''){
 stop(kind==='serial'||kind==='socket');p=config;source=kind;document.getElementById("dcalc").hidden=p.m>0&&p.m<6;origin=from;queue=rows;seq=0;auto=true;drift=loss=spike=false;cmd=p.cmd;bad=0;cursor=null;run=DT.engine(p);sim=DT.simulator(p);playing=true;clock=0;dirty=true;validation='';$('held').textContent='';$('learn').checked=true
 $('model').value=p.m;$('identity').textContent=p.name;$('source').textContent=names[kind]+(from?' · '+from:'')
 $('inject').hidden=kind!=='sim';$('seekbox').hidden=!rows.length
 $('pause').hidden=$('restart').hidden=$('speed').hidden=kind==='serial'||kind==='socket'
 $('editor').hidden=true
 let [n,a,b]=ctrl(p.m);$('control').textContent=n;Object.assign($('command'),{min:a,max:b,value:cmd,step:.5})
 $('drift').textContent=!p.m||p.m>=6?'电感 +15%':'增益 −8%'
 $('trace').options[0].textContent=p.m?'功率倍率 · 倍':'等效电感 · μH'
 $('trace').selectedIndex=0
 if(kind==='sim')advance(Math.max(2,Math.round(4/p.dt)))
 else if(rows.length)advance(1)
 paint()
}
function advance(n){
 try{
 for(let j=0;j<n;j++){
 if(source==='sim'){
 let i=run.rows.length,t=i*p.dt
 if(i>=50000){playing=false;note('本次记录已满 50000 帧，请保存后重新实验。');break}
 if(auto){drift=t>=6&&t<24;loss=t>=15&&t<24}
 let raw=sim(i,cmd,drift,loss,spike),z=run.ingest(raw,$('learn').checked);spike=false
 z.truth=p.m?null:p.L*(drift?1.15:1);z.realR=p.r*(loss?2:1)
 }else if(seq<queue.length){
 let a=queue[seq];run.ingest(a.raw,$('learn').checked&&a.learn!==false);seq++
 if(seq>=queue.length){playing=false;break}
 }else break
 }
 }catch(e){note(e.message);playing=false}
 dirty=true
}
function jump(n){
 run=DT.engine(p);seq=0;playing=false;clock=0;advance(n);paint()
}
function repaint(t){
 if(!active||legacy)return
 if(playing&&!stream){
 clock+=t*Number($('speed').value)
 if(source==='sim'){let n=Math.floor(clock/p.dt);if(n>0){clock-=n*p.dt;advance(n)}}
 else if(queue.length){
 let end=run.rows.at(-1).t+clock,i=seq
 while(i<queue.length&&queue[i].raw[0]<=end&&i-seq<2000)i++
 if(i>seq){let v=run.rows.at(-1).t;advance(i-seq);clock-=run.rows.at(-1).t-v}
 }
 }
 if(dirty||stream)paint()
}
let tick=performance.now()
setInterval(()=>{let now=performance.now();repaint(Math.min(.5,(now-tick)/1000));tick=now},100)
function draw(id,data,lines,sel){
 let c=$(id),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight;if(w<5)return
 c.width=2*w;c.height=2*h;g.scale(2,2)
 let a=data[0].t,b=data.at(-1).t;if(a===b)b=a+.1
 let lo=Infinity,hi=-Infinity
 for(let [k] of lines)for(let row of data)if(row[k]!=null){lo=Math.min(lo,row[k]);hi=Math.max(hi,row[k])}
 let pad=Math.max((hi-lo)*.14,.002* Math.abs(hi),.005);lo-=pad;hi+=pad
 let X=t=>66+(w-89)*(t-a)/(b-a),Y=x=>14+(h-48)*(hi-x)/(hi-lo)
 function line(x,y,u,v,col){g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 g.font='12px Consolas';g.fillStyle='#94abc0'
 for(let j=0;j<=4;j++){
 let v=lo+(hi-lo)*j/4,t=a+(b-a)*j/4
 g.textAlign='right';line(66,Y(v),w-23,Y(v),'#293747');g.fillText(fmt(v,hi-lo<2?3:hi-lo<30?2:1),59,Y(v)+4,56)
 g.textAlign='center';line(X(t),14,X(t),h-34,'#263444');g.fillText(fmt(t,1),X(t),h-10,40)
 }
 g.fillText('s',32,h-10)
 for(let [k,n,col] of lines){
 g.strokeStyle=colors[col];g.lineWidth=col===1?2:1.4;g.setLineDash(col===2?[5,4]:[]);g.beginPath()
 let prev=null,min=null,max=null,bin=-1
 function emit(){if(min!=null){for(let u of min.t<max.t?[min,max]:[max,min])g.lineTo(X(u.t),Y(u[k]));min=max=null}}
 for(let row of data){
 if(row[k]==null||row.gap){emit();prev=null}
 if(row[k]==null)continue
 let px=Math.floor(X(row.t))
 if(!prev){g.moveTo(X(row.t),Y(row[k]));bin=px}
 if(px!==bin){emit();bin=px}
 if(!min||row[k]<min[k])min=row
 if(!max||row[k]>max[k])max=row
 prev=row
 }
 emit();g.stroke();g.setLineDash([]);g.lineWidth=1
 if(sel[k]!=null){g.fillStyle=colors[col];g.beginPath();g.arc(X(sel.t),Y(sel[k]),3,0,Math.PI*2);g.fill()}
 }
 line(X(sel.t),12,X(sel.t),h-34,'#c9d6e962')
 $(id==='power'?'pread':'aread').textContent=fmt(sel.t,3)+' s　'+lines.map(([k,n])=>n+' '+fmt(sel[k],3)).join('　')
}
const overlayCode=()=>{
 let trained=null
 function attach(net){
 trained={net,config:JSON.stringify(p)}
 $('trace').selectedIndex=8;graphs()
 }
 function infer(data){
 if(!trained||trained.config!==JSON.stringify(p))return false
 const {mu,std,W,V,scale}=trained.net
 for(let r of data){
 if(r.network===trained)continue
 let a=r.raw,X=[r.base,Math.abs(r.base),a[1],a[4],a[5],a[9],a[10]].map((v,i)=>Math.max(-4,Math.min(4,(v-mu[i])/std[i]))).concat(1)
 r.network=trained;r.assisted=r.base+scale*(V.at(-1)+W.reduce((s,row,i)=>s+V[i]*Math.tanh(row.reduce((w,v,k)=>w+v*X[k],0)),0))
 }
 return true
 }
 return {attach,infer}
}
const overlay=overlayCode()

function graphs(){
 if(!active||legacy||!run?.rows.length)return
 let data=run.rows.slice(-Number($('span').value)),s=data.at(-1)
 if(cursor!=null){let t=data[0].t+cursor*(s.t-data[0].t);s=data.reduce((u,v)=>Math.abs(u.t-t)<Math.abs(v.t-t)?u:v)}
 let ai=$('trace').selectedIndex===8&&overlay.infer(data);let defs=[[['truth','模拟真值',0],['estimate',p.m?'倍率':'电感',1]],[['realR','模拟真值',0],['res','损耗等效',1]],[['temp','输入温度',0],['T','模型估温',1]],[['be','固定残差',2],['err','在线残差',1]],[['I','采样',0],['ip','更新后模型',1]],[['pin','输入',0],['out','输出',1]],[['energy','累计能量',1]],[['vo','采样',0]],ai?[['out','采样',0],['base','固定',2],['assisted','AI 回算与跟踪',1]]:[['base','未加载同档案模型 · 固定基线',2]]][$('trace').selectedIndex].filter(([k])=>data.some(r=>r[k]!=null))
 $('legend').innerHTML=defs.map(([,n,c])=>'<span style="color:'+colors[c]+'">━ '+n+'</span>').join('')
 draw('power',data,[['base','固定',2],['out',source==='sim'?'模拟':'采样',0],['pred','预测',1]],s);draw('aux',data,defs,s)
}
function lines(items){return items.map(([n,v])=>'<div class=dline>'+n+'<strong>'+v+'</strong></div>').join('')}
let checkedFrame=null
function paint(){
 if(checkedFrame&&run?.rows.at(-1)!==checkedFrame){checkedFrame=null;validation='';$('held').textContent=''}
 if(!active||legacy||!run)return
 designStatus();dirty=false;let a=run.rows.at(-1),s=run.stats(),age=(performance.now()-last)/1000,stale=stream&&age>Math.max(1,3*p.dt)
 $('pause').textContent=playing?'暂停':queue.length&&seq>=queue.length?'重播':'继续'
 $('time').textContent=(stream?!a?'等待首帧':stale?'等待数据':'接收中':playing?'运行中':'已暂停')+'　'+fmt(a?.t??0)+' s　/　'+s.count+' 帧'
 $('obs').textContent=source==='sim'?'━ 模拟采样':'━ 输入采样'
 $('seek').max=queue.length||1;$('seek').min=1;$('seek').value=seq;$('seektext').textContent=seq+' / '+queue.length+' 帧'
 $('val').textContent=cmd;$('plan').textContent=auto?'自动实验 · 6 s '+$('drift').textContent+'，15 s 电阻翻倍，24 s 恢复。':'手动实验 · 已取消后续自动扰动。'
 for(let k of ['export','report','save','validate','events'])$(k).disabled=!a
 $('health').className='dtag'+(!a||stale||bad||s.gapCount||s.skipped?' warn':'')
 $('health').textContent=!a?'暂无数据':stale?'数据超时':bad||s.gapCount||s.skipped?'待复核':'连续'
 $('quality').innerHTML=lines([['无效帧 / 估计丢帧',bad+' / '+s.gapCount],['拒绝更新',s.skipped+' 帧'],['输出能量',fmt(s.energy,4)+' Wh'],...(stream?[['距最后有效帧',a?fmt(age,1)+' s':'—']]:[])])
 if(!a){for(let k of ['meters','state','score','log','legend','pread','aread'])$(k).textContent='';for(let k of ['power','aux'])$(k).width=1;return}
 $('meters').innerHTML=[[source==='sim'?'模拟输出功率':'输入记录 · 输出功率',a.out,'W','预测 '+fmt(a.pred)+' W'],[p.m?'输出功率倍率':'等效电感',a.estimate,p.m?'倍':'μH',a.truth?'模拟真值 '+fmt(a.truth)+' μH':'残差 '+fmt(a.err)+' W'],['损耗等效电阻',a.res,'mΩ','端口功率差 '+fmt(a.actualLoss)+' W'],['模型估温',a.T,'°C',a.temp==null?'无测温通道':'输入温度 '+fmt(a.temp)+' °C']].map(([n,v,u,sub])=>'<div class=dbox><small>'+n+'</small><div class=display>'+fmt(v,u==='倍'?4:2)+' <span>'+u+'</span></div><small>'+sub+'</small></div>').join('')
 $('state').textContent=a.status||(!a.learn?'参数已冻结':!a.updated?'主参数未更新':'主参数跟踪中')+(a.ru?'':' · 电阻保持')
 $('score').innerHTML=lines([['全程固定 RMSE',fmt(s.fixed)+' W'],['全程在线 RMSE',fmt(s.online)+' W'],['平均绝对误差',fmt(s.mae)+' W']])
 $('log').innerHTML=run.events.slice(-40).reverse().map(v=>'<button data-time="'+v.t+'"><time>'+fmt(v.t,3)+' s</time>'+v.msg+'</button>').join('')||'<p>暂无越限或数据中断。</p>'
 graphs()
}
$('log').onclick=e=>{
 let node=e.target.closest('button');if(!node)return
 let t=+node.dataset.time
 if(!stream)playing=false
 $('span').value=50000;let r=run.rows;cursor=(t-r[0].t)/(r.at(-1).t-r[0].t||1);paint()
}
for(let k of ['power','aux']){
 $(k).onpointermove=e=>{cursor=Math.min(1,Math.max(0,(e.offsetX-66)/(e.target.clientWidth-89)));graphs()}
 $(k).onpointerleave=()=>{cursor=null;graphs()}
}
$('span').onchange=$('trace').onchange=graphs
window.addEventListener('resize',graphs)
$('pause').onclick=()=>{if(seq&&seq===queue.length)jump(1);playing=!playing;paint()}
$('restart').onclick=()=>begin(source,p,queue,origin)
$('seek').oninput=()=>jump(+$('seek').value)
$('end').onclick=()=>jump(queue.length)
$('trial').onclick=()=>{begin('sim',p);advance(Math.round(30/p.dt)-run.rows.length);playing=false;$('span').value=50000;paint()}
$('demo').onclick=()=>{note('');begin('sim',p)}
$('model').replaceChildren(...types.map((v,i)=>new Option(v,i)))
$('model').onchange=()=>{note('');begin('sim',get(+$('model').value))}
function action(){auto=false;if(!playing)advance(1);paint()}
$('command').oninput=()=>{cmd=+$('command').value;action()}
$('drift').onclick=()=>{drift=true;action()}
$('loss').onclick=()=>{loss=true;action()}
$('spike').onclick=()=>{spike=true;action()}
$('reset').onclick=()=>{drift=loss=spike=false;cmd=p.cmd;$('command').value=cmd;action()}
function fill(v){
 $('titleName').value=v.name
 let h=['vin',...(!v.m?['vo']:['R']),...(!v.m||v.m>=4?['n']:[]),...v.m<6?['f']:[],'cmd','L','r',...v.m>=6?['C','Lm',...v.m===7?['L2','C2']:[]]:[],'ambient','rt','tau','limit','amps','lambda','alarm','dt','gain','bias']
 $('profileFields').innerHTML=h.map(k=>{let [label,min,max]=k==='cmd'?ctrl(v.m):spec[k];return '<label>'+label+'<input type=number data-key="'+k+'" value="'+v[k]+'" min="'+min+'" max="'+max+'" step=any required></label>'}).join('')
 $('same').hidden=!!v.m&&v.m<6
}
$('config').onclick=()=>{fill(p);$('editor').hidden=false;$('editor').open=!$('editor').open}
$('defaults').onclick=()=>fill(DT.profile(p.m))
$('same').onclick=()=>{
 let a=saved[p.m===0?0:p.m-5],v={...p}
 for(let k of ['vin','n','L','R','C','L2','C2','Lm'])if(k in a)v[k]=a[k]
 if(!p.m){v.vo=a.vout;v.f=a.f;v.cmd=a.phi}else{v.cmd=a.f;v.r=a.r*1000}
 fill(v)
}
$('apply').onclick=()=>{
 try{
 let v={...p,name:$('titleName').value.trim()}
 for(let i of $('profileFields').querySelectorAll('input'))v[i.dataset.key]=i.valueAsNumber
 v=check(v);DT.simulator(v)(0);localStorage.setItem('dt5-'+v.m,JSON.stringify(v));begin('sim',v);note('已保存设备档案。')
 }catch(e){note(e.message)}
}
$('transfer').onclick=()=>{
 try{
 let a=run.rows.at(-1);if(!a||a.skip)throw Error('请先选择有效的工作点。')
 let m=p.m===0?0:p.m-5,raw=a.raw
 let v=m===0?{vin:raw[1],vout:raw[2],n:raw[3],f:raw[4],phi:raw[5],L:a.estimate}:{...saved[m],vin:raw[1],n:raw[3],L:p.L,C:p.C,Lm:p.Lm,r:p.r/1000,f:raw[4],R:raw[10],...m===2?{L2:p.L2,C2:p.C2}:{}}
 for(let k of Object.keys(configs[m]))if(!Number.isFinite(v[k])||v[k]<fields[k][3]||v[k]>fields[k][4])throw Error('当前参数超出仿真台范围：'+k)
 if(stream&&!confirm('切换至仿真台会断开实时数据连接，继续吗？'))return
 saved[m]=v;choose(m);window.scrollTo(0,0)
 document.getElementById('notice').textContent='来自孪生记录 '+fmt(a.t,3)+' s · '+(m===0?'使用估计电感，理想无损模型。':'使用档案谐振网络和输入工况，未套用拟合倍率。')
 }catch(e){note(e.message)}
}



function validate(){
 if(run.rows.length<20){note('至少需要 20 帧才能分段验证。');return ''}
 const n=run.rows.length,s=DT.validateSplit(p,run.rows),k=s.split
 checkedFrame=run.rows.at(-1)
 validation='前 '+k+' 帧中允许学习 '+s.allowed+' 帧，实际更新 '+s.updates+' 帧。后 '+(n-k)+' 帧冻结。验证集 RMSE：固定 '+fmt(s.fixed)+' W，回放 '+fmt(s.online)+' W。'+(!s.updates?'没有更新参数，不能据此判断校准效果。':s.online>s.fixed?'此时段校准后误差更大，建议检查工况变化。':'此时段校准未增大误差。')
 $('held').textContent=validation
 return validation
}
$('validate').onclick=()=>{if(!stream)playing=false;validate();paint()}
function file(ext,s){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download=types[p.m]+'_'+Date.now()+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
$('template').onclick=()=>{try{
 let f=DT.simulator(p);file('_synthetic.csv',keys+',model\n'+Array.from({length:300},(_,i)=>[...f(i,p.cmd,i>=60&&i<240,i>=150&&i<240),p.m].join(',')).join('\n'))
}catch(e){note(e.message)}}
$('export').onclick=()=>file('_'+source+'.csv',keys+',prediction_W,baseline_W,residual_W,'+(p.m?'power_ratio':'L_uH')+',R_mohm,thermal_C,rejected,learn,model,origin\n'+run.rows.map(a=>csvRow51([...a.raw,a.pred,a.base,a.err,a.estimate,a.res,a.T,+a.skip,+a.learn,p.m,source])).join('\n'))
$('events').onclick=()=>file('_events.csv','\uFEFFt_s,event\n'+run.events.map(a=>csvRow51([a.t,a.msg])).join('\n'))
$('report').onclick=()=>{
 let s=run.stats(),a=run.rows.at(-1)
 file('_report.txt',['PulseLab Studio 44.0 · 数字孪生实验报告',new Date().toLocaleString(),p.name+' / '+types[p.m],names[source]+' '+origin,'记录时间 '+fmt(run.rows[0].t,3)+' 至 '+fmt(a.t,3)+' s','累计有效输入 '+s.count+' 帧，当前窗口 '+run.rows.length+' 帧，格式拒收 '+bad+' 帧，间隔推算缺帧 '+s.gapCount+' 帧，跳过异常 '+s.skipped+' 帧','固定 RMSE '+fmt(s.fixed)+' W，在线 RMSE '+fmt(s.online)+' W，MAE '+fmt(s.mae)+' W，最大绝对偏差 '+fmt(s.peak)+' W','累计能量 '+fmt(s.energy,5)+' Wh，末帧模型估温 '+fmt(a.T)+' °C',(p.m?'功率倍率 '+fmt(a.estimate,5):'等效电感 '+fmt(a.estimate)+' μH')+'，损耗等效电阻 '+fmt(a.res)+' mΩ',run.rows.length>=20?validate():'不足 20 帧，未做独立时段验证。','仅为监测记录。功率倍率不唯一对应器件参数，模拟数据不证明实物精度。','设备档案',JSON.stringify(p,null,2),'事件记录（最近 2000 条）',...run.events.map(a=>fmt(a.t,4)+' s '+a.msg)].join('\r\n'))
}
function store(mode,fn){
 return new Promise((ok,fail)=>{
 let r=indexedDB.open('PulseLabTwin5',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'id'})
 r.onerror=()=>fail(r.error)
 r.onsuccess=()=>{let db=r.result,tx=db.transaction('records',mode),request=fn(tx.objectStore('records'));tx.oncomplete=()=>{db.close();ok(request.result)};tx.onabort=()=>fail(tx.error)}
 })
}
function pack(){return {version:5,profile:p,from:source==='archive'?origin:names[source]+(origin?' '+origin:''),rows:run.rows.map(x=>({raw:x.raw,learn:x.learn}))}}
async function refresh(){
 try{
 let ids=await store('readonly',s=>s.getAllKeys())
 $('archives').replaceChildren(...(ids.length?ids.reverse().map(id=>new Option(id)):[new Option('暂无本地快照')]))
 $('load').disabled=$('delete').disabled=!ids.length
 }catch{note('本机快照不可用，可导出 JSON。')}
}
$('save').onclick=async()=>{
 try{
 let id=new Date().toISOString()+' '+p.name+' '+run.rows.length+'帧'
 await store('readwrite',s=>s.put({...pack(),id}));await refresh();note('快照已保存，右侧历史快照可重播。')
 }catch(e){note('本地保存失败，请导出 JSON。')}
}
$('bundle').onclick=()=>run.rows.length?file('_session.json',JSON.stringify(pack())):note('暂无有效记录。')
$('delete').onclick=async()=>{if(confirm('删除选中的本地快照？')){await store('readwrite',s=>s.delete($('archives').value));refresh()}}
function load(v){
 let cfg=check(v.profile)
 if(v.version!==5||typeof v.from!=='string'||!Array.isArray(v.rows)||!v.rows.length||v.rows.length>50000||!v.rows.every((a,i)=>DT.valid(a.raw,cfg)&&(!i||a.raw[0]>v.rows[i-1].raw[0])&&typeof a.learn==='boolean'))throw Error('档案格式或帧顺序无效')
 begin('archive',cfg,v.rows,v.from.slice(0,70))
}
$('load').onclick=async()=>{try{load(await store('readonly',s=>s.get($('archives').value)));note('已载入快照。')}catch(e){note(e.message)}}
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 let f=e.target.files[0];e.target.value='';if(!f)return
 try{
 if(f.size>40e6)throw Error('文件不得超过 40 MB')
 const selected=p,s=(await f.text()).trim()
 if(p!==selected)throw Error('设备档案已切换，请重新导入。')
 if(s.startsWith('{'))load(JSON.parse(s))
 else{
 let arr=DT.parseCSV(s,p)
 begin('csv',p,arr,f.name)
 }
 note('已载入 '+queue.length+' 帧。')
 }catch(e){note(e.message)}
}
const devices=createDeviceManager({$,native,send,visible:()=>active&&!legacy,profile:()=>p,note,download:file,pause:()=>{playing=false;paint()},disconnect:msg=>{stop();note(msg);paint()}})
function receive(text){
 const first=!run.rows.length
 for(let s of text.split(/[\r\n]+/)){
 if(!s.trim()||s.startsWith('t_s,'))continue
 let line
 try{line=devices.consume(s)}catch{bad++;continue}
 if(line===null)continue
 try{let parsed=DT.parseLine(line,p);if(!acceptDesignFrame(parsed)){bad++;continue}run.ingest(parsed,$('learn').checked);last=performance.now()}catch{bad++;devices.invalid()}
 }
 if(first&&run.rows.length)note(names[source]+'已收到有效帧。请核对数值、单位和方向。')
 dirty=true
}
function live(kind){
 stream=false;begin(kind,p);stream=true;last=performance.now();devices.opened(kind);paint();note('连接已打开，等待有效帧。请确认设备主动发送数据。')
}
$('io').onclick=()=>{$('ports').hidden=false;$('ports').open=!$('ports').open;devices.scan()}
$('format').textContent=keys
$('rescan').onclick=devices.scan
$('disconnect').onclick=()=>{stop();note('已断开，保留最后一次接收记录。');paint()}
if(native){
 native.addEventListener('message',e=>{
 let msg=e.data;if(typeof msg!=='string'||!msg.startsWith('dt:'))return
 if(msg.startsWith('dt:devices:'))devices.list(JSON.parse(msg.slice(11)))
 else if(msg.startsWith('dt:ports:')){
 devices.list({ports:msg.slice(9).split(',').filter(Boolean),devices:[]})
 }else if(msg==='dt:open'){if(active&&!legacy&&devices.pending())live('serial');else send('stop')}
 else if(msg.startsWith('dt:row:')&&source==='serial'&&stream)receive(msg.slice(7))
 else if(msg.startsWith('dt:err:')){stop();note(msg.slice(7));paint()}
 })
}else{$('rescan').hidden=$('portlist').hidden=true}
$('serial').onclick=async()=>{
 if(native){
 if(!$('portlist').value)return note('未检测到可用串口。')
 stop();playing=false;paint();note('正在连接 '+$('portlist').value+'…');devices.open();return
 }
 if($('protocol').value==='rtu')return note('二进制 Modbus RTU 请使用桌面版。')
 if(!navigator.serial)return note('浏览器不支持 Web Serial。请使用桌面版。')
 let dev,rd
 try{
 dev=await navigator.serial.requestPort();await dev.open({baudRate:+$('baud').value})
 if(!active||legacy)return
 live('serial');serial=rd=dev.readable.getReader()
 let buf='',decoder=new TextDecoder()
 while(serial===rd){
 let {done,value}=await rd.read();if(done||rd!==serial)break
 buf+=decoder.decode(value,{stream:true}).replaceAll('\r','\n');let i=buf.lastIndexOf('\n')
 if(i>=0){receive(buf.slice(0,i));buf=buf.slice(i+1)}
 if(buf.length>4096){buf='';bad++}
 }
 }catch(e){note(e.message)}
 finally{if(rd&&serial===rd){serial=null;stream=playing=false;devices.end();note('串口中断');paint()}rd?.releaseLock();try{await dev?.close()}catch{}}
}
$('socket').onclick=()=>{
 try{
 let u=new URL($('url').value)
 if(!['ws:','wss:'].includes(u.protocol)||!['127.0.0.1','localhost'].includes(u.hostname)||u.username||u.password||u.href.includes('#'))throw Error('仅支持本机 ws 或 wss 地址，请使用 127.0.0.1 或 localhost，无账号、密码或片段。')
 stop();playing=false;paint();let socket=ws=new WebSocket(u);note('正在连接本机…')
 socket.onopen=()=>{if(ws!==socket)return;ws=null;live('socket');ws=socket}
 socket.onmessage=e=>{if(ws===socket&&typeof e.data==='string'&&e.data.length<100000)receive(e.data);else bad++}
 socket.onclose=()=>{if(ws===socket){stop();note('本机数据流已断开，检查服务和端口。');paint()}}
 socket.onerror=()=>{if(ws===socket){stop();note('连接失败，请检查本机数据服务、端口和证书。');paint()}}
 }catch(e){note(e.message)}
}
let designTag=null
function verifyDesign(v){check(v);DT.simulator(v)(0)}
function applyDesign(v,o){
 verifyDesign(v);begin('sim',v)
 designTag={p:JSON.stringify(v),o}
 auto=false;playing=false;run=DT.engine(v);seq=0
 advance(Math.max(2,Math.round(4/v.dt)));playing=true;paint()
 note('已载入自动设计工作点，当前为模拟数据，未接入设备。连接后按每帧遥测更新孪生参数。')
}
function designStatus(){
 let box=document.getElementById('designTrack')
 if(!designTag||designTag.p!==JSON.stringify(p)){box.hidden=true;return}
 box.hidden=false
 let rows=run.rows.slice(-100),lastRow=rows.at(-1)
 let label=source==='sim'?'模拟校正':stream?'外部数据校正':source==='serial'||source==='socket'?'外部数据已断开':'回放校正'
 let valid=rows.filter(a=>a.updated)
 let drift=lastRow?(p.m?lastRow.estimate-1:lastRow.estimate/p.L-1)*100:0
 document.getElementById('designStatus').textContent=label+'　·　最近 '+rows.length+' 帧更新 '+valid.length+' 次　·　'+(p.m?'功率倍率':'电感')+'偏移 '+fmt(drift)+'%'
 document.getElementById('designHealth').textContent=lastRow?'固定 RMSE '+fmt(run.stats(100).fixed)+' W　→　在线 RMSE '+fmt(run.stats(100).online)+' W　·　'+(valid.length?'保留标称设计作对照':'等待有效激励'):'等待有效数据'
}
function acceptDesignFrame(row){
 if(!designTag||designTag.p!==JSON.stringify(p))return true
 if(Math.abs(row[3]/p.n-1)>.01){
 note('遥测匝比与设计相差超过 1%，已拒收该帧。请先核对设备和档案。');return false
 }
 return true
}

function choosePage(old){
 legacy=old;$('main').classList.toggle('active',!old);$('old').classList.toggle('active',old)
 $('t').hidden=old;document.getElementById('twin').hidden=!old
 if(old){playing=false;stop();twin.show()}
 else{twin.hide();if(!initialized){initialized=true;begin('sim',p);refresh()}else paint()}
}
$('old').onclick=()=>choosePage(true);$('main').onclick=()=>choosePage(false)
return {show(){active=true;$('stationnav').hidden=false;choosePage(false);window.scrollTo(0,0)},hide(){active=false;playing=false;stop();$('stationnav').hidden=$('t').hidden=true},get run(){return run},get profile(){return p},verifyDesign,applyDesign,attach:overlay.attach}
})()


;
const Lab=(()=>{
const {abs,exp,sqrt,PI,cos,sin,max,min,hypot}=Math,cl=(v,l,h)=>min(h,max(l,v)),sq=v=>v*v,mean=a=>a.reduce((s,v)=>s+v,0)/a.length,rm=a=>sqrt(mean(a.map(sq))),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((s,v)=>s+v,0)
function rng(s=42){return ()=>((s=(1664525*s+1013904223)>>>0)/4294967296)}
const output=(metrics,head,rows,plots,detail,extra={})=>({metrics,head,rows,plots,detail,...extra})
function dataset(n=800){
 let p=DT.profile(0),sim=DT.simulator(p),e=DT.engine(p)
 for(let i=0;i<n;i++){
 let a=sim(i,30+19*sin(i*.044)+8*sin(i*.13))
 a[7]-=.000009*a[7]**2+7*sin(a[5]*.18)
 e.ingest(a)
 }
 return e.rows
}
function neural(o,input){
 let data=input||dataset(),n=min(data.length,4000)
 if(n<50)throw Error('请先采集至少 50 帧，或选择内置样例。')
 data=data.slice(-n)
 let split=Math.floor(n*.7),random=rng(73)
 let X=data.map(({raw:a,base})=>[base,abs(base),a[1],a[4],a[5],a[9],a[10]]),Y=data.map(z=>z.out-z.base)
 const mu=seq(7,k=>mean(X.slice(0,split).map(x=>x[k]))),std=mu.map((v,k)=>max(1e-5,rm(X.slice(0,split).map(x=>x[k]-v))))
 X=X.map(x=>x.map((v,k)=>cl((v-mu[k])/std[k],-4,4)).concat(1))
 let scale=max(1e-6,rm(Y.slice(0,split))),h=o.hidden,W=seq(h,()=>seq(8,()=>random()-.5)),V=seq(h+1,()=>random()*.2-.1)
 function predict(x){
 let a=seq(h,j=>{let z=0;for(let k=0;k<8;k++)z+=W[j][k]*x[k];return Math.tanh(z)})
 let y=V[h];for(let j=0;j<h;j++)y+=V[j]*a[j]
 return [y,a]
 }
 for(let epoch=0;epoch<o.epochs;epoch++){
 let rate=o.rate/(1+epoch/o.epochs)
 for(let t=0;t<split;t++){
 let i=Math.floor(random()*split),x=X[i],[y,a]=predict(x),err=cl(y-Y[i]/scale,-3,3)
 for(let j=0;j<h;j++){let d=rate*err*V[j]*(1-a[j]*a[j]);for(let k=0;k<8;k++)W[j][k]-=d*x[k];V[j]-=rate*err*a[j]}V[h]-=rate*err
 }}
 let rows=data.map((z,i)=>{let val=z.base+predict(X[i])[0]*scale;return [z.t,z.out,z.base,val,z.out-z.base,z.out-val,i<split?0:1]})
 let test=rows.slice(split),a=rm(test.map(v=>v[4])),b=rm(test.map(v=>v[5]))
 return output([['物理模型 RMSE',a,'W'],['补偿后 RMSE',b,'W'],['验证样本',test.length,'帧'],['训练 RMSE',rm(rows.slice(0,split).map(v=>v[5])),'W']],['时间 s','采样 W','物理模型 W','神经补偿 W','原残差 W','补偿残差 W','验证段'],rows,[[1,2,3],[4,5]],(b<a?'验证段误差降低。':'验证段没有改善，请保留物理基线。')+' 前 70% 的数据用于归一化、训练和误差缩放，后 30% 按时间留出。单隐层 tanh 网络只使用当前工况和固定基线，不读取当前目标功率。'+(input?'采用孪生工作台最近记录。':'内置 DAB 扫角样例额外叠加了已知非线性偏差，仅演示拟合。'),{model:{W,V,mu,std,scale,features:['base','abs(base)','vin','f','phi','duty','R'],clip:4,activation:'tanh'},cut:split})
}
const classes=['标称','等效电感上升','损耗上升','功率采样尖峰','电流测量偏置']
function diagnostic(o,input){
 const p=DT.profile(0),rnd=rng(88),sim=DT.simulator(p)
 function features(a,profile){
 let v=a.map(r=>{
 let b=dab({vin:r[1],vout:r[2],n:r[3],f:r[4],phi:r[5],L:profile.L},false)
 return [(r[7]-b.p+.5*profile.r*.001*b.rms**2)/max(100,abs(b.p)),(r[6]-r[7])/max(.25,r[8]**2)/(profile.r*.001)-1,r[8]/max(.01,b.rms)-1]
 })
 let err=v.map(x=>x[0]),loss=v.map(x=>cl(x[1],-4,4))
 return [mean(err),rm(err),max(...err.map(abs)),mean(loss),rm(loss.map(x=>x-mean(loss))),mean(v.map(x=>x[2]))]
 }
 function make(c){
 let angle=15+40*rnd(),offset=rnd()*4000,amp=.6+.8*rnd(),hit=Math.floor(rnd()*24)
 let a=seq(24,i=>{
 let r=sim(i+offset,angle+3*sin(i/6),c===1,c===2)
 if(c===3&&i===hit)r[7]+=amp*800
 if(c===4)r[8]*=1+.12*amp
 r[7]+=(rnd()-.5)*o.noise;r[6]+=(rnd()-.5)*o.noise
 return r})
 return [features(a,p),c]
 }
 let train=seq(250,i=>make(i%5)),test=seq(100,i=>make(i%5))
 let avg=seq(6,k=>mean(train.map(x=>x[0][k]))),s=avg.map((v,k)=>max(.00001,rm(train.map(x=>x[0][k]-v))))
 function classify(x){
 let d=train.map(([v,c])=>[sum(v.map((u,k)=>sq((x[k]-u)/s[k]))),c]).sort((a,b)=>a[0]-b[0]).slice(0,o.k)
 let count=classes.map((_,j)=>d.filter(v=>v[1]===j).length)
 return [count.indexOf(max(...count)),100*max(...count)/o.k,sqrt(d[0][0])]
 }
 let conf=classes.map(()=>classes.map(()=>0))
 let rows=test.map(([x,c],i)=>{let [y,v]=classify(x);conf[c][y]++;return [i,c,y,v,...x]})
 let f=input?features(input.rows.slice(-24).map(z=>z.raw),input.profile):make(o.fault)[0]
 let [y,v,d]=classify(f),accuracy=sum(conf.map((a,i)=>a[i]))
 let weak=input&&input.rows.slice(-24).some(x=>abs(x.raw[5])<8)
 return output([['窗口判断',weak||d>3||v<60?'超出样本范围':classes[y],''],['邻居票数占比',v,'%'],['合成测试准确率',accuracy,'%'],['窗口残差 RMS',100*f[1],'%']],['测试窗','注入编号','分类编号','投票 %','残差均值','残差 RMS','峰值','损耗均值','损耗波动','电流偏差'],rows,[[1,2],[3]],'DAB 专用。用 250 个合成窗口训练 k 近邻分类器，另取 100 个窗口测试。每窗 24 帧，提取 6 个特征。'+(input?'判断采用工作台最近 24 帧原始采样。':'判断用独立合成窗口。')+'票数占比不是故障概率，混淆矩阵按真实类别分行、预测类别分列，不能用于实物定因。',{table:[['类别',...classes.map((_,i)=>i)],...conf.map((r,i)=>[i+' '+classes[i],...r])],model:{classes,avg,s,train,k:o.k,features:f}})
}
function life(o){
 let D=o.used/100,rows=[],end=null,first=null
 const temp=d=>o.ambient+o.thermal*o.ripple**2*o.esr*.001*(1+o.growth*d)
 if(temp(1)>160||temp(D)<-30)throw Error('温度超出此经验模型的演示范围，请检查参数。')
 let t=0
 for(let j=0;j<=500;j++){
 let T=temp(D),l=o.life*2**((o.rated-T)/10)
 if(j===0)first=l
 rows.push([t,D*100,T,o.esr*(1+o.growth*D),l])
 if(j<500){let h=(1-o.used/100)/500;t+=h*l;D+=h}
 }
 end=t
 return output([['估算剩余时间',end,'h'],['当前热点',temp(o.used/100),'°C'],['初始等效寿命',first,'h'],['阈值 ESR',o.esr*(1+o.growth),'mΩ']],['后续运行 h','已消耗 %','热点 °C','ESR mΩ','局部寿命 h'],rows,[[1],[2],[3]],'铝电解电容示例。热点 = 环境温度 + 热阻 × 纹波电流² × ESR。假定温度降低 10°C 寿命加倍，ESR 随累计损伤线性增长，逐段累计到 100%。初始损伤由用户给定，未从遥测自动识别。未考虑电压加速、寿命上限或具体厂商曲线，不能当作实际更换日期。')
}
function edge(q){
 let {vin,vout,n,L,f,phi,cp,cs,td,zero}=q
 let d=abs(phi)/180,h=500/f,V=n*vout
 let i0=-h*(vin-V+2*d*V)/(2*L),i1=h*(V-vin+2*d*vin)/(2*L)
 let ap=-i0,as=n*i1,mp=ap*td-2*cp*vin/1000,ms=as*td-2*cs*vout/1000
 return {mp,ms,ap,as,primary:mp>=0,secondary:ms>=0,zp:abs(ap)<=zero,zs:abs(as)<=zero}
}
function soft(o){
 let e=edge(o),z=dab(o,false)
 let rows=seq(361,i=>{let q={...o,phi:i/2-90},u=edge(q),v=dab(q,false);return [q.phi,u.mp,u.ms,u.ap,u.as,v.p,v.rms,+u.primary,+u.secondary,+u.zp,+u.zs]})
 return output([['原边电荷裕量',e.mp,'nC'],['副边电荷裕量',e.ms,'nC'],['双侧 ZVS 候选',e.primary&&e.secondary?'满足':'不满足',''],['当前功率',z.p,'W']],['移相 °','原边裕量 nC','副边裕量 nC','原边换流 A','副边换流 A','传输 W','原边 RMS A','原边 ZVS','副边 ZVS','原边 ZCS','副边 ZCS'],rows,[[1,2],[3,4],[5]],'SPS 方波半周对称，电流符号按有利于换流取正。每个桥臂按 I·td − 2 Coss·V 估算电荷裕量。ZCS 以换流电流绝对值阈值筛选。恒定等效电容和死区电流近似，未求解非线性谐振过程。正反向在理想对称模型下裕量相同。',{table:[['桥侧','换流电流 A','ZVS 初筛','ZCS 初筛'],['原边',e.ap,e.primary?'满足':'不足',e.zp?'接近零':'否'],['副边',e.as,e.secondary?'满足':'不足',e.zs?'接近零':'否']]})
}
function thermal(o){
 let z=dab(o,false),u=edge(o),i=z.rms
 let B=o.vin/(4*o.f*1000*o.turns*o.area*1e-6),core=o.coreRef*(o.f/100)**o.alpha*(B/.1)**o.beta
 let sw=4*o.f*1e-9*(o.cp*o.vin**2*(u.primary?0:1)+o.cs*o.vout**2*(u.secondary?0:1))
 let T=o.ambient,H=T,rows=[]
 if(B>1||core>1e4)throw Error('磁通或铁损超出演示范围，请增大匝数、频率或磁芯面积。')
 for(let j=0;j<=500;j++){
 let cu=i*i*.001*o.copper*(1+.00393*(H-25)),cond=i*i*.001*o.ron*(1+.004*(T-25)),p=cu+cond+sw+core,step=o.duration/500
 if(max(T,H)>300)throw Error('热模型超出 300°C 数值范围，当前工况不能外推。')
 rows.push([j*step,T,H,cu,cond,sw,core,p])
 let cross=(T-H)/o.couple,m=max(1,Math.ceil(step*10))
 for(let k=0;k<m;k++){
 cross=(T-H)/o.couple
 let a=cond+sw-(T-o.ambient)/o.rt-cross,b=cu+core-(H-o.ambient)/o.rm+cross
 T+=step/m*a/o.ct;H+=step/m*b/o.cm
 }
 }
 let r=rows.at(-1)
 return output([['磁通密度峰值',1000*B,'mT'],['器件节点',r[1],'°C'],['磁件节点',r[2],'°C'],['总估算损耗',r[7],'W']],['时间 s','器件节点 °C','磁件节点 °C','绕组 W','导通 W','电容开关 W','磁芯 W','总损耗 W'],rows,[[1,2],[3,4,5,6,7]],(B*1000>=o.blim?'已超过设定磁通阈值，线性结果需复核。':'')+'方波磁通上界 B = Vin / (4fNAe)，假定原边全电压施加于绕组。归一化 Steinmetz 幂律按整只磁芯参考铁损缩放。导通及铜阻随温度反馈，电容损耗按 ZVS 初筛计入，两热节点相互耦合。没有磁场有限元、饱和反馈或实测器件标定。')
}


function optimize(o){
 let random=rng(26),N=32,archive=[],history=[]
 if(o.low>=o.high||o.lmin>=o.lmax)throw Error('搜索上限必须大于下限。')
 if(o.target===0)throw Error('请给定非零目标功率。')
 let maxFL=o.vin*o.n*o.vout*1000/(8*abs(o.target))
 if(o.low*o.lmin>maxFL)throw Error('整个搜索区间都达不到目标功率，请降低功率或调整边界。')
 function evalX(x){
 let L=o.lmin+x[0]*(o.lmax-o.lmin),f=o.low+x[1]*(o.high-o.low),pmax=o.vin*o.n*o.vout*1000/(8*f*L)
 let phi=Math.sign(o.target)*90*(1-sqrt(max(0,1-abs(o.target)/pmax))),q={...o,L,f,phi},z=dab(q,false),e=edge(q)
 let penalty=max(0,abs(o.target)/pmax-1)*1000+(max(0,-e.mp)+max(0,-e.ms))*.05
 let cost=o.weight*z.rms/10+(1-o.weight)*100/f+penalty
 return {x,L,f,phi,z,e,cost,v:[z.rms,100/f],penalty}
 }
 function cmp(a,b){if(a.penalty!==b.penalty)return a.penalty<b.penalty;return a.v.every((x,k)=>x<=b.v[k])&&a.v.some((x,k)=>x<b.v[k])}
 function sortFront(a){
 let rest=a.slice(),r=0,ans=[]
 while(rest.length){
 let front=rest.filter(x=>!rest.some(y=>cmp(y,x)))
 for(let x of front){x.rank=r;x.space=0}
 for(let k of [0,1]){
 front.sort((a,b)=>a.v[k]-b.v[k])
 front[0].space=front.at(-1).space=Infinity
 for(let i=1;i<front.length-1;i++)front[i].space+=(front[i+1].v[k]-front[i-1].v[k])/(front.at(-1).v[k]-front[0].v[k]||1)
 }
 front.sort((a,b)=>b.space-a.space);ans.push(...front);rest=rest.filter(x=>x.rank!==r||!front.includes(x));r++
 }
 return ans
 }
 let pop=seq(N,i=>evalX(i===0?[0,0]:[random(),random()])),personal=pop.slice(),speed=seq(N,()=>[0,0]),best=pop[0]
 let ordered=(a,b)=>a.cost-b.cost
 for(let g=0;g<=o.gen;g++){
 let winner=pop.slice().sort(ordered)[0];if(winner.cost<best.cost)best=winner
 history.push([g,best.cost,best.z.rms,best.f,best.L,best.phi])
 if(g===o.gen)break
 if(o.algo===0){
 pop=pop.map((a,i)=>{
 let x=a.x.map((u,k)=>{let v=.68*speed[i][k]+1.5*random()*(personal[i].x[k]-u)+1.5*random()*(best.x[k]-u);speed[i][k]=cl(v,-.25,.25);return cl(u+speed[i][k],0,1)})
 let y=evalX(x);if(y.cost<personal[i].cost)personal[i]=y;return y})
 }else{
 let ranked=o.algo===2?sortFront(pop):pop.slice().sort(ordered)
 let pick=()=>ranked[Math.floor(min(random(),random())*N)]
 let kids=seq(N,()=>{
 let a=pick(),b=pick()
 return evalX(a.x.map((x,k)=>{let w=random()*1.3-.15;return cl(x*w+(1-w)*b.x[k]+(random()<.32?(random()-.5)*.32:0),0,1)}))})
 let all=pop.concat(kids);pop=(o.algo===2?sortFront(all):all.sort(ordered)).slice(0,N)
 }
 }
 let front=sortFront(pop.concat([best])).filter(a=>!a.rank).sort((a,b)=>a.f-b.f)
 front=front.filter((v,i)=>!i||abs(v.f-front[i-1].f)>1e-6||abs(v.L-front[i-1].L)>1e-6)
 if(o.algo===2)best=front.slice().sort(ordered)[0]
 let rows=front.map(x=>[x.f,x.z.rms,x.L,x.phi,x.z.p,x.e.mp,x.e.ms,x.v[1]])
 let info=best.penalty>1e-8?'搜索未找到同时满足功率和两侧 ZVS 初筛的解。以下仅为有违约量的候选。':'候选满足目标功率与两侧 ZVS 电荷初筛。'
 let head=['频率 kHz','RMS A','电感 μH','相角 °','功率 W','原边 nC','副边 nC','相对磁通']
 return output([['候选频率',best.f,'kHz'],['候选电感',best.L,'μH'],['反求相角',best.phi,'°'],['电流 RMS',best.z.rms,'A']],['代数','历史最低评分','RMS A','频率 kHz','电感 μH','移相角 °'],history,[[1],[2]],info+' 每代 32 个个体。用 SPS 解析式反求相角。目标为原边 RMS/10 和相对伏秒积 100/f，固定电压与匝数。PSO 与遗传算法采用加权和，NSGA-II 用非支配排序与拥挤距离，权重只选择展示点。表格为末代及历史优选中的非支配点。',{table:[head,...rows],candidate:best.penalty<1e-8?{vin:o.vin,vout:o.vout,n:o.n,L:best.L,f:best.f,phi:best.phi}:null})
}
function buck(o){
 let dt=1/o.fs,w=dt/sqrt(o.ind*1e-6*o.cap*1e-6),c=cos(w),s=sin(w),Z=sqrt(o.ind/o.cap)
 function step(state,d,load){
 let [v,i]=state,u=o.bus*cl(d,0,1)
 return [u+(v-u)*c+(i-load)*Z*s,load+(i-load)*c-(v-u)*s/Z]
 }
 return {step,Z,dt,w}
}
function controls(o){
 const {step,Z,dt,w}=buck(o),v0=o.ref,base=v0/o.bus,random=rng(64)
 if(v0>=o.bus*.92||w>.29)throw Error('请使设定电压小于母线的 92%，且采样周期与 LC 特征时间之比低于 0.29。')
 const stateId=(v,i,load)=>cl(5+Math.round((v-v0)*14),0,10)*11+cl(5+Math.round((i-load)*Z*12),0,10)
 let q=seq(121,()=>Array(5).fill(0)),act=[0,-.05,.05,-.13,.13]
 let greedy=id=>q[id].indexOf(max(...q[id]))
 let law=(v,i,load,k=1)=>cl(base+((v0-v)*2-2*Z*(i-load))*k/o.bus,0,1)
 for(let ep=0;ep<o.episodes;ep++){
 let v=v0+(random()-.5)*.8,i=2,load=2+random()*10
 for(let j=0;j<75;j++){
 let id=stateId(v,i,load),a=random()<.35*(1-ep/o.episodes)+.03?Math.floor(random()*5):greedy(id)
 let u=law(v,i,load,1+act[a]*4),[x,y]=step([v,i],u,load)
 let reward=-sq(x-v0)-.18*sq((y-load)*Z)-.03*sq(u-base)
 q[id][a]+=.16*(reward+.92*max(...q[stateId(x,y,load)])-q[id][a]);v=x;i=y
 }
 }
 function trace(kind){
 let v=v0,i=2,integral=0,z1=v,z2=0,z3=0,last=base,rows=[]
 for(let j=0;j<320;j++){
 let load=j<35||j>=185?2:o.load,err=v0-v,d
 if(kind===0){
 integral=cl(integral+.06*err,-2,2);d=law(v,i,load)+integral/o.bus
 }else if(kind===1){
 let best=Infinity,center=law(v,i,load)
 for(let k=-8;k<=8;k++){
 let u=cl(center+k*.0125,0,1),a=[v,i],cost=.12*sq(u-last)
 for(let l=0;l<o.horizon;l++){a=step(a,u,load);cost+=sq(a[0]-v0)+.13*sq((a[1]-load)*Z)}
 if(cost<best){best=cost;d=u}
 }
 }else if(kind===2){
 // LESO in sample-time coordinates, known LC restoring force.
 let B=w*w*o.bus,e=v-z1,h=.32
 let a=z1+z2+3*h*e,b=z2+z3+B*last-w*w*v+3*h*h*e
 z3+=h*h*h*e;z1=a;z2=b
 let k=.108
 d=(w*w*v+k*k*(v0-z1)-2*k*z2-z3)/B
 }else d=law(v,i,load,1+4*act[greedy(stateId(v,i,load))])
 last=cl(d,0,1);rows.push([v,i,last]);[v,i]=step([v,i],last,load)
 }
 return rows
 }
 let series=seq(4,trace),names=['状态反馈 + I','MPC','LADRC','Q 学习调增益']
 let rows=seq(320,i=>[i*dt*1e6,...series.map(a=>a[i][0]),...series.map(a=>a[i][1]),...series.map(a=>a[i][2])])
 let table=series.map((a,i)=>[names[i],rm(a.map(r=>r[0]-v0)),max(...a.map(r=>abs(r[0]-v0))),max(...a.map(r=>abs(r[1]))),a.filter(r=>r[2]===0||r[2]===1).length])
 return output(table.map(t=>[t[0],t[1],'V']),['时间 μs',...['V','A','占空比'].flatMap(u=>names.map(n=>n+' '+u))],rows,[[1,2,3,4],[5,6,7,8],[9,10,11,12]],'卡片给出电压 RMSE。同步 Buck 周期平均 LC 精确离散，35 和 185 拍加卸载。MPC 在 17 个恒定占空比候选中滚动搜索。二阶 LADRC 采用线性扩张状态观测器。Q 学习在 121 个状态格中选反馈增益。LADRC 仅用电压，其余控制器可见负载和电感电流，结果不能直接作为公平排名。',{table:[['控制器','电压 RMSE','最大偏差 V','峰值 A','饱和拍数'],...table],model:{q,act,episodes:o.episodes}})
}
function loop(o){
 let {step,dt,w,Z}=buck(o)
 if(w>.29||o.ref>o.bus*.92)throw Error('工作点超出示例范围，请调整参数。')
 let a=[o.ref,2],rows=[],u=o.ref/o.bus,pipe=Array(o.delay).fill(u),peak=0
 for(let j=0;j<500;j++){
 let load=j<50||j>=300?2:o.load
 let command=cl((o.ref+2*(o.ref-a[0])-2*Z*(a[1]-load))/o.bus,0,1)
 pipe.push(command);let d=pipe.shift(),missing=o.drop>0&&j>0&&j%o.drop===0
 if(!missing)u=d
 rows.push([j*dt*1e6,a[0],a[1],u,load,+missing])
 peak=max(peak,abs(a[0]-o.ref));a=step(a,u,load)
 }
 return output([['仿真步长',1e6*dt,'μs'],['最大偏差',peak,'V'],['模拟丢包',sum(rows.map(r=>r[5])),'次'],['控制延迟',o.delay,'拍']],['时间 μs','输出 V','电感 A','占空比','负载 A','丢包标记'],rows,[[1],[2,4],[3]],'本页曲线为离线固定步长回放，丢包时维持上次占空比。独立联调程序使用 Windows 单调时钟，对比计划时间与实际时间，并支持外部串口控制器。仿真步长和墙钟节拍不同，不能保证硬实时。')
}
return {neural,diagnostic,life,controls,soft,optimize,thermal,loop,classes,edge}
})()

const ResearchDefs=(()=>{
const p=(name,value,unit='',lo=.001,hi=1e5,integer=false)=>({name,value,unit,lo,hi,integer}),choice=(name,list,value=0)=>({name,list,value})
const br={vin:p('输入电压',400,'V',100,800),vout:p('副边电压',96,'V',10,800),n:p('原副边匝比',4,'',.5,12)},phase={L:p('漏感',45,'μH',10,150),f:p('频率',100,'kHz',50,200),phi:p('移相角',30,'°',-90,90)},paras={cp:p('原边单管 Coss',180,'pF',1,5000),cs:p('副边单管 Coss',650,'pF',1,5000),td:p('死区',100,'ns',1,1000),zero:p('近零阈值',.3,'A',0,10)}
const buck={bus:p('母线电压',48,'V',12,100),ref:p('目标电压',12,'V',1,48),ind:p('电感',40,'μH',10,300),cap:p('电容',300,'μF',50,2000),load:p('阶跃负载',10,'A',.5,30),fs:p('采样频率',100000,'Hz',10000,500000,true)}
return [
 ['AI 残差补偿','神经网络 · 训练与留出验证','neural',{source:choice('数据来源',['合成扫角','当前孪生记录']),hidden:p('隐藏单元',10,'个',3,24,true),epochs:p('训练轮数',60,'轮',5,160,true),rate:p('学习率',.012,'',.0001,.04)}],
 ['预测性维护','电容热点与剩余寿命','life',{ambient:p('环境温度',55,'°C',-20,110),esr:p('初始 ESR',45,'mΩ',1,500),ripple:p('纹波 RMS',3,'A',.01,30),thermal:p('热阻',12,'K/W',.1,100),rated:p('额定热点',105,'°C',60,135),life:p('额定寿命',5000,'h',100,50000),used:p('初始损伤',25,'%',0,99),growth:p('寿末 ESR 增幅比',1,'倍',0,4)}],
 ['故障诊断','DAB · 特征提取与分类','diagnostic',{source:choice('数据来源',['注入样本','当前 DAB 记录']),fault:choice('样本类型',Lab.classes,1),noise:p('功率噪声跨度',1.5,'W',0,100),k:p('近邻数',7,'个',1,25,true)}],
 ['智能控制','Buck · MPC / ADRC / Q 学习','controls',{...buck,horizon:p('预测时域',6,'拍',2,16,true),episodes:p('学习回合',350,'次',20,2000,true)}],
 ['软开关分析','DAB · ZVS 与 ZCS 筛查','soft',{...br,...phase,...paras}],
 ['多目标优化','DAB · 电流与伏秒积','optimize',{algo:choice('算法',['PSO 粒子群','遗传算法','NSGA-II'],2),target:p('目标功率',2000,'W',-2e4,2e4),gen:p('迭代次数',35,'代',5,100,true),weight:p('电流权重',.55,'',0,1),...br,lmin:p('电感下限',20,'μH',10,150),lmax:p('电感上限',85,'μH',10,150),low:p('频率下限',60,'kHz',50,200),high:p('频率上限',160,'kHz',50,200),cp:paras.cp,cs:paras.cs,td:paras.td}],
 ['电磁热联合','DAB · 磁通、损耗与双节点温升','thermal',{...br,...phase,turns:p('原边匝数',32,'匝',1,300,true),area:p('磁芯截面积',220,'mm²',10,5000),blim:p('磁通提醒',280,'mT',10,1000),coreRef:p('100 kHz / 0.1 T 铁损',2,'W',.01,200),alpha:p('频率指数',1.45,'',1,3),beta:p('磁通指数',2.5,'',1,4),copper:p('折算铜阻',45,'mΩ',.1,2000),ron:p('折算总导通电阻',65,'mΩ',.1,2000),ambient:p('环境温度',30,'°C',-20,100),rt:p('器件热阻',3,'K/W',.2,50),rm:p('磁件热阻',5,'K/W',.2,50),couple:p('耦合热阻',9,'K/W',.2,100),ct:p('器件热容',5,'J/K',2,1000),cm:p('磁件热容',20,'J/K',2,1000),duration:p('观察时长',180,'s',1,3600),cp:paras.cp,cs:paras.cs,td:paras.td}],
 ['在环联调','Buck · 固定步长与接口','loop',{...buck,delay:p('附加延迟',1,'拍',0,20,true),drop:p('每 N 拍丢包，0 关闭',25,'拍',0,500,true)}]
]
})()
