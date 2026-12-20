function boardCore(){
const transistor=(name,threshold,res,diode,gate,cap,knee=0)=>[name,'功率管',['阈值幅值','V',threshold,.05,30],['导通斜阻','mΩ',res,.01,10000],['反向拐点','V',diode,.01,10],['反向斜阻','mΩ',15,.01,10000],['输入电容','pF',gate,0,100000],['输出电容','pF',cap,0,100000],...(knee?[['正向拐点','V',knee,0,10],['反并联 0/1','',1,0,1]]:[])]
const power=t=>'NHQUB'.includes(t)
const bipolar=(name)=>[name,'双极与晶闸管',['电流增益 β','',100,1,1000],['BE 拐点','V',.7,.1,3],['基极斜阻','Ω',25,.1,10000],['饱和压降','V',.15,0,3],['饱和斜阻','Ω',.05,.001,100]]
const latch=(name)=>[name,'双极与晶闸管',['触发电压','V',1,.1,10],['保持电流','mA',15,.001,1000],['通态拐点','V',.9,0,5],['通态斜阻','Ω',.03,.001,1]]
const types={
 BN:bipolar('NPN 三极管'),BP:bipolar('PNP 三极管'),SCR:latch('单向晶闸管'),TRI:latch('双向晶闸管'),
 CE:['带 ESR 电容','无源',['容量','μF',220,.00001,1e6],['初始电压','V',0,-5000,5000],['ESR','mΩ',35,.001,1e5]],

 N:transistor('N-MOSFET',3,12,.8,1600,180),
 H:transistor('P-MOSFET',3,35,.8,1800,230),
 Q:transistor('IGBT',5,20,1,2200,110,1.25),
 U:transistor('SiC MOSFET',3,28,2.5,1200,100),
 B:transistor('GaN HEMT',1.8,20,2,450,65),
 W:['栅极驱动','驱动与保护',['高电平','V',12,-25,30],['低电平','V',0,-25,30],['频率','kHz',100,.001,2000],['占空比','%',50,.1,99.9],['相位延迟','°',0,-360,360],['开通延时','ns',0,0,10000],['串联栅阻','Ω',2,.05,500],['使能 0/1','',1,0,1]],
 F:['肖特基','驱动与保护',['正向压降','V',.32,0,10],['斜阻','Ω',.008,.00001,100]],
 Y:['LED','驱动与保护',['正向压降','V',2,0,10],['斜阻','Ω',5,.00001,1000]],
 Z:['稳压二极管','驱动与保护',['正向压降','V',.7,0,10],['斜阻','Ω',.4,.00001,1000],['反向击穿','V',5.1,.1,2000]],
 X:['双向 TVS','驱动与保护',['钳位拐点','V',36,.1,5000],['斜阻','Ω',.2,.00001,1000]],
 O:['串联 RC 吸收','驱动与保护',['电阻','Ω',10,.001,1e6],['电容','nF',1,.001,1e6]],
 E:['电池与内阻','电源',['开路电压','V',48,-2000,2000],['内阻','Ω',.05,.0001,1000]],

 V:['直流电压源','电源',['电压','V',12,-2000,2000]],
 A:['正弦电压源','电源',['峰值','V',10,0,2000],['频率','kHz',1,.001,2000],['偏置','V',0,-2000,2000]],
 I:['直流电流源','电源',['电流','A',1,-500,500]],
 P:['脉冲电压源','电源',['高电平','V',12,-2000,2000],['低电平','V',0,-2000,2000],['频率','kHz',100,.001,2000],['占空比','%',50,.1,99.9],['延迟角','°',0,-360,360]],
 G:['参考地','电源'],J:['连接点','电源'],
 R:['电阻','无源',['阻值','Ω',10,.00001,1e9]],
 C:['电容','无源',['容量','μF',10,.00001,1e6],['初始电压','V',0,-5000,5000]],
 L:['电感','无源',['电感','μH',100,.001,1e8],['初始电流','A',0,-1e4,1e4],['绕组电阻','Ω',.01,0,1000]],
 T:['理想变压器','无源',['原副匝比','',4,.01,200]],
 D:['二极管','开关',['正向压降','V',.5,0,20],['导通电阻','Ω',.01,.00001,10]],
 S:['PWM 开关','开关',['频率','kHz',100,.001,2000],['占空比','%',50,.1,99.9],['延迟角','°',0,-360,360],['导通电阻','Ω',.01,.00001,10]],
 K:['手动开关','开关',['闭合 1 / 开路 0','',1,0,1]],
 M:['压控开关','开关',['控制阈值','V',2,-100,100],['导通电阻','Ω',.01,.00001,10]]
}
const ports=t=>t==='G'||t==='J'?1:(power(t)||['BN','BP','SCR','TRI'].includes(t))?3:t==='T'||t==='M'?4:2
const key=(id,k)=>id+'.'+k,defaults=t=>types[t].slice(2).map(x=>x[2])
function validate(doc){
 if(!doc||!Array.isArray(doc.parts)||!Array.isArray(doc.wires)||!Array.isArray(doc.probes)||doc.parts.length>400||doc.wires.length>1500||doc.probes.length>12)throw Error('工程格式错误或超出 400 个元件、1500 根线、12 个探头。')
 let seen=new Set(),pins=new Set()
 for(let a of doc.parts){
 if(typeof a.t!=='string'||!Object.hasOwn(types,a.t)||typeof a.id!=='string'||!new RegExp('^'+a.t+'[1-9][0-9]{0,5}$').test(a.id)||seen.has(a.id)||![a.x,a.y].every(x=>Number.isFinite(x)&&Math.abs(x)<50000)||![0,90,180,270].includes(a.r)||!Array.isArray(a.v)||a.v.length!==defaults(a.t).length)throw Error('元件标识或属性无效。')
 seen.add(a.id)
 for(let i=0;i<ports(a.t);i++)pins.add(key(a.id,i))
 a.v.forEach((x,i)=>{let [n,u,,lo,hi]=types[a.t][i+2];if(!Number.isFinite(x)||x<lo||x>hi||(a.t==='K'||('QW'.includes(a.t)&&i===7))&&!Number.isInteger(x))throw Error(a.id+' '+n+' 应为 '+lo+' 至 '+hi+' '+u)})
 }
 for(let w of doc.wires)if(!pins.has(w.a)||!pins.has(w.b)||!Array.isArray(w.path)||w.path.length>100||!w.path.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<50000)))throw Error('连线端点或拐点无效。')
 for(let p of doc.probes)if(p.mode==='V'?!pins.has(p.at)||p.ref&&!pins.has(p.ref):p.mode!=='I'||!seen.has(p.at)||/^[JG]/.test(p.at))throw Error('探头连接无效。')
 if(!Number.isFinite(doc.duration)||doc.duration<.01||doc.duration>1e7||!Number.isInteger(doc.steps)||doc.steps<100||doc.steps>30000)throw Error('仿真时间范围 0.01～10000000 μs，步数 100～30000。')
 return doc
}
function network(d){
 validate(d)
 let parent=new Map(),used=new Set()
 for(let a of d.parts)for(let i=0;i<ports(a.t);i++)parent.set(key(a.id,i),key(a.id,i))
 function root(k){while(parent.get(k)!==k)k=parent.get(k);return k}
 function join(a,b){parent.set(root(a),root(b))}
 let gnd=d.parts.filter(x=>x.t==='G')
 if(!gnd.length)throw Error('请放置参考地，并将它接到回路。')
 let g=key(gnd[0].id,0)
 for(let a of gnd)join(g,key(a.id,0))
 for(let w of d.wires){join(w.a,w.b);used.add(w.a);used.add(w.b)}
 for(let k of parent.keys())if(!used.has(k))throw Error(k.split('.')[0]+' 有未接线端子，请连接或移除。')
 let ids=new Map([[root(g),-1]]),nodes={}
 for(let k of parent.keys()){let r=root(k);if(!ids.has(r))ids.set(r,ids.size-1);nodes[k]=ids.get(r)}
 let N=ids.size-1,adj=Array.from({length:N+1},()=>[])
 function edge(a,b){adj[a+1].push(b+1);adj[b+1].push(a+1)}
 let branches=d.parts.filter(a=>!['G','J'].includes(a.t)).map(a=>{
 let [u,v,w,y]=Array.from({length:4},(_,i)=>nodes[key(a.id,i)])
 if(u===v&&'VPAT'.includes(a.t))throw Error(a.id+' 的端子短接，请检查导线。')
 if(a.t!=='I')edge(u,v)
 if(a.t==='T')edge(w,y)
 if(power(a.t)&&a.v[4]||['SCR','TRI'].includes(a.t))edge(w,v)
 return {...a,u,b:v,w,y}
 })
 let vis=new Set([0]);for(let a of vis)for(let b of adj[a])vis.add(b)
 if(vis.size!==N+1)throw Error('存在悬浮节点。请检查回路和变压器两侧的电位参考。')
 let size=N
 for(let a of branches)if('VPAT'.includes(a.t))a.row=size++
 if(!N||!size||size>192)throw Error('无可求解节点或矩阵规模超限。')
 return {N,size,nodes,branches}
}
function solve(d,carry=null){let switches23=[]
 const {N,size,nodes,branches}=network(d)
 if(!d.probes.length)throw Error('请选择电压探头后点端子，或选择电流探头后点元件。')
 let work=size*size*d.steps
 if(work>120000000)throw Error('电路规模较大，请减少步数。')
 const n=size,idx=Object.fromEntries(branches.map(a=>[a.id,a])),rows=[],dt=d.duration/d.steps
 let A=Array.from({length:n},()=>new Float64Array(n+1)),x=new Float64Array(n)
 const voltage=i=>i<0?0:x[i],diff=a=>voltage(a.u)-voltage(a.b)
 const stamp=(i,j,v)=>{if(i>=0&&j>=0)A[i][j]+=v}
 const current=(i,j,v)=>{if(i>=0)A[i][n]-=v;if(j>=0)A[j][n]+=v}
 function linear(){
 for(let k=0;k<n;k++){
 let p=k
 for(let j=k+1;j<n;j++)if(Math.abs(A[j][k])>Math.abs(A[p][k]))p=j
 if(Math.abs(A[p][k])<1e-14)throw Error('矩阵奇异，检查理想电压源并联、短路或浮置节点。')
 if(p!==k){let t=A[p];A[p]=A[k];A[k]=t}
 let v=A[k]
 for(let j=k+1;j<n;j++){let u=A[j];if(!u[k])continue;let q=u[k]/v[k];for(let l=k+1;l<=n;l++)u[l]-=q*v[l]}
 }
 for(let k=n-1;k>=0;k--){let v=A[k][n];for(let j=k+1;j<n;j++)v-=A[k][j]*x[j];x[k]=v/A[k][k];if(!Number.isFinite(x[k])||Math.abs(x[k])>1e8)throw Error('数值越界。请检查电源、回路和元件数量级。')}
 }
 let clocks=[],stress={}
 for(let a of branches){
 let v=a.v;a.prev=v[1]||0;a.on=false
 a.direction=0;a.sat=false;a.cap=0;a.gate=0;a.vcap=0;a.rev=false;a.fwd=false
 if(carry?.state)Object.assign(a,carry.state[a.id]);if(power(a.t))stress[a.id]={heat:0,period:0,block:0,chpeak:0,timeOn:0,ch2:0,vpk:0,ipk:0,energy:0,rms:0,duty:0,reverse:0,gmin:Infinity,gmax:-Infinity}
 if(a.t==='P'||a.t==='S'||a.t==='W'){
 let i=a.t==='S'?0:2;a.T=1000/v[i];a.duty=v[i+1]/100;a.delay=v[i+2]/360
 if(a.t==='W'){
 const blank=v[5]*.001/a.T
 if(blank>=a.duty)throw Error(a.id+' 的开通延时超过了驱动脉宽。')
 a.delay+=blank;a.duty-=blank
 }
 clocks.push(a)
 }
 if(a.t==='A'&&dt*v[1]/1000>.05)throw Error('正弦源采样过稀。请增加步数或缩短观察时间。')
 }
 if(clocks.some(a=>dt>a.T*.05000001))throw Error('每个开关周期至少需要 20 步。请增加步数或缩短观察时间。')
 const non=branches.filter(a=>ports(a.t)===3||'DMXZYF'.includes(a.t))
 let steps=0,maxIter=0
 function advance(t,h){
 let now=t+h/2
 for(let a of clocks){let phase=now/a.T-a.delay;a.on=phase-Math.floor(phase)<a.duty}
 for(let it=0;it<48;it++){
 for(let r of A)r.fill(0)
 for(let a of branches){
 let {t:kind,v,u,b,w,y,row}=a
 if(row!=null){
 stamp(u,row,1);stamp(b,row,-1);stamp(row,u,1);stamp(row,b,-1)
 if(kind==='T'){stamp(w,row,-v[0]);stamp(y,row,v[0]);stamp(row,w,-v[0]);stamp(row,y,v[0])}
 else A[row][n]=kind==='V'?(a.id==='V1'&&carry?.endV!=null?v[0]+(carry.endV-v[0])*(t+h)/d.duration:v[0]):kind==='P'?(a.on?v[0]:v[1]):v[2]+v[0]*Math.sin(2*Math.PI*v[1]*(t+h)/1000)
 continue
 }
 let g=0,j=0
 switch(kind){
 case 'I':j=v[0];break
 case 'R':g=1/v[0];break
 case 'C':g=v[0]/h;j=-g*a.prev;break
 case 'L':g=h/(v[0]+h*v[2]);j=a.prev*v[0]/(v[0]+h*v[2]);break
 case 'CE':g=1/(v[2]*.001+h/v[0]);j=-a.prev*g;break
 case 'BN':case 'BP':{
 let sign=kind==='BN'?1:-1
 g=1e-9
 if(a.on){
 let gb=1/v[2]
 stamp(w,w,gb);stamp(b,b,gb);stamp(b,w,-gb);stamp(w,b,-gb);current(w,b,-sign*v[1]*gb)
 if(a.sat){g=1/v[4];j=-sign*v[3]*g}
 else{
 let gm=gb*v[0]
 stamp(u,w,gm);stamp(u,b,-gm);stamp(b,w,-gm);stamp(b,b,gm);current(u,b,-sign*v[1]*gm)
 }
 }
 break
 }
 case 'SCR':case 'TRI':{
 g=a.direction?1/v[3]:1e-9;j=-a.direction*v[2]*g
 stamp(w,w,1e-6);stamp(b,b,1e-6);stamp(w,b,-1e-6);stamp(b,w,-1e-6)
 break
 }
 case 'W':g=1/v[6];j=-g*(a.on&&v[7]?v[0]:v[1]);break
 case 'E':g=1/v[1];j=-v[0]*g;break
 case 'O':g=1/(v[0]+1000*h/v[1]);j=-a.vcap*g;break
 case 'N':case 'H':case 'U':case 'Q':case 'B':{
 let sign=kind==='H'?-1:1
 let cg=v[4]*1e-6/h,co=v[5]*1e-6/h
 stamp(w,w,cg);stamp(b,b,cg);stamp(w,b,-cg);stamp(b,w,-cg);current(w,b,-cg*a.gate)
 g=1e-9
 if(a.on&&(kind!=='Q'||a.fwd)){
 g+=1000/v[1];if(kind==='Q')j-=1000*v[6]/v[1]
 }
 if(a.rev){g+=1000/v[3];j+=sign*1000*v[2]/v[3]}
 a.chg=g;a.chj=j;g+=co;j-=co*a.cap
 break
 }
 case 'D':case 'Z':case 'F':case 'Y':case 'X':
 g=a.on||a.rev?1/v[1]:1e-9;j=a.on?-v[0]*g:a.rev?(kind==='X'?v[0]:v[2])*g:0;break

 case 'K':g=v[0]?1e4:1e-9;break
 case 'S':g=a.on?1/v[3]:1e-9;break
 case 'M':g=a.on?1/v[1]:1e-9;break
 }
 a.g=g;a.j=j;stamp(u,u,g);stamp(b,b,g);stamp(u,b,-g);stamp(b,u,-g);current(u,b,j)
 }
 linear()
 let change=false
 for(let a of non){
 let vd=diff(a),v=a.v,t=a.t
 const toggle=(k,delta)=>{if(a[k]?delta< -1e-8:delta>1e-8){a[k]=!a[k];change=true}}
 if(t==='BN'||t==='BP'){
 let sign=t==='BN'?1:-1,over=sign*(voltage(a.w)-voltage(a.b))-v[1]
 toggle('on',over)
 if(a.on)toggle('sat',v[3]+v[0]*Math.max(0,over)/v[2]*v[4]-sign*vd)
 }else if(t==='SCR'||t==='TRI'){
 let u=voltage(a.w)-voltage(a.b),trig=(t==='TRI'?Math.abs(u):u)>=v[0]
 if(a.direction&&vd*a.direction<v[2]-1e-8){a.direction=0;change=true}
 else if(!a.direction&&trig&&(vd>v[2]+1e-8||t==='TRI'&&vd< -v[2]-1e-8)){a.direction=Math.sign(vd);change=true}
 }else if(power(t)){

 let sign=t==='H'?-1:1
 toggle('on',sign*(voltage(a.w)-voltage(a.b))-v[0])
 toggle('rev',t==='Q'&&!v[7]?-1:-sign*vd-v[2])
 if(t==='Q')toggle('fwd',vd-v[6])
 }else{
 toggle('on',(t==='M'?voltage(a.w)-voltage(a.y):vd)-v[0])
 if(t==='X'||t==='Z')toggle('rev',-vd-(t==='X'?v[0]:v[2]))
 }

 }
 if(!change){maxIter=Math.max(maxIter,it+1);break}
 if(it===47)throw Error('开关状态在 '+t.toFixed(5)+' μs 未收敛。请减小步长，检查控制端回授。')
 }
 for(let a of branches){
 a.i=a.row!=null?x[a.row]:a.g*diff(a)+a.j
 if(a.t==='CE')a.prev+=a.i*h/a.v[0]
 if((a.t==='BN'||a.t==='BP')&&a.on&&!a.sat)a.i+=a.v[0]*(voltage(a.w)-voltage(a.b)-(a.t==='BN'?1:-1)*a.v[1])/a.v[2]
 if((a.t==='SCR'||a.t==='TRI')&&Math.abs(a.i)<a.v[1]*.001)a.direction=0
 if(a.t==='O')a.vcap+=a.i*1000*h/a.v[1]
 if(power(a.t)){
 if(!carry&&steps>0&&a.on&&!a.was23&&switches23.length<20000)switches23.push({id:a.id,t,v:a.cap,i:a.i23});a.was23=a.on;a.i23=a.i;a.gate=voltage(a.w)-voltage(a.b);a.cap=diff(a)
 let z=stress[a.id],conduction=a.chg*a.cap+a.chj
 z.gmax=Math.max(z.gmax,a.gate);z.gmin=Math.min(z.gmin,a.gate)
 z.vpk=Math.max(z.vpk,Math.abs(a.cap));z.ipk=Math.max(z.ipk,Math.abs(a.i))
 if(t+h/2>=d.duration-2*(clocks[0]?.T||d.duration)){
 z.period+=h;z.heat+=Math.max(0,conduction*a.cap)*h;z.block=Math.max(z.block,Math.abs(a.cap));z.chpeak=Math.max(z.chpeak,Math.abs(conduction))
 if(a.on||a.rev){z.timeOn+=h;z.ch2+=conduction*conduction*h}
 }
 z.energy+=conduction*a.cap*h;z.rms+=a.i*a.i*h
 if(a.on)z.duty+=h
 if(a.rev)z.reverse+=h
 }
 if(a.t==='L')a.prev=a.i
 if(a.t==='C')a.prev=diff(a)
 }
 rows.push([t+h,...d.probes.map(p=>p.mode==='V'?voltage(nodes[p.at])-(p.ref?voltage(nodes[p.ref]):0):idx[p.at].i)])
 steps++
 }
 let t=0
 for(let k=1;k<=d.steps;k++){
 let end=dt*k
 while(t<end-dt*1e-7){
 let b=end
 for(let a of clocks){
 let j=Math.floor((t+dt*1e-7)/a.T-a.delay)
 for(let edge of [j+a.delay+a.duty,j+a.delay+1]){
 let next=edge*a.T;if(next>t+dt*1e-7&&next<b-dt*1e-7)b=next
 }}
 advance(t,b-t);t=b
 if(steps>100000)throw Error('开关事件过多，请缩短观察时间。')
 }
 t=end
 }
 for(let z of Object.values(stress)){z.rms=Math.sqrt(z.rms/d.duration);z.loss=z.energy/d.duration;z.duty*=100/d.duration;z.reverse*=100/d.duration}
 if(carry)carry.state=Object.fromEntries(branches.map(({id,prev,cap,gate,vcap,on,rev,fwd,sat,direction})=>[id,{prev,cap,gate,vcap,on,rev,fwd,sat,direction}]))
 return {rows,nodes,N,maxIter,steps,stress,switches23}
}
return {types,power,ports,key,defaults,validate,network,solve}
}

function physical(doc,cfg,t,hot={}){
 const d=cfg.part
 for(let a of doc.parts){
 if(a.t==='W')a.v[0]=d.gate
 if(a.t===t){
 let scale=Math.max(.25,1+d.alpha*((hot[a.id]??25)-25))
 a.v[0]=d.vt;a.v[1]=Math.min(10000,d.ron*scale);a.v[4]=d.ciss;a.v[5]=d.coss
 if(t==='Q')a.v[6]=Math.min(10,d.knee*scale)
 }
 }
 return doc
}

function circuitTemplate(m,p,tech='N',dead=60){
 if(m<0||m>=8||tech==='simple')return simpleTemplate(m,p)
 const B=boardCore(),{vin,vo:v,n,f,L,R}=p,duty=p.cmd,dt=Math.min(dead,2e5/f)
 if(!['N','Q','U','B'].includes(tech))throw Error('无效的开关管类型。')
 const doc={name:DT.types[m]+' · '+B.types[tech][0],parts:[],wires:[],probes:[],duration:(m===0?6:m>=6?48:30)*1000/f,steps:m===0?3000:m>=6?14400:9000}
 const part=(t,x,y,r=0,v=[])=>{let id=t+(1+doc.parts.filter(a=>a.t===t).length);doc.parts.push({id,t,x,y,r,v:B.defaults(t).map((a,i)=>v[i]??a)});return id}
 const pin=(a,i=0)=>a+'.'+i,link=(a,i,b,j,...path)=>doc.wires.push({a:pin(a,i),b:pin(b,j),path})
 const j=(x,y)=>part('J',x,y),ground=(a,i,x,y,...pts)=>link(a,i,part('G',x,y),0,...pts)
 const amp=id=>doc.probes.push({mode:'I',at:id}),volt=(a,i=0,b,k=0)=>doc.probes.push({mode:'V',at:pin(a,i),ref:b?pin(b,k):undefined})
 const gateLevel={N:12,Q:15,U:15,B:5}[tech]
 function fet(x,y,d,phase,blank,rail){
 let q=part(tech,x,y),cfg=doc.parts.at(-1).v
 if(tech==='N'&&rail<110){cfg[1]=3;cfg[4]=2300;cfg[5]=420}
 let w=part('W',x-110,y+40,90,[gateLevel,0,f,d,phase,blank,1.5,1])
 link(w,0,q,2);link(w,1,q,1,[x,y+80])
 return q
 }
 function bridge(x,rail,phi,right=false){
 let a=x+210,b=x+460,dc=part('V',right?x+590:x,280,90,[rail])
 let hi1=fet(a,140,50,phi,dt,rail),lo1=fet(a,370,50,phi+180,dt,rail)
 let hi2=fet(b,140,50,phi+180,dt,rail),lo2=fet(b,370,50,phi,dt,rail)
 let ja=j(a,230),jb=j(b,300)
 link(hi1,1,ja,0);link(ja,0,lo1,0);link(hi2,1,jb,0);link(jb,0,lo2,0)
 let high=j(right?b:a,40),low=j(right?b:a,500)
 link(high,0,hi1,0,[a,40]);link(high,0,hi2,0,[b,40])
 link(low,0,lo1,1,[a,500]);link(low,0,lo2,1,[b,500])
 link(dc,0,high,0,[right?x+590:x,40]);link(dc,1,low,0,[right?x+590:x,500])
 ground(low,0,right?b:a,530)
 return {a:ja,b:jb,q:hi1,dc}
 }
 function output(a,i,x,top,bot,init,cap=220){
 let co=part('C',x,(top+bot)/2,90,[cap,init]),r=part('R',x+150,(top+bot)/2,90,[R])
 let h=j(x,top),l=j(x,bot)
 link(a,i,h,0);link(h,0,co,0);link(h,0,r,0,[x+150,top]);link(l,0,co,1);link(l,0,r,1,[x+150,bot]);ground(l,0,x,bot+25)
 volt(co);return l
 }
 const gate=q=>volt(q,2,q,1)
 if(m===0){
 const a=bridge(60,vin,0),b=bridge(980,v,duty,true)
 let tr=part('T',850,265,0,[n]),l=part('L',680,230,0,[L,-(vin-v*n+2*Math.abs(duty/180)*v*n)*500/(f*2*L),.015])
 link(a.a,0,l,0);link(l,1,tr,0,[760,230],[760,235]);link(a.b,0,tr,1,[760,300],[760,295])
 link(tr,2,b.a,0,[940,235],[940,230]);link(tr,3,b.b,0,[940,295],[940,300])
 volt(a.a,0,a.b);volt(b.a,0,b.b);amp(l);gate(a.q);amp(b.dc)
 }else if(m<4){
 let boost=m===2,bb=m===3,a=part('V',70,300,90,[vin]),bus=j(70,60),bot=j(70,500)
 link(a,0,bus,0);link(a,1,bot,0);ground(bot,0,70,525)
 let q=fet(340,boost?310:160,duty,0,0,vin),node=j(340,boost?160:270)
 let l=part('L',boost?210:bb?340:550,boost?60:bb?380:270,bb?90:0,[L,v/R/(m===1?1:1-duty/100),.005])
 let di=part('F',m===1?460:550,m===1?380:boost?160:270,m===1?270:bb?180:0)
 if(boost){link(bus,0,l,0);link(l,1,node,0,[340,60]);link(node,0,q,0);link(q,1,bot,0,[340,500]);link(node,0,di,0)}
 else{
 link(bus,0,q,0,[340,60]);link(q,1,node,0)
 if(bb){link(node,0,l,0);link(l,1,bot,0,[340,500]);link(di,1,node,0)}
 else{link(node,0,l,0);link(node,0,di,1,[460,270]);link(di,0,bot,0,[460,500])}
 }
 let low=output(m===1?l:di,bb?0:1,720,boost?160:270,500,bb?-v:v)
 link(bot,0,low,0)
 amp(l);gate(q);volt(node)
 }else if(m===4){
 let a=part('V',60,270,90,[vin]),top=j(280,60),mid=j(280,300),bot=j(280,540)
 let l=part('L',280,180,90,[L,v/R/(1-duty/100)/n-.5*vin*duty*.01*1000/f/L,0]),tr=part('T',490,180,0,[n])
 link(a,0,top,0,[60,60]);link(top,0,l,0);link(l,1,mid,0);link(a,1,bot,0,[60,540]);ground(bot,0,280,570)
 link(top,0,tr,0,[390,60],[390,150]);link(mid,0,tr,1,[390,300],[390,210])
 let q=fet(280,390,duty,0,0,vin)
 link(mid,0,q,0);link(q,1,bot,0)
 let di=part('F',690,210,0,[.25,.005]);link(tr,3,di,0)
 let low=output(di,1,830,210,470,v)
 link(tr,2,low,0,[590,150],[590,470])
 amp(l);gate(q);volt(q,0,q,1)
 }else if(m===5){
 let a=part('V',60,310,90,[vin]),h=j(310,40),low=j(310,640)
 link(a,0,h,0,[60,40]);link(a,1,low,0,[60,640]);ground(low,0,310,670)
 let qa=fet(310,125,duty,0,0,vin),qb=fet(310,515,duty,0,0,vin),u=j(310,245),b=j(310,435)
 link(h,0,qa,0);link(qa,1,u,0);link(b,0,qb,0);link(qb,1,low,0)
 let d1=part('D',150,445,270),d2=part('D',470,150,270)
 link(low,0,d1,0,[150,640]);link(d1,1,u,0,[150,245])
 link(b,0,d2,0,[470,435]);link(d2,1,h,0,[470,40])
 let mag=part('L',560,340,90,[Math.max(500,10*L),0,0]),tr=part('T',730,340,0,[n])
 link(u,0,mag,0,[560,245]);link(b,0,mag,1,[560,435]);link(mag,0,tr,0,[560,245],[650,245],[650,310]);link(mag,1,tr,1,[560,435],[650,435],[650,370])
 let rect=part('F',890,245),free=part('F',1000,370,270),mid=j(1000,245),l=part('L',1120,245,0,[L,v/R])
 link(tr,2,rect,0,[800,310],[800,245]);link(rect,1,mid,0);link(mid,0,l,0);link(mid,0,free,1)
 let ret=output(l,1,1250,245,490,v);link(tr,3,free,0,[800,370],[800,490],[1000,490]);link(free,0,ret,0,[1000,490])
 amp(l);amp(mag);gate(qa)
 }else{
 let a=bridge(60,vin,0)
 let l=part('L',640,230,0,[L,0,p.r/1000]),c=part('C',770,230,0,[p.C/1000]),lm=part('L',900,285,90,[p.Lm,0,0]),tr=part('T',1050,290,0,[n])
 link(a.a,0,l,0);link(l,1,c,0);link(c,1,lm,0,[900,230]);link(lm,0,tr,0,[960,245],[960,260]);link(a.b,0,lm,1,[580,300],[580,350],[900,350])
 link(lm,1,tr,1,[960,325],[960,320])
 let x=m===7?1420:1180
 let top=j(x+140,90),bot=j(x+140,480),a1=j(x,260),a2=j(x+140,320)
 for(let k of [x,x+140]){
 let du=part('D',k,170,270,[.45,.005]),dl=part('D',k,400,270,[.45,.005]),y=k===x?a1:a2
 link(du,1,top,0,[k,90]);link(du,0,y,0);link(y,0,dl,1);link(dl,0,bot,0,[k,480])
 }
 if(m===7){
 let l2=part('L',1180,260,0,[p.L2/n/n,0,0]),c2=part('C',1310,260,0,[p.C2*n*n/1000])
 link(tr,2,l2,0);link(l2,1,c2,0);link(c2,1,a1,0)
 }else link(tr,2,a1,0)
 link(tr,3,a2,0);let out=output(top,0,x+290,90,480,v,p.co50||100);link(bot,0,out,0)
 amp(l);amp(lm);gate(a.q)
 }
 return doc
}

function simpleTemplate(m,p){
 const core=boardCore(),f=p?.f||100,vin=p?.vin||24,v=p?.vo||12,d=(p?.cmd||50)/100,R=p?.R||4,L=p?.L||80,n=p?.n||1
 let doc={name:m===-1?'空白电路':m===8?'RC 低通':m===9?'RLC 谐振':DT.types[m]+' · 编辑版',duration:m<0?100:m>=8?5000:1000/f*(m===0?3:m>=6?70:25),steps:m>=6&&m<8?11200:m===0?1200:4000,parts:[],wires:[],probes:[]}
 const part=(t,x,y,r=0,v=[])=>{let id=t+(1+doc.parts.filter(p=>p.t===t).length);doc.parts.push({id,t,x,y,r,v:core.defaults(t).map((a,i)=>v[i]??a)});return id}
 const port=(a,k=0)=>a+'.'+k
 function wire(a,i,b,j,...path){doc.wires.push({a:port(a,i),b:port(b,j),path})}
 const volt=(a,i=0)=>doc.probes.push({mode:'V',at:port(a,i)}),amp=a=>doc.probes.push({mode:'I',at:a})
 const g=(a,i,x,y,...path)=>wire(a,i,part('G',x,y),0,...path)
 function output(a,i,x,y,bot,cval,init){
 let c=part('C',x,(y+bot)/2,90,[cval,init]),r=part('R',x+140,(y+bot)/2,90,[R])
 wire(a,i,c,0,[x,y]);wire(c,0,r,0,[x,y],[x+140,y])
 wire(c,1,r,1,[x,bot],[x+140,bot]);g(c,1,x,bot+20,[x,bot])
 return {c,r}
 }
 if(m<0)return doc
 if(m>=8){
 let a=part(m===8?'P':'A',110,210,90,m===8?[5,0,1,50,0]:[5,1,0]),r=part('R',280,110,0,[m===8?1000:20]),c=part('C',m===8?470:590,210,90,[m===8?.1:1])
 wire(a,0,r,0,[110,110])
 if(m===8)wire(r,1,c,0,[470,110])
 else{let l=part('L',440,110,0,[1000]);wire(r,1,l,0);wire(l,1,c,0,[590,110])}
 wire(a,1,c,1,[110,310],[m===8?470:590,310]);g(a,1,110,330)
 volt(a);volt(c);amp(r);return doc
 }
 if(m===0){
 let a=part('P',100,230,90,[vin,-vin,f,50,0]),b=part('P',700,230,90,[v,-v,f,50,p.cmd])
 let tr=part('T',480,230,0,[n]),l=part('L',270,110,0,[L,-(vin-v*n+2*Math.abs(p.cmd/180)*n*v)*500/f/(2*L),0])
 wire(a,0,l,0,[100,110]);wire(l,1,tr,0,[390,110],[390,200]);wire(a,1,tr,1,[100,350],[390,350],[390,260])
 wire(tr,2,b,0,[570,200],[570,110],[700,110]);wire(tr,3,b,1,[570,260],[570,350],[700,350])
 g(a,1,100,370);g(b,1,700,370);volt(a);volt(b);amp(l);return doc
 }
 if(m<4){
 let a=part('V',80,220,90,[vin]),boost=m===2,bb=m===3
 let s=part('S',boost?340:210,boost?220:100,boost?90:0,[f,d*100,0,.002])
 let l=part('L',boost?210:bb?340:470,bb?220:100,bb?90:0,[L,v/R/(m===1?1:1-d),.005])
 let diode=part('D',m===1?340:470,m===1?220:100,m===1?270:bb?180:0,[.05,.005])
 let j=part('J',340,100)
 let first=boost?l:s,last=m===1?l:diode,vertical=boost?s:bb?l:diode
 wire(a,0,first,0,[80,100]);wire(first,1,j,0);wire(j,0,last,bb?1:0);wire(j,0,vertical,m===1?1:0)
 let {c}=output(last,bb?0:1,600,100,340,220,bb?-v:v)
 wire(a,1,vertical,m===1?0:1,[80,340],[340,340]);wire(vertical,m===1?0:1,c,1,[340,340],[600,340])
 volt(c);amp(l);volt(j);return doc
 }
 if(m===4||m===5){
 let fly=m===4,tr=part('T',350,220,0,[n]),di=part('D',510,100,0,[.05,.005])
 if(fly){
 let a=part('V',70,220,90,[vin]),l=part('L',200,190,90,[L,v/R/(1-d)/n-.5*vin*d*1000/f/L,0]),s=part('S',260,360,90,[f,100*d,0,.003])
 wire(a,0,l,0,[70,100],[200,100]);wire(l,0,tr,0,[200,100],[260,100],[260,190])
 wire(l,1,tr,1,[200,290],[260,290],[260,250]);wire(l,1,s,0,[200,290],[260,290])
 wire(a,1,s,1,[70,430],[260,430]);g(a,1,70,450)
 wire(tr,3,di,0,[440,250],[440,100]);g(tr,2,410,390,[410,190])
 let {c}=output(di,1,640,100,360,220,v)
 volt(c);amp(l);amp(di)
 }else{
 let a=part('P',100,220,90,[vin,-vin*d/(1-d),f,100*d,0])
 wire(a,0,tr,0,[100,100],[260,100],[260,190]);wire(a,1,tr,1,[100,340],[260,340],[260,250]);g(a,1,100,360)
 wire(tr,2,di,0,[430,190],[430,100])
 let l=part('L',700,100,0,[L,v/R]),free=part('D',590,220,270,[.05,.005]),j=part('J',590,100)
 wire(di,1,j,0);wire(j,0,l,0);wire(j,0,free,1);wire(tr,3,free,0,[430,250],[430,340],[590,340])
 let {c}=output(l,1,820,100,340,220,v)
 wire(free,0,c,1,[590,340],[820,340]);volt(c);amp(l);amp(di)
 }
 return doc
 }
 let a=part('P',70,240,90,[vin,-vin,f,50,0]),l=part('L',190,100,0,[L,0,p.r/1000]),c=part('C',330,100,0,[p.C/1000]),lm=part('L',440,230,90,[p.Lm,0,0]),tr=part('T',580,240,0,[n])
 wire(a,0,l,0,[70,100]);wire(l,1,c,0);wire(c,1,lm,0,[440,100]);wire(lm,0,tr,0,[440,100],[490,100],[490,210])
 wire(a,1,lm,1,[70,380],[440,380]);wire(lm,1,tr,1,[440,380],[490,380],[490,270]);g(a,1,70,400)
 let x=m===7?1000:780
 let t1=part('D',x,150,270,[.01,.002]),t2=part('D',x,330,270,[.01,.002]),t3=part('D',x+140,150,270,[.01,.002]),t4=part('D',x+140,330,270,[.01,.002])
 let j1=part('J',x,210),j2=part('J',x+140,270)
 wire(t1,0,j1,0);wire(j1,0,t2,1);wire(t3,0,j2,0);wire(j2,0,t4,1)
 if(m===7){
 let l2=part('L',730,210,0,[p.L2/n/n,0,0]),c2=part('C',880,210,0,[p.C2*n*n/1000,0])
 wire(tr,2,l2,0);wire(l2,1,c2,0);wire(c2,1,j1,0)
 }else wire(tr,2,j1,0)
 wire(tr,3,j2,0);wire(t1,1,t3,1,[x,70],[x+140,70]);wire(t2,0,t4,0,[x,410],[x+140,410])
 let {c:co}=output(t3,1,x+280,70,410,100,v)
 wire(t4,0,co,1,[x+140,410],[x+280,410])
 volt(co);amp(l);amp(lm);return doc
}
