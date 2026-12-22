
const PI=Math.PI, sq=x=>x*x, fmt=(x,n=2)=>Number(x.toFixed(n)).toString()
function dab({vin,vout,n,L,f,phi},record=true){
 const T=1000/f,h=T/2,d=Math.abs(phi)/180*h,V=n*vout,s=phi<0?-1:1
 // first half, leading bridge switches at t=0
 const a=s>0?vin:-vin,b=s>0?-V:V
 let i=-((a-b)*d+(vin-V)*(h-d))/(2*L),t=0,I=0,P=0,pk=0,rows=[],edges=[]
 for(let sign of [1,-1])for(let [dt,u,v] of [[d,a*sign,b*sign],[h-d,vin*sign,V*sign]]){
 let j=i+dt*(u-v)/L
 if(dt>0){
 edges.push(i);pk=Math.max(pk,Math.abs(i),Math.abs(j));I+=dt*(i*i+i*j+j*j)/3;P+=dt*v*(i+j)/2
 if(record)for(let k=0;k<=80;k++)rows.push([t+dt*k/80,u,v,i+(j-i)*k/80,v*(i+(j-i)*k/80)])
 }
 i=j;t+=dt
 }
 let theory=vin*V*T/(2*L)*(phi/180)*(1-Math.abs(phi)/180)
 return {rows,p:P/T,rms:Math.sqrt(I/T),pk,theory,edges,T}
}
function fha({vin,n,L,C,Lm,L2,C2,R,f,r},cl){
 const w=2*PI*f/1000,X=w*L-1000/(w*C),Y=cl?w*L2-1000/(w*C2):0,M=w*Lm,A=8*n*n*R/PI**2
 // I1/I2 = 1+Z2/Zm, Vin/I2 = Z2+Z1*(1+Z2/Zm)
 const a=1+Y/M,b=-A/M,re=A+r*a-X*b,im=Y+r*b+X*a,g=A/Math.hypot(re,im)
 return {g,vo:vin*g/n,rms:Math.SQRT2*2/PI*vin*Math.hypot(a,b)/Math.hypot(re,im),phase:Math.atan2(im*a-re*b,re*a+im*b)*180/PI}
}
function tank(q,cl,N=256,limit=1800){
 const {vin,n,L,C,Lm,L2,C2,R,f,r,Co}=q,T=1000/f,h=T/N,F=fha(q,cl)
 // currents primary-referred, output capacitor on physical secondary
 let i=0,j=0,x=0,y=0,o=F.vo,t=0,rows=[],cycle=0,stable=0,err=1
 const m=Lm/(L+Lm),k=1/(1+L2/L+L2/Lm),K=1000/C,H=cl?1000/C2:0
 function advance(u,dt,split){
 const E=u-x-r*i,free=E*m-y
 let dir=Math.sign(j)|| (Math.abs(free)>n*o?Math.sign(free):0)
 let B=y+dir*n*o,p=dir?(cl?B+k*L2*(E/L-B*(1/L+1/Lm)):B):m*E
 let di=(E-p)/L,dj=dir?di-p/Lm:0
 let mid=i+di*dt/2,mj=j+dj*dt/2,mo=o+(n*Math.abs(j)-o/R)*dt/(2*Co)
 let e=u-(x+K*i*dt/2)-r*mid,b=y+H*j*dt/2+dir*n*mo
 let v=dir?(cl?b+k*L2*(e/L-b*(1/L+1/Lm)):b):m*e
 let ai=(e-v)/L,aj=dir?ai-v/Lm:0,end=j+dt*aj
 if(split&&j*end<0){
 let cut=dt*j/(j-end)
 advance(u,cut,false);j=0;advance(u,dt-cut,false);return
 }
 i+=dt*ai;j=end*dir<0?0:end;x+=K*mid*dt;y+=H*mj*dt;o+=(n*Math.abs(mj)-mo/R)*dt/Co
 }
 const state=()=>[i,j,x,y,o],scale=[vin/Math.sqrt(L*1000/C),vin/Math.sqrt(L*1000/C),vin,vin,vin/n]
 for(;cycle<limit;cycle++){
 let prev=state()
 for(let l=0;l<N;l++)advance(l<N/2?vin:-vin,h,true)
 err=Math.max(...state().map((v,l)=>Math.abs(v-prev[l])/scale[l]))
 stable=err<1e-6?stable+1:0
 if(stable>=6)break
 }
 let vo=0,I=0,P=0,W=0,pk=0
 for(let l=0;l<2*N;l++){
 let u=l%N<N/2?vin:-vin
 rows.push([l*h,u,i,i-j,j,x,o,y])
 let old=i;advance(u,h,true)
 vo+=o;I+=i*i;pk=Math.max(pk,Math.abs(i));P+=u*(i+old)/2;W+=o*o/R
 }
 vo/=2*N;I/=2*N;P/=2*N;W/=2*N
 return {rows,vo,g:vo*n/vin,rms:Math.sqrt(I),pk,p:W,pin:P,loss:r*I,bal:Math.abs(P-W-r*I)/Math.max(Math.abs(P),1)*100,cycle:Math.min(limit,cycle+1),err,ok:stable>=6,F,T}
}

const $=s=>document.querySelector(s),mint='#57e5c0',gold='#ffbd70',blue='#8aaaff',names=['DAB','LLC','CLLC','Buck','数字孪生','电路库','研究台','自动设计','电路画布','设计助手','工程工作台']
const fields={
vin:['输入电压',400,'V',100,800],vout:['副边电压',96,'V',10,800],n:['匝比 Nₚ/Nₛ',4,'',.5,12],L:['原边电感 L₁',35,'μH',10,150],C:['原边电容 C₁',72,'nF',20,400],Lm:['励磁电感 Lₘ',200,'μH',50,1200],L2:['折算电感 L₂′',25,'μH',5,150],C2:['折算电容 C₂′',100,'nF',20,500],R:['输出负载',10,'Ω',2,80],Co:['输出电容',100,'μF',20,500],r:['原边串联电阻',.15,'Ω',0,3],f:['开关频率',100,'kHz',50,200],phi:['移相角 φ',30,'°',-90,90]}
let mode,D,cl,q,z,axis,series,sweep,points,token=0,hover=null,scursor=null,timer,ready=false
const keys=['vin vout n L f phi','vin n L C Lm R Co r f','vin n L C Lm L2 C2 R Co r f'].map(s=>s.split(' '))
const configs=keys.map((ks,m)=>Object.fromEntries(ks.map(k=>[k,!m&&k==='L'?45:fields[k][1]])))
let saved=structuredClone(configs)
function circuit(){
let coil='q6 -18 12 0q6 -18 12 0q6 -18 12 0',cap='h8m0 -10v20m6 -20v20m0 -10h8'
return '<svg viewBox="0 0 395 86" fill="none" stroke="#64d9c4" stroke-width="1.7"><rect x="3" y="25" width="57" height="49" rx="6"/><rect x="333" y="25" width="58" height="49" rx="6"/><path d="M60 35H89'+coil+(D?'H333':'h13'+cap+'H220v6q18 5 0 10q18 5 0 10v4M220 35h13'+(cl?coil+'h8'+cap:'')+'H333')+'M60 65H333"/><g fill="#b3cade" stroke="none" font-size="13" text-anchor="middle"><text x="31" y="54">全桥</text><text x="362" y="54">'+(D?'全桥′':'整流′')+'</text><text x="108" y="16">'+(D?'Lσ':'L₁')+'</text>'+(D?'<text x="225" y="23">iL →</text>':'<text x="149" y="16">C₁</text><text x="201" y="56">Lₘ</text>'+(cl?'<text x="251" y="16">L₂′</text><text x="289" y="16">C₂′</text>':''))+'</g></svg>'
}
function choose(m){
 ready=false;note('');$('#label').value='';clearTimeout(timer);token++;mode=m;D=m===0;cl=m===2;hover=scursor=null
 shellTab(m)
 $('#lab').hidden=$('#tools').hidden=m===3;$('#buck').hidden=m!==3
 station.hide();$('#twin').hidden=true
 $('#book').hidden=m!==5
 research.hide();$('#research').hidden=m!==6
 designer.hide();$('#designer').hidden=m!==7
 board.hide();$('#circuitboard').hidden=m!==8
 $('#plus23').hidden=m!==10;$('#pilot').hidden=m!==9;if(m===10){twin.hide();$('#book').hidden=$('#lab').hidden=$('#tools').hidden=true;Pro.show();return}if(m===9){twin.hide();$('#book').hidden=$('#lab').hidden=$('#tools').hidden=true;ready=false;window.scrollTo(0,0);return}
 if(m===8){twin.hide();$('#book').hidden=$('#lab').hidden=$('#tools').hidden=true;ready=false;board.show();return}
 if(m===7){twin.hide();$('#book').hidden=$('#lab').hidden=$('#tools').hidden=true;ready=false;designer.show();return}
 if(m===6){twin.hide();$('#book').hidden=$('#lab').hidden=$('#tools').hidden=true;ready=false;research.show();window.scrollTo(0,0);return}
 if(m===5){twin.hide();$('#lab').hidden=$('#tools').hidden=true;ready=false;book.show();return}
 if(m===4){$('#lab').hidden=$('#tools').hidden=true;ready=false;station.show();return}
 twin.hide()
 if(m===3)return
 q=saved[m];axis=D?'phi':'f'
 $('#title').textContent=['双有源桥 · 单移相控制','LLC · 全桥谐振变换器','CLLC · 双侧谐振变换器'][m]
 $('#sub').textContent=D?'双向功率传输　/　双端恒压　/　分段解析积分':'正向传输　/　全波整流与阻性负载　/　开关时域与基波近似'
 $('#circuit').innerHTML=circuit()
 $('#fields').innerHTML=keys[m].map(k=>{
 let [label,v,u,min,max]=fields[k];if(D&&k==='L')label='总漏感 Lσ'
 return '<label>'+label+'<input type=number step=any id="p'+k+'" min="'+min+'" max="'+max+'" title="'+min+' ～ '+max+'" value="'+q[k]+'" required><small>'+u+'</small></label>'}).join('')
 $('#fields').oninput=()=>{clearTimeout(timer);token++;ready=false;$('#warn').textContent='正在检查输入…';timer=setTimeout(run,230)}
 $('#precision').hidden=D;$('#axis').textContent=D?'拖动移相角':'拖动频率';$('#bounds').textContent=D?'−90° ～ 90°':'50 ～ 200 kHz'
 Object.assign($('#slider'),{min:fields[axis][3],max:fields[axis][4],step:0.1,value:q[axis]})
 $('#note').textContent=D?'φ > 0 表示原边领先，向副边送电。负值为反向传输。电感电流以原边为准。':'带撇号的量已折算至原边。负载与输出电容使用副边实际值。悬停输入框查看范围。'
 $('#extra').innerHTML=D?'<h3>按功率反求移相</h3><p id=range></p><div class=row><input style="width:42%" aria-label="目标功率 W" type=number value=2000 id=target>W<button>求解 φ</button></div>':'<h3>谐振频率</h3><p id=res></p><button>跳至原边谐振点</button>'
 $('#extra button').onclick=D?solve:()=>setAxis(fr(q.L,q.C))
 series=D?[[[1,'原边桥压','V'],[2,'副边桥压′','V']],[[3,'电感电流','A']],[[4,'副边瞬时功率','W']]]:[[[2,'原边电流','A'],[3,'励磁电流','A'],[4,'整流侧电流′','A']],[[5,'原边电容','V'],...(cl?[[7,'副边电容′','V']]:[])],[[6,'输出电压','V']],[[1,'原边桥压','V']]]
 $('#channel').innerHTML=(D?['双桥电压','电感电流','瞬时功率']:['谐振电流','谐振电容电压','输出纹波','桥臂电压']).map(v=>'<option>'+v+'</option>').join('')
 $('#channel').selectedIndex=D?1:0;setup()
 $('#scanTitle').textContent=D?'移相角与功率 · W':'归一化增益 · nVo / Vin'
 $('#math').innerHTML=D?'<p>理想全桥均为 50% 占空比，n = Nₚ/Nₛ，Lσ 含折算后的外置电感。di/dt = (v₁ − nv₂)/Lσ，以 i(t + T/2) = −i(t) 消除直流偏置。按各段线性波形精确积分功率和电流平方。令 d = φ/180°，P = Vin·nVo·d(1 − |d|)/(2fLσ)。反求限定在单调支路 ±90°。扫描点来自分段积分，曲线为功率公式。波形 CSV 在跳变处保留左右极限。</p>':'<p>所有方程使用 SI 单位，内部换算为 μs、μH、μF。全桥施加 ±Vin。L₁ di₁/dt = u − r i₁ − vC₁ − vm，Lm dim/dt = vm，i₂′ = i₁ − im，C₁ dvC₁/dt = i₁。Co dvo/dt = n|i₂′| − vo/R。</p><p>'+(cl?'L₂′ = n²L₂，C₂′ = C₂/n²。L₂′ di₂′/dt = vm − vC₂′ − sign(i₂′) nvo，C₂′ dvC₂′/dt = i₂′。':'LLC 省略副边谐振支路，导通时 vm = sign(i₂′) nvo。')+'整流截止时 i₂′ = 0，开路整流端电压绝对值超过 nvo 后重新导通。初态仅输出电容按 FHA 电压预充，其余为零。</p><p>FHA 令 Rac = 8n²R/π²，Z₁ = r + jωL₁ + 1/(jωC₁)，Zm = jωLm，Z₂ = Rac'+(cl?' + jωL₂′ + 1/(jωC₂′)':'')+'。增益 |Rac / [Z₂ + Z₁(1 + Z₂/Zm)]|。扫频曲线为基波估计，散点为独立开关求解。功率残差 = |Pin − Pout − r I₁,rms²| / max(|Pin|, 1 W)。</p>'
 run()
}
function reset(){saved[mode]={...configs[mode]};choose(mode)}
function setAxis(v){if(!Number.isFinite(v)||v<fields[axis][3]||v>fields[axis][4])return $('#warn').textContent='超出扫描范围，请修改参数。'
 $('#p'+axis).value=fmt(v,7);run()}
function solve(){
 let el=$('#target'),v=el.valueAsNumber/q.max
 if(!ready||!Number.isFinite(v)||Math.abs(v)>1)return $('#warn').textContent='请先检查工况和目标功率范围。'
 setAxis(Math.sign(v)*90*(1-Math.sqrt(1-Math.abs(v))))
}
const fr=(l,c)=>1e3/(2*PI*Math.sqrt(l*c/1000))
$('#slider').oninput=e=>{$('#p'+axis).value=e.target.value;$('#fields').oninput()}
$('#steps').onchange=run
$('#channel').onchange=()=>plot()
function run(){
 clearTimeout(timer);const id=++token;ready=false
 for(let k of keys[mode])if(!$('#p'+k).checkValidity()){ $('#warn').textContent='数值超出范围或为空。图表保留上次结果。';return }
 for(let k of keys[mode])q[k]=+$('#p'+k).value
 $('#slider').value=q[axis];$('#warn').textContent=''
 const N=+$('#steps').value
 z=D?dab(q):tank(q,cl,N)
 if(!Number.isFinite(z.p)||(!D&&z.vo<=0)){
 $('#warn').textContent='积分异常，请减小步长或调整电路参数。'
 $('#panel').style.opacity='.25';return
}
$('#panel').style.opacity='1'
let cards,audit,pass,comment
 if(D){
 q.max=q.vin*q.n*q.vout*1000/(8*q.f*q.L)
 $('#range').textContent='可调范围 ±'+fmt(q.max)+' W'
 cards=[['传输功率',z.p,'W'],['电感有效值',z.rms,'A'],['峰值电流',z.pk,'A'],['移相时长',q.phi*z.T/360,'μs']]
 pass=Math.abs(z.p-z.theory)<1e-7
 audit=[['解析功率',fmt(z.theory,4)+' W'],['积分功率',fmt(z.p,4)+' W'],['绝对误差',Math.abs(z.p-z.theory).toExponential(2)+' W'],['功率上限',fmt(q.max)+' W']]
 comment=q.phi===0?'移相为零时，有功功率为零。桥压幅值失配仍会产生环流。':(q.phi>0?'原边 → 副边':'副边 → 原边')+'，当前功率为上限的 '+fmt(100*Math.abs(z.p)/q.max,1)+'%。'
 }else{
 $('#res').innerHTML='原边串联　<b>'+fmt(fr(q.L,q.C))+' kHz</b>'+(cl?'<br>副边串联　<b>'+fmt(fr(q.L2,q.C2))+' kHz</b>':'')
 const fine=tank(q,cl,N*2),delta=Math.abs(z.vo/fine.vo-1)*100
 z.delta=delta;z.fine=fine.vo
 pass=z.ok&&fine.ok&&z.bal<.5&&delta<.5
 cards=[['输出电压',z.vo,'V'],['输出功率',z.p,'W'],['原边有效值',z.rms,'A'],['峰值电流',z.pk,'A']]
 audit=[['周期残差 · '+z.cycle+' 周期',z.err.toExponential(2)],['功率残差',fmt(z.bal,5)+'%'],['半步长电压',fmt(fine.vo,4)+' V'],['步长相对差',fmt(delta,5)+'%'],['FHA 输出',fmt(z.F.vo,3)+' V']]
 comment='基波估计比时域值'+(z.F.vo>=z.vo?'高':'低')+' '+fmt(Math.abs(z.F.vo/z.vo-1)*100)+'%。'
 if(!pass)$('#warn').textContent=(!z.ok||!fine.ok?'未达到周期稳态':'步长或功率残差超限')+'，当前结果仅供诊断。'
 }
 z.pass=pass;ready=true
 $('#cards').innerHTML=cards.map(([s,v,u])=>'<div class=tile><small>'+s+'</small><div>'+fmt(v,3)+' <span>'+u+'</span></div></div>').join('')
 $('#audit').innerHTML=audit.map(([s,v])=>'<div class=row>'+s+'<strong>'+v+'</strong></div>').join('')+'<p>'+comment+'</p>'
 $('#status').className=pass?'mint':'gold';$('#status').textContent=pass?'✓ 通过':'待复核'
 $('#period').textContent='　'+(D?'1':'2')+' T · '+fmt(z.T,3)+' μs / T'
 sweep=Array.from({length:181},(_,i)=>{let v=D?i-90:50+150*i/180;return [v,D?dab({...q,phi:v},false).theory:fha({...q,f:v},cl).g]})
 points=[];$('#export').disabled=true;hover=scursor=null;marks=marks.map(v=>v>z.rows.at(-1)[0]?null:v);plot();drawSweep()
 function scan(){
 if(id!==token)return
 let v=D?-90+10*points.length:50+10*points.length
 let a=D?dab({...q,phi:v},false):tank({...q,f:v},cl,N)
 points.push([v,D?a.p:a.g,D||a.ok&&a.bal<.5&&a.vo>0,a.rms,D?0:a.bal,D?0:a.err,a.p])
 let end=v===(D?90:200)
 $('#progress').textContent=end?'点击图表切换工况':'计算中 '+points.length
 drawSweep();if(!end)setTimeout(scan,5);else $('#export').disabled=false
 }
 scan()
}


function chart(id,all,lines,pts,cur,unit,low,high){
 let c=$(id),g=c.getContext('2d'),W=c.clientWidth,H=c.clientHeight,S=Math.max(2,devicePixelRatio),a=all[0][0],b=all.at(-1)[0],l=W<450?53:64,r=W-17
 c.width=W*S;c.height=H*S;g.scale(S,S);g.fillStyle='#101b28';g.fillRect(0,0,W,H)
 let vals=lines.flatMap(([k])=>all.map(p=>p[k])).concat(pts.map(p=>p[1]))
 let min=Math.min(...vals),max=Math.max(...vals),pad=(max-min||1)*.12
 min-=pad;max+=pad
 let X=x=>l+(r-l)*(x-a)/(b-a),Y=y=>15+(H-50)*(max-y)/(max-min)
 c.valueAt=x=>a+(b-a)*Math.min(1,Math.max(0,(x-l)/(r-l)))
 function line(x,y,u,v,color){g.beginPath();g.strokeStyle=color;g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 g.font='12px Consolas';g.textAlign='right';g.fillStyle='#9eb1c6'
 for(let k=0;k<=4;k++){
 let v=min+(max-min)*k/4,y=Y(v);line(l,y,r,y,'#283849');g.fillText(fmt(v,max-min<.1?5:max-min<10?3:2),l-7,y+4,l-8)}
 g.textAlign='center'
 for(let k=0;k<=6;k++){
 let t=a+(b-a)*k/6;line(X(t),15,X(t),H-35,'#243446');g.fillText(fmt(t,2),X(t),H-13,42)}
 g.fillText(unit,l/2,H-13)
 if(min<0&&max>0)line(l,Y(0),r,Y(0),'#53677b')
 lines.forEach(([key],i)=>{
 g.strokeStyle=[mint,gold,blue][i];g.lineWidth=1.8;g.beginPath()
 let prev
 for(let p of all){
 if(prev&&key===1&&id==='#scope'&&!D&&prev[1]!==p[1])g.lineTo(X(p[0]),Y(prev[1]))
 g.lineTo(X(p[0]),Y(p[key]));prev=p}
 g.stroke()})
 for(let [x,y,ok] of pts){g.beginPath();g.fillStyle=ok?gold:'#ff626a';g.arc(X(x),Y(y),3,0,2*PI);g.fill()}
 g.lineWidth=1;line(X(cur),15,X(cur),H-35,'#e1eaf4aa')
}
function drawSweep(){
 if(!ready||mode===3)return
 chart('#sweep',sweep,[[1]],points.filter(p=>Number.isFinite(p[1])),scursor??q[axis],D?'°':'kHz')
 let bad=points.filter(v=>!v[2]).length
 $('#hint').innerHTML='<b>━ '+(D?'解析':'FHA')+'</b>　<span class=gold>● '+(D?'积分':'开关仿真')+'</span>'+(bad?'　<span style="color:#ff8187">● '+bad+' 点待复核</span>':'')+(scursor!==null?'　'+fmt(scursor,1)+(D?'°':' kHz'):'')
}
for(let name of ['sweep']){
 let c=$('#'+name)
 c.onpointermove=e=>{if(!ready)return;if(name==='scope'){hover=c.valueAt(e.offsetX);plot()}else{scursor=c.valueAt(e.offsetX);drawSweep()}}
 c.onpointerleave=()=>{hover=scursor=null;plot()}
}
$('#sweep').onclick=e=>{if(ready)setAxis(Math.round(e.currentTarget.valueAt(e.offsetX)*10)/10)}
window.addEventListener('resize',()=>{plot();drawSweep()})
const filename=()=>names[mode]+'_'+q.f+'kHz'+(D?'_'+q.phi+'deg':'')
function writeFile(s,data){
 let a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=filename()+s;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
function save(){if(ready)writeFile('.json',JSON.stringify({version:2,model:names[mode],params:Object.fromEntries(keys[mode].map(k=>[k,q[k]])),units:Object.fromEntries(keys[mode].map(k=>[k,fields[k][2]])),steps:+$('#steps').value,results:{...z,rows:undefined}},null,2))}
$('#file').onchange=async e=>{
 try{
 let data=JSON.parse(await e.target.files[0].text()),m=names.indexOf(data.model)
 if(data.version!==2||!keys[m]||![256,512,1024].includes(data.steps)||!keys[m].every(k=>Number.isFinite(data.params[k])&&data.params[k]>=fields[k][3]&&data.params[k]<=fields[k][4]))throw Error()
 saved[m]=Object.fromEntries(keys[m].map(k=>[k,data.params[k]]));$('#steps').value=data.steps;choose(m)
 }catch{$('#warn').textContent='请选择本平台导出的有效工况 JSON。'}finally{e.target.value=''}
}
function waveCSV(){if(ready)writeFile('_wave.csv',(D?'time_us,V1_V,V2_ref_V,IL_A,P2_W':'time_us,bridge_V,I1_A,Im_A,I2_ref_A,VC1_V,Vo_V,VC2_ref_V')+',check_pass\n'+z.rows.map(p=>p.join(',')+','+z.pass).join('\n'))}
function scanCSV(){if(ready)writeFile('_scan.csv',(D?'phi_deg,P_integral_W,valid,Irms_A,balance_pct,period_error,P_W,P_formula_W':'f_kHz,gain_sw,period_and_balance_pass,Irms_A,balance_pct,period_error,Pout_W,gain_FHA')+'\n'+points.map(p=>p.join(',')+','+(D?dab({...q,phi:p[0]},false).theory:fha({...q,f:p[0]},cl).g)).join('\n'))}
let selected,ref=null,marks=[null,null],which=0,point=null,range=[],lastMode=-1
const palette=['#63e5c5','#f8b865','#88afff','#e49dff','#ff8498','#7cdff8','#e2df79']
function channels(){return series.flat()}
function setup(){
 if(lastMode!==mode){ref=null;lastMode=mode}
 selected=D?[1,2,3]:[2,3,4];resetScope()
}
function resetScope(){
 marks=[null,null];which=0;point=null;$('#mag').value=1;$('#zoom').value=0
}
function nearest(rows,t){
 let l=0,r=rows.length-1
 while(l<r){let m=(l+r)>>1;if(rows[m][0]<t)l=m+1;else r=m}
 return l&&t-rows[l-1][0]<rows[l][0]-t?rows[l-1]:rows[l]
}
function stats(rows,k){
 let min=Infinity,max=-Infinity,sum=0
 rows.forEach((p,i)=>{let v=p[k],n=rows[i+1]||p
 min=Math.min(min,v);max=Math.max(max,v)
 sum+=(n[0]-p[0])*(k===1?v*v:(v*v+n[k]*v+n[k]*n[k])/3)})
 return [min,max,Math.sqrt(sum/(rows.at(-1)[0]-rows[0][0]))]
}
function plot(){
 if(!ready||mode>2)return
 let c=$('#scope'),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,S=Math.max(2,devicePixelRatio),left=w<550?63:91,right=w-19
 if(!w)return
 c.width=w*S;c.height=h*S;g.scale(S,S);g.fillStyle='#09121d';g.fillRect(0,0,w,h)
 let rows=z.rows,end=rows.at(-1)[0],mag=+$('#mag').value,span=end/mag,a=(end-span)*$('#zoom').value/1000,b=a+span
 range=[a,b,left,right];$('#zoom').disabled=mag===1
 let X=t=>left+(right-left)*(t-a)/span
 function line(x,y,u,v,col){g.beginPath();g.strokeStyle=col;g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 function label(s,x,y,col,align='center',max=100){g.fillStyle=col;g.textAlign=align;g.fillText(s,x,y,max)}
 g.font='12px Consolas,"Microsoft YaHei"'
 let lines=channels().filter(([k])=>selected.includes(k)),height=(h-28)/lines.length
 for(let i=0;i<=8;i++){let t=a+span*i/8;line(X(t),0,X(t),h-25,'#223346');if(w>530||i%2===0)label(fmt(t,3),X(t),h-7,'#9db3c9','center',45)}
 label('μs',left-10,h-7,'#91a7be','right')
 let measures=[]
 lines.forEach(([k,n,u],j)=>{
 let color=palette[k-1],top=height*j,base=top+height/2,t=stats(rows,k),lo=t[0],hi=t[1]
 if(ref){let v=stats(ref.rows,k);lo=Math.min(lo,v[0]);hi=Math.max(hi,v[1])}
 let pad=(hi-lo)*.12||Math.max(1,Math.abs(hi)*.05);hi+=pad;lo-=pad
 let Y=v=>top+4+(height-8)*(hi-v)/(hi-lo)
 line(left,top,right,top,'#32445a');line(left,base,right,base,'#1b2a39')
 if(hi>0&&lo<0)line(left,Y(0),right,Y(0),'#425166')
 label('CH'+k+' / '+u,left-9,base+4,color,'right',left-14)
 if(height>57){label(fmt(hi-pad,3),left-9,top+15,'#91a4bb','right',left-13);label(fmt(lo+pad,3),left-9,top+height-6,'#91a4bb','right',left-13)}
 function wave(data,ghost){
 g.save();g.beginPath();g.rect(left,top,right-left,height);g.clip();g.lineWidth=ghost?1.25:1.8;g.strokeStyle=ghost?'#d4deeb88':color;g.setLineDash(ghost?[5,4]:[]);g.beginPath()
 let prev
 for(let p of data){if(prev&&k===1&&p[k]!==prev[k])g.lineTo(X(p[0]),Y(prev[k]));g.lineTo(X(p[0]),Y(p[k]));prev=p}
 g.stroke();g.restore()
 }
 if(ref)wave(ref.rows,true);wave(rows,false)
 measures.push('<span style="color:'+color+'">CH'+k+'</span>　RMS '+fmt(t[2],3)+'　峰峰值 '+fmt(t[1]-t[0],3)+' '+u)
 })
 for(let [i,v] of [...marks,point].entries())if(v!=null&&v>=a&&v<=b){
 let col=['#ffbd70','#7db0ff','#c4d3ec99'][i];line(X(v),0,X(v),h-24,col)
 if(i<2)label('AB'[i],X(v)+6,12,col)}
 let val=point??marks[1]??marks[0]??a,p=nearest(rows,val)
 $('#trace').textContent='t '+fmt(p[0],5)+' μs　'+lines.map(([k,n,u])=>'CH'+k+' '+fmt(p[k],3)+' '+u).join('　')
 let text=marks.map((v,i)=>v===null?'':'AB'[i]+' '+fmt(v,5)+' μs').filter(Boolean)
 if(marks.every(x=>x!=null)){
 let dt=Math.abs(marks[1]-marks[0]),[p1,p2]=marks.map(x=>nearest(rows,x))
 text.push('Δt '+fmt(dt,5)+' μs',...(dt?['1/Δt '+fmt(1000/dt,2)+' kHz']:[]),...lines.map(([k,n,u])=>'ΔCH'+k+' '+fmt(p2[k]-p1[k],3)+' '+u))
 }
 $('#meter').innerHTML=measures.join('　　 ')+(text.length?'<br><b>'+text.join('　')+'</b>':'')
 $('#release').hidden=!ref;$('#refinfo').textContent=ref?'灰色虚线 · '+ref.label+'　按实际时间叠加':''
 $('#legend').innerHTML=channels().map(([k,n,u])=>'<button style="--ink:'+palette[k-1]+'" class="'+(selected.includes(k)?'in':'')+'" data-channel="'+k+'">CH'+k+' '+n+'</button>').join('')
 for(const b of document.querySelectorAll('#legend [data-channel]'))b.onclick=()=>toggleCh(+b.dataset.channel)
 $('#mark').textContent='游标 '+'AB'[which]
}
function toggleCh(k){
 if(selected.includes(k)){if(selected.length>1)selected=selected.filter(x=>x!==k)}
 else selected.push(k)
 plot()
}
function onScope(e){let [a,b,l,r]=range;return a+(b-a)*Math.max(0,Math.min(1,(e.offsetX-l)/(r-l)))}
$('#scope').onpointermove=e=>{point=onScope(e);plot()}
$('#scope').onpointerleave=()=>{point=null;plot()}
$('#scope').onclick=e=>{marks[which]=onScope(e);which=1-which;plot()}
$('#scope').onwheel=e=>{
 e.preventDefault();let m=$('#mag'),t=onScope(e),end=z.rows.at(-1)[0],frac=(t-range[0])/(range[1]-range[0])
 m.selectedIndex=Math.max(0,Math.min(4,m.selectedIndex+(e.deltaY<0?1:-1)))
 let span=end/m.value;$('#zoom').value=end===span?0:(t-span*frac)*1000/(end-span);plot()
}
$('#mark').onclick=()=>{which=1-which;plot()}
$('#unmark').onclick=()=>{resetScope();plot()}
$('#zoom').oninput=$('#mag').onchange=()=>plot()
$('#full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await $('#deck').requestFullscreen()}
document.onfullscreenchange=()=>{$('#full').textContent=document.fullscreenElement?'退出全屏':'全屏';plot()}
$('#hold').onclick=()=>{if(ready){ref={rows:z.rows,label:filename()+' · '+fmt(z.p)+' W'};plot()}}
$('#release').onclick=()=>{ref=null;plot()}
const storageKey='pulse-studio-v4'
let library=[]
try{library=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{}
const note=s=>$('#notice').textContent=s
function shelf(){
 $('#shelf').replaceChildren(...(library.length?library.map(v=>new Option(names[v.m]+' · '+v.label)): [new Option('暂无实验记录')]))
 $('#drop').disabled=$('#open').disabled=!library.length
}
function persist(items){
 try{localStorage.setItem(storageKey,JSON.stringify(items));library=items;shelf();return true}catch{note('本地存储不可用，请使用导出工况。');return false}
}
$('#store').onclick=()=>{
 if(!ready)return note('先完成参数计算。')
 let label=$('#label').value.trim()||new Date().toLocaleString('zh-CN')
 let v={m:mode,q:{...q},steps:$('#steps').value,label,selected,marks:[...marks],mag:$('#mag').value,pos:$('#zoom').value}
 if(persist([v,...library]))note('已在本机保存 '+label+' · 跨设备使用请导出工况 JSON。')
}
$('#open').onclick=()=>{
 let v=library[$('#shelf').selectedIndex]
 if(!v)return
 saved[v.m]={...v.q};$('#steps').value=v.steps;choose(v.m);$('#label').value=v.label
 selected=[...v.selected];marks=[...v.marks];$('#mag').value=v.mag;$('#zoom').value=v.pos;plot();note('已打开 '+v.label)
}
$('#drop').onclick=()=>{
 let j=$('#shelf').selectedIndex
 if(j>=0&&confirm('移除这条本机实验记录？')&&persist(library.filter((_,i)=>i!==j)))note('记录已移除。')
}
shelf()
function png(){
 if(!ready)return
 let c=document.createElement('canvas'),s=$('#scope');c.width=s.width;c.height=s.height+180
 let g=c.getContext('2d');g.fillStyle='#101b28';g.fillRect(0,0,c.width,c.height);g.fillStyle='#eef5ff';g.font='bold 27px Arial'
 g.fillText('PulseLab Studio   /   '+filename()+'   ·   '+(z.pass?'PASS':'CHECK'),30,43,c.width-60)
 g.font='22px Microsoft YaHei'
 g.fillText(channels().filter(([k])=>selected.includes(k)).map(([k,n,u])=>'CH'+k+' '+n+' ('+u+')').join('   '),30,89,c.width-60)
 g.drawImage(s,0,110);g.fillText($('#refinfo').textContent||$('#trace').textContent,30,c.height-23,c.width-60)
 c.toBlob(b=>writeFile('.png',b))
}

const innerBuck=__BUCK_HTML__;
document.querySelector('#buck').srcdoc=innerBuck.replace('</style>', 'body{background:#0c1017}header{border:none;padding:0 0 10px}header strong{display:none}section,aside,details,button{border:0;border-radius:14px}section,aside,details{background:#151d28}button{border-radius:9px}button.on{background:#13302e}</style>');
const twin=(()=>{
const el=id=>document.getElementById(id),cols='t_s,vin_V,vout_V,n,f_kHz,phi_deg,pin_W,pout_W,irms_A',num=(x,n=2)=>x==null?'—':x.toFixed(n),colors=['#f2f6ff','#57e5c0','#ffbd70']
let hist=[],events=[],source='sim',active=false,playing=true,index=0,queue=[],seed=7,L=45,R=.08,burst=false,auto=true,theta=1,ro=.08,pl=10,pr=10,flag='',cursor=null,start=0,port=null,reader=null,session=0,bad=0,lastPaint=0
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296-.5}
function plant(t,phi,l,r){
 const vin=400+2*Math.sin(t*.51),vo=96+.25*Math.sin(t*.34),n=4,f=100,h=500/f,d=h*Math.abs(phi)/180,V=vo*n,s=phi<0?-1:1
 const segments=[[d,s*vin,-s*V],[h-d,vin,V]]
 function at(i,u,dt){return i+(u/r-i)*(-Math.expm1(-r*dt/l))}
 let i=0
 for(let [dt,a,b] of segments)i=at(i,a-b,dt)
 i=-i/(1+Math.exp(-r*h/l))
 let pin=0,pout=0,I=0
 for(let [dt,a,b] of segments){
 for(let [p,w] of [[-.7745966692414834,5/18],[0,4/9],[.7745966692414834,5/18]]){
 const j=at(i,a-b,dt*(1+p)/2),k=dt*w/h
 pin+=a*j*k;pout+=b*j*k;I+=j*j*k
 }
 i=at(i,a-b,dt)
 }
 return [t,vin,vo,n,f,phi,pin+random()*1.2,pout+random()*1.2,Math.sqrt(I)*(1+.004*random())]
}
function log(msg,t=hist.at(-1)?.t??0){
 events.unshift([t,msg]);events.length=Math.min(40,events.length)
 el('feed').innerHTML=events.map(([x,v])=>'<div class=event><time>'+num(x,2)+' s</time>'+v+'</div>').join('')
}
function ingest(row){
 let [t,vin,vout,n,f,phi,pin,pout,I]=row,d=phi/180,A=vin*n*vout*500/f*d*(1-Math.abs(d))
 const base=dab({vin,vout,n,f,phi,L:45},false),pred=k=>base.p*k
 let pre=pred(theta)-.5*ro*(base.rms*theta)**2,fixed=pred(1)-.04*base.rms**2,e=pout-pre
 let skip=Math.abs(e)>Math.max(100,.65*Math.abs(pre)),lambda=+el('lambda').value,adapt=el('adapt').checked
 let lu=false,ru=false
 if(!skip&&adapt){
 if(Math.abs(A/45)>=100){
 let x=A/45000,g=pl*x/(lambda+x*x*pl)
 theta=Math.max(.3,Math.min(4.5,theta+g*((pin+pout)/2000-x*theta)))
 pl=Math.max(1e-10,pl/(lambda+x*x*pl));lu=true
 }
 if(I>=3){
 let x=I*I/50,g=pr*x/(lambda+x*x*pr)
 ro=Math.max(0,Math.min(1,ro+g*((pin-pout)/50-x*ro)))
 pr=Math.max(1e-10,pr/(lambda+x*x*pr));ru=true
 }
 }
 let l=45/theta,r=ro*1000
 let status=skip?'功率残差超限，本帧未更新':!adapt?'辨识已冻结':(!lu||!ru)?'激励不足，部分或全部参数暂停更新':[(Math.abs(l/45-1)>.08?'电感偏移':''),(Math.abs(r/80-1)>.4?'等效电阻偏移':'')].filter(Boolean).join(' · ')||'参数在设定范围内'
 hist.push({row,t,pout,pre,fixed,e,ef:pout-fixed,l,r,I,il:base.rms*45/l,lt:source==='sim'?L:null,rt:source==='sim'?R*1000:null,lu,ru,skip,lambda,adapt})
 if(hist.length>50000)hist.shift()
 if(flag!==status){log(status,t);flag=status}
 index++
}
function simulate(){
 let t=index/10
 if(auto){
 if(index===60){L=51.75;log('模拟电感增加 15%',t)}
 if(index===150){R=.16;log('模拟电阻翻倍',t)}
 if(index===240){L=45;R=.08;log('模拟设备恢复标称值',t)}
 }
 let row=plant(t,+el('phase').value,L,R)
 if(burst){row[7]+=Math.abs(row[7])+900;burst=false;log('注入单帧功率尖峰',t)}
 ingest(row)
}
function clearState(kind){
 source=kind;hist=[];events=[];index=bad=0;seed=7;L=45;R=.08;burst=false;auto=true;theta=1;ro=.08;pl=pr=10;cursor=null;flag='';playing=true
 el('feed').innerHTML='';el('message').textContent='';el('phase').value=30;el('simOps').hidden=kind!=='sim'
 el('play').hidden=el('again').hidden=kind==='serial'
 el('origin').textContent={sim:'模拟设备 · 合成数据',csv:'CSV 回放 · 外部文件',serial:'串口 · 外部遥测'}[kind]
 el('obs').textContent=kind==='sim'?'模拟采样':'输入采样'
 start=performance.now()
 if(kind==='sim'){for(let j=0;j<37;j++)simulate()}
 if(kind==='csv')ingest(queue[0])
 draw()
}
function show(){
 active=true
 if(!hist.length&&source==='sim')clearState('sim')
 else draw()
}
function hide(){active=false;playing=false;if(port)close()}
function lineChart(id,data,defs,selected){
 let c=el(id),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight
 if(w<10)return
 c.width=w*2;c.height=h*2;g.scale(2,2)
 let vals=defs.flatMap(([k])=>data.map(o=>o[k])),lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max((hi-lo)*.16,Math.abs(hi)*.003,.05)
 lo-=pad;hi+=pad
 let a=data[0].t,b=data.at(-1).t;if(b===a)b=a+.1
 let X=t=>56+(w-76)*(t-a)/(b-a),Y=v=>14+(h-43)*(hi-v)/(hi-lo)
 function path(x,y,u,v,col){g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 g.fillStyle='#95abc1';g.textAlign='right';g.font='12px Consolas'
 for(let k=0;k<=4;k++){
 let v=lo+(hi-lo)*k/4;path(56,Y(v),w-20,Y(v),'#25364a');g.fillText(num(v,hi-lo<2?2:hi-lo<50?1:0),50,Y(v)+4,48)
 }
 g.textAlign='center'
 for(let k=0;k<=4;k++){let t=a+(b-a)*k/4;path(X(t),14,X(t),h-29,'#233448');g.fillText(num(t,b-a<1?2:1),X(t),h-8,43)}
 g.fillText('s',27,h-8)
 for(let [key,name,col] of defs){
 g.strokeStyle=colors[col];g.lineWidth=col===1?2:1.5;g.setLineDash(col===2?[5,4]:[]);g.beginPath()
 for(let p of data)g.lineTo(X(p.t),Y(p[key]))
 g.stroke();g.setLineDash([]);g.fillStyle=colors[col];g.beginPath();g.arc(X(selected.t),Y(selected[key]),3,0,Math.PI*2);g.fill()
 }
 path(X(selected.t),14,X(selected.t),h-29,'#abcce955')
 el(id==='power'?'pread':'tread').textContent=num(selected.t,3)+' s　'+defs.map(([k,v])=>v+' '+num(selected[k])).join('　')
}
function graphs(){
 if(!active||!hist.length)return
 let data=hist.slice(-300),time=cursor===null?data.at(-1).t:data[0].t+cursor*(data.at(-1).t-data[0].t)
 let sel=data.reduce((a,b)=>Math.abs(a.t-time)<Math.abs(b.t-time)?a:b)
 let defs=[[['lt','模拟真值',0],['l','估计值',1]],[['rt','模拟真值',0],['r','估计值',1]],[['ef','固定参数',2],['e','在线预测',1]],[['I','采样',0],['il','更新后模型',1]]][el('traceMode').selectedIndex].filter(([k])=>sel[k]!=null)
 el('legendT').innerHTML=defs.map(([,v,c])=>'<span style="color:'+colors[c]+'">'+v+'</span>').join('')
 lineChart('power',data,[['fixed','固定',2],['pout','采样',0],['pre','预测',1]],sel)
 lineChart('trend',data,defs,sel)
}
function draw(){
 if(!active)return
 let a=hist.at(-1)
 el('play').textContent=playing?'暂停':source==='csv'&&index>=queue.length?'重播':'继续'
 el('live').textContent=(playing?'● ':'Ⅱ ')+num(a?.t??0,2)+' s  /  '+index+' 帧'+(bad?' / 拒收 '+bad:'')
 el('angle').textContent=el('phase').value+'°'
 el('scenario').textContent=auto?'自动实验 · 6 s 电感上升，15 s 电阻翻倍，24 s 恢复。':'手动实验 · 自动事件已取消。'
 el('out').disabled=!a
 if(!a){for(let k of ['kpi','score','signal','pread','tread','condition','legendT'])el(k).textContent='';for(let k of ['power','trend'])el(k).width=1;return}
 let windowRows=hist.slice(-100),rmse=k=>Math.sqrt(windowRows.reduce((s,v)=>s+v[k]**2,0)/windowRows.length),on=rmse('e'),off=rmse('ef')
 el('kpi').innerHTML=[['副边采样功率',a.pout,'W','移相角 '+num(a.row[5],1)+'°'],['在线预测功率',a.pre,'W','残差 '+num(a.e)+' W'],['电感估计',a.l,'μH',a.lt===null?'标称 45 μH':'模拟真值 '+num(a.lt)+' μH'],['等效电阻估计',a.r,'mΩ',a.rt===null?'标称 80 mΩ':'模拟真值 '+num(a.rt,0)+' mΩ']].map(([label,v,u,s])=>'<div class=tile><small>'+label+'</small><div>'+num(v)+' <span>'+u+'</span></div><small>'+s+'</small></div>').join('')
 el('condition').textContent=a.skip?'拒收':a.lu&&a.ru?'更新中':a.lu||a.ru?'部分更新':'保持'
 el('signal').textContent=flag
 el('score').innerHTML='<small>功率 RMSE · 最近 '+windowRows.length+' 帧</small><div class=event>固定模型　<span class=gold>'+num(off)+' W</span></div><div class=event>在线模型　<b>'+num(on)+' W</b></div>'
 graphs()
}
function parse(s,prev){
 let fields=s.trim().split(',').slice(0,9),v=fields.map(Number)
 if(v.length!==9||fields.some(u=>!u.trim())||v.some(x=>!Number.isFinite(x)||Math.abs(x)>1e12)||v[0]<=prev||v[0]<0||v.slice(1,5).some(x=>x<1e-6||x>1e6)||Math.abs(v[5])>90||v[8]<0)throw Error('格式、时间顺序或数值范围有误')
 return v
}
function download(name,text){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
el('sample').onclick=()=>{
 let prev=seed;seed=7
 let rows=Array.from({length:300},(_,i)=>plant(i/10,30,i>=60&&i<240?51.75:45,i>=150&&i<240?.16:.08))
 seed=prev;download('DAB_synthetic',cols+'\n'+rows.map(v=>v.join(',')).join('\n'))
}
el('out').onclick=()=>download('DAB_'+source+'_log',cols+',source,pred_W,fixed_W,residual_W,L_est_uH,R_est_mohm,L_sim_uH,R_sim_mohm,update_L,update_R,rejected,lambda,adapt\n'+hist.map(x=>csvRow51([...x.row,source,x.pre,x.fixed,x.e,x.l,x.r,x.lt,x.rt,x.lu,x.ru,x.skip,x.lambda,x.adapt])).join('\n'))
el('import').onclick=()=>el('upload').click()
el('upload').onchange=async e=>{
 let file=e.target.files[0];e.target.value='';if(!file)return
 try{
 if(file.size>30e6)throw Error('文件超过 30 MB')
 let lines=(await file.text()).trim().split(/\r?\n/),h=lines.shift().trim().split(',').slice(0,9).join(',')
 if(h!==cols||!lines.length||lines.length>50000)throw Error('请核对表头和行数')
 let last=-1,arr=lines.map((s,i)=>{try{let v=parse(s,last);last=v[0];return v}catch{throw Error('第 '+(i+2)+' 行有误，请核对数值和时间顺序')}})
 await close();queue=arr;clearState('csv');el('message').textContent=file.name+' · '+arr.length+' 帧'
 }catch(err){el('message').textContent=err.message}
}
async function close(){
 session++;let rd=reader,p=port;reader=port=null
 if(source==='serial')playing=false
 try{await rd?.cancel()}catch{}
 try{await p?.close()}catch{}
 el('connect').textContent='选择串口'
 if(source==='serial'){el('origin').textContent='串口 · 已断开';draw()}
}
el('connect').onclick=async()=>{
 if(port){await close();return}
 if(!navigator.serial){el('message').textContent='此浏览器未提供 Web Serial，可在桌面 Edge 中打开本地文件，或使用 CSV。';return}
 let key=++session,local,rd
 try{
 local=await navigator.serial.requestPort()
 if(!active||key!==session)return
 await local.open({baudRate:+el('baud').value})
 if(!active||key!==session){await local.close();return}
 port=local;clearState('serial');el('connect').textContent='断开串口';el('message').textContent='已打开，等待有效遥测'
 reader=rd=local.readable.getReader();let buffer='',decoder=new TextDecoder()
 while(key===session){
 let {value,done}=await rd.read();if(done||key!==session)break
 buffer+=decoder.decode(value,{stream:true})
 let lines=buffer.split('\n');buffer=lines.pop()
 if(buffer.length>8192){buffer='';bad++}
 for(let s of lines){
 if(!s.trim()||s.trim()===cols)continue
 try{ingest(parse(s,hist.at(-1)?.t??-1))}catch{bad++}
 }
 el('message').textContent='有效 '+index+' 帧 · 拒收 '+bad+' 帧'
 }
 }catch(err){if(key===session)el('message').textContent='串口未连接或已中断 · '+err.message}
 finally{rd?.releaseLock();if(key===session&&port===local&&local)await close()}
}
el('play').onclick=()=>{
 if(source==='csv'&&index===queue.length)return clearState('csv')
 playing=!playing
 if(source==='csv'&&playing)start=performance.now()-1000*(hist.at(-1).t-queue[0][0])
 draw()
}
el('again').onclick=()=>clearState(source)
el('demo').onclick=async()=>{await close();clearState('sim')}
el('traceMode').onchange=graphs
el('phase').oninput=()=>{auto=false;draw()}
for(let [id,action] of Object.entries({shift:()=>L=51.75,heat:()=>R=.16,spike:()=>burst=true,normal:()=>{L=45;R=.08;burst=false}})){
 el(id).onclick=()=>{auto=false;action();log('手动实验 · '+el(id).textContent);if(!playing)simulate();draw()}
}
for(let id of ['power','trend']){
 let c=el(id)
 c.onpointermove=e=>{cursor=Math.max(0,Math.min(1,(e.offsetX-56)/(c.clientWidth-76)));graphs()}
 c.onpointerleave=()=>{cursor=null;graphs()}
}
window.addEventListener('resize',graphs)
setInterval(()=>{
 if(!active||!playing)return
 if(source==='sim')simulate()
 if(source==='csv'){
 let now=queue[0][0]+(performance.now()-start)/1000
 while(index<queue.length&&queue[index][0]<=now)ingest(queue[index])
 if(index===queue.length)playing=false
 }
 draw()
},100)
return {show,hide}
})()

const book=(()=>{
const $=id=>document.getElementById('b'+id),pi=Math.PI,sin=Math.sin,abs=Math.abs,sqrt=Math.sqrt,exp=Math.exp,avg=a=>a.reduce((u,v)=>u+v,0)/a.length,rms=a=>sqrt(avg(a.map(v=>v*v))),pp=a=>Math.max(...a)-Math.min(...a),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i/n,i)),fmt=x=>x===0?'0':abs(x)<.001||abs(x)>=1e6?x.toExponential(3):String(+x.toPrecision(5))
const cats=['直流变换','隔离电源','整流与交流','逆变与驱动','滤波与谐振','放大与信号','基础与传感','定时与供电']
let db=[],group=0
const add=(name,use,type,params,solve,guide)=>db.push({id:db.length,name,use,type,params,solve,guide,group})
const param=(name,v,u='',min=1e-6,max=1e6)=>[name,v,u,min,max]
const V=(v=12,n='输入电压')=>param(n,v,'V'),R=(v=10,n='负载电阻')=>param(n,v,'Ω'),L=(v=100,n='电感')=>param(n,v,'μH'),C=(v=100,n='电容')=>param(n,v,'μF'),F=(v=100)=>param('开关频率',v,'kHz',.1,2000),D=(v=40)=>param('占空比',v,'%',1,95),N=()=>param('匝比 Np/Ns',4,'',.01,500),A=(v=50)=>param('交流频率',v,'Hz',1,10000),P=(v=12)=>param('输入有效值',v,'V'),G=(v=1000,n='信号频率')=>param(n,v,'Hz',.01,1e7)
const result=(metrics,axis,labels,rows,tip='')=>({metrics,axis,labels,rows,tip})
const time=(m,l,rows,tip)=>result(m,'时间 / ms',l,rows,tip)
const dc=(metrics,label,x,y,tip)=>result(metrics,label,[x],y,tip)
const guideCCM='理想连续导通，输出电压视为恒定。按电感伏秒平衡计算每相三角电流。负谷值表示超出二极管型 CCM 范围。'
function existing(m,name,use){add(name,use,'专用实验',[],null,m)}
existing(3,'Buck 同步降压','高压变低压 · 突加负载、稳压与控制整定')
for(let [name,use,mode,n] of [
 ['Buck 降压','直流降压 · 看电感纹波','buck',1],['Boost 升压','低压变高压 · 电池升压','boost',1],['反相 Buck-Boost','正电源产生负电压 · 升降压','bb',1],
 ['两相交错 Buck','大电流降压 · 比较两相纹波抵消','buck',2],['三相交错 Buck','多相降压 · 大电流供电','buck',3],['两相交错 Boost','升压 · 减小输入纹波','boost',2],['三相交错 Boost','多相升压 · 输入电流分担','boost',3],
 ['Flyback 反激','隔离升降压 · 励磁电流与匝比','fly',1],['Forward 正激','隔离降压 · 输出电感纹波','forward',1]]){
 let fly=mode==='fly',forward=mode==='forward',iso=fly||forward,buck=mode==='buck'||forward,boost=mode==='boost'
 if(iso)group=1
 add(name,use,'分段波形',[V(iso?48:24),D(),F(),L(fly?220:100,fly?'励磁电感':'每相电感'),R(boost?20:fly?4:forward?3:mode==="bb"?10:4),...(iso?[N()]:[])],([v,d,f,l,r,k=1])=>{
 d/=100;let T=1000/f,o=buck?v*d/k:boost?v/(1-d):v*d/(1-d)/k,mid=o/r/n/(buck?1:(1-d)*k),rip=(buck?v/k-o:v)*T*d/l
 let rows=seq(1201,(_,j)=>{let t=j/400,ia=seq(n,p=>{let a=(t+p)%1;return mid+rip*((a<d?a/d:(1-a)/(1-d))-.5)})
 return [t*T,...ia,...(n>1?[ia.reduce((a,b)=>a+b,0)]:[t%1<d?1:0])]})
 return result([['输出电压',mode==='bb'?-o:o,'V'],['输出功率',o*o/r,'W'],['每相峰值',mid+rip/2,'A'],[n>1?'合成纹波':'每相纹波',n>1?pp(rows.map(a=>a.at(-1))):rip,'A']], '时间 / μs',[...seq(n,(_,i)=>fly?'励磁电流 / A':'电感 '+(i+1)+' / A'),n>1?'合成电流 / A':'开关指令 / 0–1'],rows,(mid<rip/2?'电流谷值低于零，CCM 假设不成立。请增大电感、频率或加重负载。':'')+(forward&&d>.5?'等匝复位假设下占空比超出 50%。':''))
 },guideCCM+(forward?' 假设等匝复位，忽略励磁支路。':''))
}
existing(0,'DAB 双有源桥','双向充放电 · 移相角与传输功率')
existing(1,'LLC 谐振变换器','隔离电源 · 谐振扫频与电流')
existing(2,'CLLC 双侧谐振','双侧谐振网络 · 正向扫频')
for(let [name,use,fun,g] of [
 ['SEPIC','同极性升降压 · 宽输入供电',d=>d/(1-d),0],['Ćuk','负输出升降压 · 输入输出电感连续电流',d=>-d/(1-d),0],['Zeta','正输出升降压 · 输出侧电感',d=>d/(1-d),0],
 ['四开关非反相升降压','电池稳压 · 两对开关同步切换',d=>d/(1-d),0],['二次型 Boost','高增益升压 · 两级平方增益',d=>1/(1-d)**2,0],
 ['推挽变换器','隔离电源 · 中心抽头',d=>2*d,1],['半桥 PWM 变换器','隔离半桥 · 分压母线',d=>d,1],['全桥 PWM 变换器','隔离全桥 · 双极励磁',d=>2*d,1]]){
 group=g
 add(name,use,'静态估算',[V(g?48:12),param(g?'单管导通占比':'占空比',35,'%',1,g?49:85),R(),...(g?[N()]:[])],([v,d,r,k=1])=>{
 let o=v*fun(d/100)/k
 return dc([['输出电压',o,'V'],['电压增益',o/v,'倍'],['负载电流',o/r,'A'],['理想功率',o*o/r,'W']],'占空比 / %','输出 / V',seq(g?49:85,(_,i)=>[i+1,v*fun((i+1)/100)/k]))
 },'理想 CCM 增益曲线，忽略器件损耗、纹波、死区及磁复位限制。'+(g?'每周期两个有效脉冲，推挽匝比以导通半绕组计。':'按所示拓扑的理想占空比关系计算，不推断器件应力。'))
}
group=2
for(let [name,use,kind,cap] of [
 ['半波整流','单二极管 · 交流转直流',0,0],['全桥整流','四二极管 · 全波脉动直流',1,0],['中心抽头全波整流','双二极管 · 每半绕组输入',2,0],['三相六脉波整流','三相交流转直流 · 线电压包络',3,0],['半波整流 + 储能电容','电容滤波 · 观察放电纹波',0,1],['桥式整流 + 储能电容','直流母线 · 纹波与负载',1,1],['三相整流 + 储能电容','三相母线 · 电容滤波',3,1]]){
 let drops=kind===0||kind===2?1:2
 add(name,use,'时域波形',[param(kind===3?'相电压 RMS':kind===2?'半绕组 RMS':'输入 RMS',12,'V'),A(),R(100),param('单管压降',.7,'V',0,5),...(cap?[C(470)]:[])],([v,f,r,vd,c])=>{
 let peak=v*sqrt(2),hold=0,rows=[],decay=cap?exp(-1e6/(f*600*r*c)):0
 for(let j=-600;j<1800;j++){
 let t=j/600,a=2*pi*t,x=sin(a)*peak,vs=[x,peak*sin(a+2*pi/3),peak*sin(a-2*pi/3)],u=Math.max(0,(kind===3?Math.max(...vs)-Math.min(...vs):kind?abs(x):x)-vd*drops)
 hold=Math.max(hold*decay,u)
 if(j>=0)rows.push([1000*t/f,x,hold,hold/r])
 }
 let o=rows.map(z=>z[2])
 return time([['输出平均',avg(o),'V'],['纹波峰峰值',pp(o),'V'],['负载功率',rms(o)**2/r,'W'],['重复频率',f*(kind===3?6:kind?2:1),'Hz']],['输入相电压 / V','输出 / V','负载电流 / A'],rows)
 },'正弦电压源，恒压降二极管，阻性负载。电容按理想瞬时充电和 RC 放电建模，不计算浪涌电流。')
}
for(let [name,use,kind] of [['单相半控桥','晶闸管整流 · 控制平均电压',0],['双向可控硅调压','交流调光 · 阻性负载',1],['单相半波可控整流','晶闸管触发 · 单向调压',2]]){
 add(name,use,'分段波形',[P(),A(),R(),param('触发角',60,'°',0,180)],([v,f,r,a])=>{
 let rows=seq(1800,t=>{let x=sin(t*6*pi)*sqrt(2)*v,y=(t*6%1)>=a/180?(kind===0?abs(x):kind===1?x:Math.max(x,0)):0;return [t*3000/f,x,y,y/r]})
 let o=rows.map(x=>x[2]);return time([['平均电压',avg(o),'V'],['有效电压',rms(o),'V'],['功率',rms(o)**2/r,'W'],['负载 RMS',rms(o)/r,'A']],['输入 / V','输出 / V','电流 / A'],rows)
 },'理想开关，正弦输入，纯电阻负载，自然过零关断。')
}
group=3
for(let [name,use,type] of [['单相半桥逆变','方波交流 · 分裂母线',0],['单相全桥逆变','H 桥 · 方波交流',1],['双极性 SPWM','全桥逆变 · 正弦调制',2],['单极性 SPWM','全桥三电平输出 · 谐波对比',3],['三相 SPWM','电机驱动 · 星形浮动中性点',4],['三相六步逆变','方波驱动 · 180° 导通',5],['H 桥直流斩波','电机驱动 · 正反转电压',6]]){
 let pwm=type>=2&&type<=4,tri=type===4||type===5
 add(name,use,'开关仿真',[V(48),...(type===6?[D(70),F(10)]:[A()]),R(5),param('每相电感',5,'mH',.001,10000),...(pwm?[param('调制比',.8,'',0,1),param('载波比',21,'',3,60)]:[])],p=>{
 let [v,f,r,l,m,ratio]=p,d=0
 if(type===6){d=p[1]/100;f=p[2]*1000;r=p[3];l=p[4]}
 let count=2400,dt=1/f/count,k=exp(-dt*r*1000/l),data=seq(count,t=>{
 let car=4*abs((t*Math.round(ratio||1))%1-.5)-1,leg=x=>((abs(sin(2*pi*t+x))<1e-12?0:sin(2*pi*t+x))*(m??1)>=(pwm?car:0)?v/2:-v/2)
 let a=leg(0),b=leg(-2*pi/3),c=leg(2*pi/3)
 return [type===6?(t<d?v:-v):tri?a-(a+b+c)/3:type===0?a:type===3?a-leg(pi):2*a,a-b]})
 let i=0;for(let [u] of data)i=k*i+(1-k)*u/r
 i/=-Math.expm1(-r*1000/(f*l))
 let rows=data.map(([u,line],j)=>{let row=[1000*j*dt,u,i,...tri?[line]:[]];i=k*i+(1-k)*u/r;return row}),out=rows.map(x=>x[1]),cur=rows.map(x=>x[2])
 return time([['电压 RMS',rms(out),'V'],['电流 RMS',rms(cur),'A'],['电阻总功率',(tri?3:1)*r*rms(cur)**2,'W'],['电流峰峰值',pp(cur),'A']],['负载相电压 / V','电流 / A',...tri?['线电压 AB / V']:[]],rows,pwm&&ratio!==Math.round(ratio)?'载波比按最近整数计算。':'')
 },'理想桥臂驱动串联 RL，每周期 2400 点，逐段指数积分至周期边界一致。三相按平衡负载，未含电机反电势、死区。')
}
group=4
for(let [name,use,kind] of [
 ['RC 低通','平滑噪声 · 保留低频','cl'],['RC 高通','隔直流 · 提取高频','ch'],['RL 低通','串联电感滤波 · 取电阻电压','rl'],['RL 高通','提取快速变化 · 取电感电压','rh'],
 ['RLC 低通','二阶滤波 · 电容输出','lp'],['RLC 高通','二阶滤波 · 电感输出','hp'],['RLC 带通','选频 · 电阻输出','bp'],['RLC 陷波','抑制指定频率 · 串联 LC 输出','bs'],
 ['LC 输出滤波','变换器输出 · 串 L 并联 C 与负载','lc'],['并联 RLC 选频','电流源激励 · 谐振阻抗','pr'],
 ['二阶有源低通','可调 Q 值 · 抑制高频','al'],['二阶有源高通','可调 Q 值 · 去除低频','ah'],['二阶有源带通','信号提取 · 中心频率','ab'],['二阶有源陷波','工频干扰抑制 · 50 Hz','an']]){
 let active=kind[0]==='a',rc=kind[0]==='c',rl=kind[0]==='r',one=rc||rl
 add(name,use,'幅相扫频',active?[G(kind==='an'?50:1000,'特征频率'),param('品质因数 Q',.707,'',.01,100)]:[R(rc?1000:20,'电阻'),...rc?[]:[L(1000)],...rl?[]:[C(.1)]],p=>{
 let [r,l,c]=p;l*=1e-6;c=(rc?p[1]:c)*1e-6
 let f0=active?r:(rc?1/(r*c):rl?r/l:1/sqrt(l*c))/(2*pi),Q=active?p[1]:one?1:(kind==='lc'||kind==='pr'?r*sqrt(c/l):sqrt(l/c)/r)
 let t=one?(kind[1]==='l'?'l':'h'):({lp:'l',hp:'h',bp:'b',bs:'n',lc:'l',pr:'b'}[kind]||kind[1])
 let rows=seq(801,(_,i)=>{
 let x=10**((i-400)/200),a=one?1:1-x*x,b=x/Q,u=t==='l'?1:t==='n'?1-x*x:t==='h'&&!one?-x*x:0,v=t==='b'||(one&&t==='h')?b:0
 let gain=Math.hypot(u,v)/Math.hypot(a,b),phase=Math.atan2(v*a-u*b,u*a+v*b)*180/pi
 return [x*f0,20*Math.log10(Math.max(1e-6,gain)),phase]})
 return result([['特征频率',f0,'Hz'],[one?'时间常数':'品质因数',one?1e6/(2*pi*f0):Q,one?'μs':''],['中心增益',rows[400][1],'dB'],['峰值增益',Math.max(...rows.map(x=>x[1])),'dB']],'频率 / Hz',['幅值 / dB','相位 / °'],rows,'对数频轴，零增益显示为 −120 dB，此处相位无定义。')
 },active?'标准二阶传递函数，单位通带增益，按 f₀ 和 Q 分析，不包含运放带宽。':kind==='pr'?'电流注入并联 RLC，显示相对电阻 R 的归一化阻抗 Z/R。':'理想无寄生网络，扫频覆盖特征频率的 0.01 至 100 倍。')
}
group=5
const peak=()=>V(1,'信号峰值'),res1=R(10000,'电阻 R1'),res2=R(20000,'电阻 R2'),rail=V(5,'对称电源 ±')
for(let [name,use,kind] of [
 ['反相放大器','运放 · 反相比例放大',0],['同相放大器','运放 · 高输入阻抗电压放大',1],['电压跟随器','运放 · 缓冲与隔离负载',2],['差分放大器','运放 · 传感器差分测量',3],['反相加法器','运放 · 两路信号求和',4],
 ['过零比较器','正弦转方波 · 检测过零',5],['施密特触发器','迟滞比较 · 消除阈值抖动',6],['理想积分器','运放 · 正弦稳态积分',7],['理想微分器','运放 · 正弦稳态微分',8],
 ['二极管双向限幅','保护信号 · 削波',9],['精密半波整流','运放 · 正半波提取',10],['精密全波整流','运放 · 绝对值电路',11],['可调阈值比较器','传感器电平检测',12]]){
 let gain=[0,1,3,4].includes(kind),diff=[7,8].includes(kind)
 add(name,use,'时域波形',[peak(),G(),rail,...gain?[res1,res2]:diff?[res1,C(.01)]:kind===6||kind===9||kind===12?[V(.4,'阈值')]:[],...[3,4].includes(kind)?[V(.25,'第二路直流')]:[]],([v,f,limit,r,b,offset])=>{
 let m=b/r,w=2*pi*f,state=-limit,rows=seq(1200,t=>{
 let x=v*sin(t*6*pi),y=v*Math.cos(t*6*pi),z=w*r*b*1e-6
 if(x>=r)state=limit;else if(x<=-r)state=-limit
 let raw=[-m*x,(1+m)*x,x,m*(x-offset),-m*(x+offset),x>=0?limit:-limit,state,y/z,-y*z,Math.min(r,Math.max(-r,x)),Math.max(0,x),abs(x),x>=r?limit:-limit][kind]
 return [3000*t/f,x,Math.max(-limit,Math.min(limit,raw))]})
 let o=rows.map(a=>a[2])
 return time([['输出峰峰值',pp(o),'V'],['有效值',rms(o),'V'],['平均值',avg(o),'V'],['触及电源轨',100*o.filter(x=>abs(x)>=limit).length/o.length,'%']],['输入 / V','输出 / V'],rows,kind===6&&v<r?'信号未超过阈值，初态保持低电平。':'')
 },['−R2/R1','1 + R2/R1','单位增益','匹配电阻比，(Vin − V2)R2/R1','两输入电阻均为 R1，反馈 R2','输入非负时输出高','对称阈值 ±Vth，初始低电平','−1/(sRC)，忽略直流漂移','−sRC','理想对称钳位','max(Vin, 0)','|Vin|','输入达到阈值时输出高'][kind]+'。理想器件，输出限制在 ±电源电压内，忽略带宽与压摆率。')
}
group=6
for(let [name,use,k] of [['RC 充电','上电延时 · 电容从零开始',0],['RC 放电','断电保持 · 初始电压释放',1],['RL 通电','线圈电流建立 · 时间常数',2],['RL 续流','线圈断电 · 理想续流二极管',3]]){
 add(name,use,'时域波形',[V(),R(k<2?1000:10),k<2?C():L(1000)],([v,r,c])=>{
 let tau=(k<2?r*c:c/r)*.001,rows=seq(601,(_,j)=>{let e=exp(-j/100);return [j*tau/100,k===0?v*(1-e):k===3?-v*e:v*e,v/r*(k===2?1-e:k===1?-e:e)]})
 return time([['时间常数',tau,'ms'],['5τ',5*tau,'ms'],['最大电流',v/r,'A'],['最大储能',.0005*c*(k<2?v*v:(v/r)**2),'mJ']],[k<2?'电容电压 / V':'电感电压 / V','支路电流 / A'],rows)
 },'理想一阶指数响应，RL 续流初始电流为 Vin/R，RC 放电电流按流入电容为正。')
}
const sweep=(max,f)=>seq(201,(_,i)=>[max*i/200,f(max*i/200)])
function estimate(name,use,params,fn,tip){add(name,use,'静态估算',params,fn,tip)}
estimate('分压器','电压采样 · ADC 量程',[V(),res1,res2,R(100000,'输入负载')],([v,a,b,r])=>{
 let x=b*r/(b+r),h=x/(a+x);return dc([['输出',h*v,'V'],['分压比',h,''],['输入电流',1000*v/(a+x),'mA'],['空载输出',v*b/(a+b),'V']],'输入 / V','输出 / V',sweep(v*2,u=>u*h))
},'上臂 R1，下臂 R2 与输入负载并联。')
estimate('LED 串联限流','指示灯 · 电阻选值',[V(5),V(2,'LED 正向压降'),param('目标电流',10,'mA')],([v,u,i])=>{
 if(v<=u)throw Error('输入必须高于 LED 压降。')
 let r=(v-u)*1000/i;return dc([['串联电阻',r,'Ω'],['电阻损耗',(v-u)*i,'mW'],['LED 功率',u*i,'mW']],'电源 / V','电流 / mA',sweep(2*v,x=>1000*Math.max(x-u,0)/r))
},'LED 使用恒压降估计。')
estimate('惠斯通电桥','应变片 · 微弱电阻变化',[V(5),R(350,'标称电阻'),param('单臂变化',1,'%',-50,50)],([v,r,d])=>{
 let fn=x=>1000*v*(.5-1/(2+x/100));return dc([['差分输出',fn(d),'mV'],['变化后阻值',r*(1+d/100),'Ω'],['零点灵敏度',v*2.5,'mV/%']],'变化 / %','差分 / mV',sweep(100,x=>fn(x-50)).map(([x,y])=>[x-50,y]))
},'三个固定桥臂，一侧上臂变化，输出为固定侧减变化侧。')
estimate('NTC 热敏分压','温度测量 · ADC 采样',[V(3.3),R(10000,'上拉电阻'),R(10000,'25°C 阻值'),param('B 值',3950,'K',100,10000),param('温度',25,'°C',-40,125)],([v,r,b,k,t])=>{
 let h=x=>b*exp(k*(1/(273.15+x)-1/298.15)),o=x=>v*h(x)/(r+h(x));return dc([['电阻',h(t),'Ω'],['采样电压',o(t),'V'],['局部斜率',5000*(o(t+.1)-o(t-.1)),'mV/°C']],'温度 / °C','输出 / V',sweep(165,x=>o(x-40)).map(([x,y])=>[x-40,y]))
},'NTC 接地，采用单一 B 值模型，忽略自热。')
estimate('分流电阻采样','电流检测 · 运放与 ADC',[param('电流',5,'A'),param('分流电阻',10,'mΩ'),param('放大倍数',20),V(3.3,'ADC 满量程')],([i,r,g,v])=>dc([['压降',i*r,'mV'],['损耗',i*i*r,'mW'],['放大输出',i*r*g/1000,'V'],['量程',v*1000/r/g,'A']],'电流 / A','ADC 输入 / V',sweep(i*2,x=>Math.min(v,x*r*g/1000)),i*r*g>1000*v?'放大输出超过 ADC 量程，图中按满量程截断。':''),'低侧采样，零失调理想放大器。')
group=7
for(let mono of [false,true]){
 add(mono?'555 单稳态':'555 无稳态',mono?'单次触发 · 定时脉冲':'时钟振荡器 · 连续方波','分段波形',[V(5),R(10000,'电阻 RA'),C(.1),...mono?[]:[R(20000,'电阻 RB')]],([v,r,c,b=0])=>{
 let hi=Math.log(mono?3:2)*(r+b)*c/1000,lo=Math.LN2*b*c/1000,T=hi+lo
 return time([['高电平',hi,'ms'],...mono?[]:[['低电平',lo,'ms'],['频率',1000/T,'Hz'],['占空比',hi/T*100,'%']]],['电容 / V','输出 / V'],seq(1200,t=>{
 let x=t*T*(mono?1.5:3),a=mono?x:x%T
 return [x,v*(a<hi?1-(mono?1:2/3)*exp(-a*1000/(r+b)/c):mono?0:2/3*exp(-(a-hi)*1000/b/c)),a<hi?v:0]}))
 },'理想阈值为 1/3 和 2/3 电源电压，忽略输出压降及开关延迟。')
}
add('PWM 转模拟电压','单片机 DAC · RC 平滑调速信号','分段波形',[V(3.3),D(),F(10),R(1000),C(1)],([v,d,f,r,c])=>{
 let T=1/f,tau=r*c/1000;d/=100
 let hi=v*Math.expm1(-T*d/tau)/Math.expm1(-T/tau),lo=hi*exp(-T*(1-d)/tau)
 return time([['平均输出',v*d,'V'],['纹波',1000*(hi-lo),'mV'],['时间常数',tau,'ms']],['PWM / V','输出 / V'],seq(1500,t=>{let x=t*5*T,a=x%T;return [x,a<T*d?v:0,a<T*d?v+(lo-v)*exp(-a/tau):hi*exp(-(a-d*T)/tau)]}))
},'稳态周期解，串联 R、并联 C，输出空载。')
estimate('LDO 线性稳压','低噪声降压 · 发热与效率',[V(5),V(3.3,'设定输出'),V(.25,'压差'),param('负载电流',.3,'A')],([v,u,d,i])=>{
 let o=x=>Math.min(u,Math.max(0,x-d));return dc([['输出',o(v),'V'],['损耗',(v-o(v))*i,'W'],['效率',100*o(v)/v,'%']],'输入 / V','输出 / V',sweep(Math.max(v,u+d)*1.4,o),u>o(v)?'压差不足，已失去稳压。':'')
},'忽略静态电流，固定压差模型，不估计温升。')
estimate('稳压管并联稳压','齐纳二极管 · 简易基准电压',[V(),V(5.1,'稳压值'),R(330,'串联电阻'),R(1000)],([v,z,r,l])=>{
 let o=x=>Math.min(z,x*l/(r+l)),i=Math.max(0,(v-o(v))/r-o(v)/l)
 return dc([['输出',o(v),'V'],['稳压管电流',i*1000,'mA'],['稳压管损耗',i*o(v)*1000,'mW']],'输入 / V','输出 / V',sweep(v*2,o),i<1e-9?'稳压管未进入稳压区。':'')
},'理想硬拐点，忽略动态电阻及最小稳压电流。')
estimate('恒流恒压 CC/CV','充电电源 · 限流与稳压切换',[V(5,'设定电压'),param('限流值',1,'A'),R(3)],([v,i,r])=>{
 let o=Math.min(i*r,v);return dc([['负载电压',o,'V'],['负载电流',o/r,'A'],['输出功率',o*o/r,'W'],['切换电阻',v/i,'Ω']],'电流 / A','电压 / V',[[0,v],[i,v],[i,0]],o<v?'当前为恒流区。':'当前为恒压区。')
},'理想电源伏安特性和阻性工作点，不包含电池化学模型或充电时序。')
add('超级电容恒流充电','储能 · 充电时间与能量','时域波形',[param('容量',10,'F'),V(2.5,'终止电压'),param('恒定电流',1,'A')],([c,v,i])=>result([['充电时间',c*v/i,'s'],['储能',c*v*v/2,'J'],['末端功率',v*i,'W']],'时间 / s',['电压 / V','储能 / J'],sweep(c*v/i,t=>i*t/c).map(([x,y])=>[x,y,c*y*y/2])),'从零电压开始的理想恒流源充电，忽略 ESR 和漏电。')
add('直流母线断电保持','储能电容 · 恒功率负载掉电','时域波形',[V(48,'初始电压'),V(36,'截止电压'),C(1000),param('负载功率',100,'W')],([v,u,c,p])=>{
 if(v<=u)throw Error('初始电压要大于截止电压。')
 let t=c*.0005*(v*v-u*u)/p
 return time([['保持时间',t,'ms'],['可用能量',p*t,'mJ'],['末端电流',p/u,'A']],['电压 / V','电流 / A'],sweep(t,x=>sqrt(Math.max(u*u,v*v-2000*p*x/c))).map(([x,y])=>[x,y,p/y]))
},'理想电容向恒功率负载放电，至截止电压停止。')


function schematic(x){
 let name=x.name,wire=d=>'<path d="'+d+'"/>',txt=(a,b,t)=>'<text x="'+a+'" y="'+b+'" font-size="12" text-anchor="middle" fill="#d3e5fa" stroke="none">'+t+'</text>',dot=(a,b)=>'<circle cx="'+a+'" cy="'+b+'" r="2.6" fill="#60e5ce"/>'
 function part(a,b,t,label,rot=false){
 let s={R:'M0 0H10V-5H44V5H10V0M44 0H54',C:'M0 0H24M24 -11V11M30 -11V11M30 0H54',L:'M0 0H7q5 -17 10 0q5 -17 10 0q5 -17 10 0q5 -17 10 0H54',D:'M0 0H19V-9L35 0 19 9V0M35 -10V10M35 0H54',S:'M0 0H13L39 -12M39 0H54'}[t]
 return '<g transform="translate('+a+' '+b+') rotate('+(rot?90:0)+')">'+wire(s)+'</g>'+txt(a+(rot?22:27),b+(rot?31:-16),label)
 }
 let body='',inlet='Vin',end='Vo'
 const match=/^(RC|RL) (低通|高通)/.exec(name)
 if(match||name==='分压器'||name.startsWith('PWM 转')||name.startsWith('NTC')||name.startsWith('LC 输出')||name.startsWith('LED')){
 let t='R',u='C',a='R',b='C'
 if(match){let pair=(match[1]==='RC')===(match[2]==='低通')?match[1]:match[1].split('').reverse().join('');[t,u]=pair;[a,b]=pair}
 if(name==='分压器'){a='R1';u='R';b='R2';body+=wire('M295 30V39M295 93V102')+part(295,39,'R','RL',true)}
 if(name.startsWith('NTC')){u='R';b='NTC'}
 if(name.startsWith('LC')){t='L';a='L';u='C';b='C';body+=wire('M295 30V39M295 93V102')+part(295,39,'R','RL',true)}
 if(name.startsWith('LED')){u='D';b='LED';end='Vf'}
 if(name.startsWith('PWM'))inlet='PWM'
 body+=wire('M36 30H91M145 30H355M205 30V39M205 93V102M36 102H355')+part(91,30,t,a)+part(205,39,u,b,true)+dot(205,30)
 }else if(['Buck 降压','Boost 升压'].includes(name)){
 let boost=name.startsWith('Boost')
 body=wire('M36 30H55M109 30H155M209 30H355M130 30V39M130 93V102M250 30V39M250 93V102M320 30V39M320 93V102M36 102H355')+part(55,30,boost?'L':'S',boost?'L':'S')+part(155,30,boost?'D':'L',boost?'D':'L')+part(250,39,'C','C',true)+part(320,39,'R','R',true)+dot(130,30)+dot(250,30)+dot(320,30)
 body+=boost?part(130,39,'S','S',true):'<g transform="translate(130 93) rotate(-90)">'+wire('M0 0H19V-9L35 0 19 9V0M35 -10V10M35 0H54')+'</g>'+txt(150,71,'D')
 }else if(name.startsWith('半波整流')){
 inlet='AC';body=wire('M36 30H91M145 30H355M295 30V39M295 93V102M36 102H355')+part(91,30,'D','D')+part(295,39,'R','R',true)+dot(295,30)
 if(name.includes('电容'))body+=wire('M205 30V39M205 93V102')+part(205,39,'C','C',true)+dot(205,30)
 }else return ''
 return '<details open style="margin:0 0 12px;padding:8px 15px"><summary>原理示意</summary><svg viewBox="0 0 395 117" style="display:block;width:100%;max-width:490px;margin:auto" fill="none" stroke="#60e5ce" stroke-width="1.8">'+body+txt(18,34,inlet)+txt(376,34,end)+txt(19,106,'0 V')+txt(376,106,'0 V')+'</svg></details>'
}

let cat=-1,stars=false,current=null,out=null,ref=null,pointer=null,visible=[],edited=false,scroll=0
const colors=['#59e5c5','#ffbc72','#94aeff','#e99aff'],key='PulseLab-circuits-v1'
let data={fav:[],history:[]}
try{data=JSON.parse(localStorage.getItem(key))||data}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
function history(){
 $('exp').replaceChildren(...(data.history.length?data.history.map(v=>new Option(v.title)):[new Option('暂无保存的实验')]))
 $('restore').disabled=!data.history.length
}
function mini(x){
 if(!x.solve)return '<small class=mint>打开实验台 →</small>'
 const a=x.solve(x.params.map(p=>p[1])).rows,b=a.map(r=>r[x.type==='幅相扫频'||x.type==='分段波形'?1:Math.min(2,r.length-1)]),lo=Math.min(...b),hi=Math.max(...b)
 let pts=seq(90,(_,j)=>j+','+fmt(20-17*(b[Math.round(j*(a.length-1)/89)]-lo)/(hi-lo||1))).join(' ')
 return '<svg class=mini viewBox="0 0 90 23"><polyline fill="none" stroke="'+(x.type==='静态估算'?colors[1]:colors[0])+'" stroke-width="1.4" points="'+pts+'"/></svg>'
}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]/g,'')
function aliases(x){
 const tags=[['Buck ','降电压 高转低 dc-dc'],['Boost ','升电压 低转高 dc-dc'],['整流','交流转直流 acdc 二极管'],['逆变','直流转交流 dcac'],['SPWM','逆变器 直流转交流 pwm'],['低通','去噪 滤波'],['高通','隔直 滤波'],['带通','选频 滤波'],['陷波','滤波 去噪'],['NTC','测温 传感器'],['电桥','传感器 应变'],['分压','采样 测量 传感器'],['放大器','运放'],['555','定时器 脉冲'],['LDO','稳压电源'],['CC/CV','电池 充电器'],['斩波','直流电机 调速']]
 return tags.filter(([k])=>x.name.includes(k)).map(v=>v[1]).join(' ')
}
function list(){
 let query=normalize($('query').value),type=$('types').value
 let items=db.filter(x=>(cat<0||cat===x.group)&&(!stars||data.fav.includes(x.id))&&(!type||type===x.type)&&normalize(x.name+x.use+cats[x.group]+aliases(x)).includes(query))
 $('results').textContent=items.length+' 项实验'
 $('star').classList.toggle('active',stars)
 $('filters').innerHTML=['全部',...cats].map((n,j)=>'<button class="'+(j===cat+1?'active':'')+'" data-cat="'+(j-1)+'">'+n+'</button>').join('')
 $('list').innerHTML=items.map(x=>'<article class=bcard tabindex=0 role=button data-id="'+x.id+'"><div class=row><span class="kind '+(x.type==='静态估算'?'est':'')+'">'+x.type+'</span><button class="fav '+(data.fav.includes(x.id)?'picked':'')+'" aria-label="切换收藏">'+(data.fav.includes(x.id)?'★':'☆')+'</button></div><h3>'+x.name+'</h3><p>'+x.use+'</p><div class=row><small>'+cats[x.group]+'</small>'+(x.mini??=mini(x))+'</div></article>').join('')||'<p>没有匹配项，试试清空筛选或换个关键词。</p>'
}
function clearAll(q=''){cat=-1;stars=false;$('types').value='';$('query').value=q;list()}
$('filters').onclick=e=>{if(e.target.dataset.cat){cat=+e.target.dataset.cat;list()}}
$('star').onclick=()=>{stars=!stars;list()}
$('query').oninput=$('types').onchange=list
$('clear').onclick=()=>clearAll()
$('list').onclick=e=>{
 let card=e.target.closest('article');if(!card)return
 let id=+card.dataset.id
 if(e.target.closest('.fav')){
 data.fav=data.fav.includes(id)?data.fav.filter(i=>i!==id):[...data.fav,id];save();list();return
 }
 open(id)
}
$('list').onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='ARTICLE')e.target.click()}
$('top').onclick=()=>window.scrollTo(0,0)
$('types').replaceChildren(new Option('全部模型',''),...[...new Set(db.map(x=>x.type))].map(x=>new Option(x,x)))
for(let term of ['降压','升压','交流转直流','电机驱动','滤波','充电','运放','传感器']){
 let b=document.createElement('button');b.textContent=term;b.onclick=()=>clearAll(term);$('quick').append(b)
}
$('count').textContent=db.length+' 个实验入口　·　'+cats.length+' 类用途　·　选择电路后即可调整参数、观察结果'
function inputs(){return Array.from($('params').querySelectorAll('input'))}
function alt(x){
 let i=x.params.findIndex(p=>/占空比|触发角|调制比|品质因数|阈值|单臂变化|温度|容量|限流值/.test(p[0]))
 if(i<0)i=x.params.length-1;if(x.name==='反相加法器')i=4;if(x.name==='分流电阻采样')i=0;if(x.name==='直流母线断电保持')i=2;if(x.name==='LDO 线性稳压')i=0;if(x.name.startsWith('LED'))i=0
 let [n,v,u,min,max]=x.params[i],value=v*1.6>max?v*.55:v*1.6
 return [i,+value.toPrecision(5)]
}
function open(id,values){
 let x=db[id]
 if(!x.solve){choose(x.guide);window.scrollTo(0,0);return}
 if(!$('home').hidden)scroll=window.scrollY
 current=x;document.getElementById("bschema").innerHTML=schematic(x);ref=pointer=null;edited=false
 $('home').hidden=true;$('detail').hidden=false
 $('tag').textContent=x.type;$('tag').classList.toggle('est',x.type==='静态估算')
 $('name').textContent=x.name;$('desc').textContent=x.use;$('guide').textContent=x.guide
 $('params').innerHTML=x.params.map(([name,v,u,min,max],i)=>'<label>'+name+'<input type=number step=any required min="'+min+'" max="'+max+'" value="'+v+'"><small>'+u+'</small></label>').join('')
 if(values)inputs().forEach((inp,j)=>inp.value=values[j])
 let [i,w]=alt(x),[n,v,u]=x.params[i]
 $('try').textContent='把'+n+'从 '+v+' '+u+' 调到 '+w+' '+u+'，对比'+(x.type==='静态估算'?'工作点和曲线。':x.type==='幅相扫频'?'幅频与相频响应。':'波形和读数。')
 $('example').textContent='切换示例';$('examples').replaceChildren()
 let near=db.filter(z=>z.group===x.group&&x.id!==z.id)
 $('examples').innerHTML='<p>同类实验</p><div class=actions>'+near.map(v=>'<button data-id="'+v.id+'">'+v.name+'</button>').join('')+'</div>'
 visible=[];run();window.scrollTo(0,0)
}
$('examples').onclick=e=>{if(e.target.dataset.id)open(+e.target.dataset.id)}
$('back').onclick=()=>{$('home').hidden=false;$('detail').hidden=true;list();window.scrollTo(0,scroll)}
$('params').oninput=run
$('example').onclick=()=>{
 if(!edited){open(current.id);ref=out;let [i,w]=alt(current);inputs()[i].value=w;edited=true;$('example').textContent='回到原始示例';run()}
 else open(current.id)
}
$('reset').onclick=()=>open(current.id)
$('pin').onclick=()=>{ref=out;run()}
$('unpin').onclick=()=>{ref=null;run()}
$('keep').onclick=()=>{
 let title=current.name+' · '+new Date().toLocaleString('zh-CN')
 data.history.unshift({title,id:current.id,values:inputs().map(i=>i.valueAsNumber)})
 $('error').textContent=save()?'已保存到电路库的实验列表。':'本机存储受限，可导出 CSV。'
 history()
}
$('restore').onclick=()=>{let v=data.history[$('exp').selectedIndex];if(v)open(v.id,v.values)}
$('csv').onclick=()=>{
 if(!out)return
 let p=inputs().map(i=>i.valueAsNumber)
 let lines=[[out.axis,...out.labels,...current.params.map(([n,v,u])=>n+' / '+u)],...out.rows.map(row=>[...row,...p])]
 let a=document.createElement('a');a.download=current.name.replace(/[\\/:*?"<>|]/g,'-')+'.csv'
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>csvRow51(row)).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function run(){
 $('error').textContent='';$('unpin').hidden=!ref
 try{
 let arr=inputs().map((inp,i)=>{
 let [n,v,u,min,max]=current.params[i]
 if(!inp.checkValidity())throw Error(n+' 范围为 '+min+' ～ '+max+' '+u)
 return inp.valueAsNumber})
 out=current.solve(arr)
 if(!out.metrics.every(a=>Number.isFinite(a[1]))||out.rows.some(r=>r.some(v=>!Number.isFinite(v))))throw Error('数值超出计算范围，请调整参数。')
 $('metrics').innerHTML=out.metrics.map(([n,v,u],i)=>'<div class=tile><small>'+n+'</small><div>'+fmt(v)+' <span>'+u+'</span></div>'+(ref?'<small>参考 '+fmt(ref.metrics[i][1])+' '+u+'</small>':'')+'</div>').join('')
 $('msg').textContent=out.tip
 $('foot').textContent=(ref?'灰色虚线为参考曲线。':'')+'各通道独立纵轴 · 移动鼠标读取数据 · '+out.rows.length+' 个采样点'
 if(!visible.length)visible=out.labels.map((_,i)=>i)
 $('signals').innerHTML=out.labels.map((s,i)=>'<button data-i="'+i+'" style="color:'+(visible.includes(i)?colors[i]:'#8291a3')+'">'+s+'</button>').join('')
 }catch(err){out=null;$('error').textContent=err.message;for(let k of ['metrics','signals','msg','read','foot'])$(k).textContent=''}
 for(let k of ['keep','csv','pin'])$(k).disabled=!out
 draw()
}
$('signals').onclick=e=>{if(e.target.dataset.i===undefined)return;let i=+e.target.dataset.i;if(visible.includes(i)){if(visible.length>1)visible=visible.filter(x=>x!==i)}else visible.push(i);run()}
function draw(){
 let c=$('plot'),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight
 if(!w)return
 c.width=2*w;c.height=2*h;g.scale(2,2);if(!out)return
 let log=current.type==='幅相扫频',tr=x=>log?Math.log10(x):x,rows=out.rows,both=ref?[out,ref]:[out]
 let a=Math.min(...both.map(v=>tr(v.rows[0][0]))),b=Math.max(...both.map(v=>tr(v.rows.at(-1)[0]))),left=w<520?67:85,right=w-24,ht=(h-50)/visible.length
 let X=x=>left+(right-left)*(tr(x)-a)/(b-a||1)
 function line(x,y,u,v,col){g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 function label(text,x,y,c,align='center',max=80){g.fillStyle=c;g.textAlign=align;g.fillText(text,x,y,max)}
 g.font='12px Consolas,"Microsoft YaHei"';g.fillStyle='#0a1421';g.fillRect(0,0,w,h)
 let n=w<540?4:8
 for(let j=0;j<=n;j++){
 let x=left+(right-left)*j/n,v=a+(b-a)*j/n
 line(x,0,x,h-50,'#26384a');label(fmt(log?10**v:v),x,h-32,'#adc1d7','center',(right-left)/n-3)}
 label(out.axis,(left+right)/2,h-9,'#bcd2e5','center',140)
 visible.forEach((idx,j)=>{
 let key=idx+1,vals=both.flatMap(v=>v.rows.map(r=>r[key])),hi=Math.max(...vals),lo=Math.min(...vals),pad=(hi-lo)*.1||Math.max(.01,.1*abs(hi))
 let Y=y=>j*ht+4+(hi+pad-y)/(hi-lo+2*pad)*(ht-8)
 for(let k=0;k<=2;k++){let v=lo+(hi-lo)*k/2;if(k===1&&ht<85)continue;line(left,Y(v),right,Y(v),'#213347');label(fmt(v),left-6,Y(v)+4,colors[idx],'right',left-10)}
 line(left,j*ht,right,j*ht,'#415168')
 for(let obj of [...both].reverse()){
 g.strokeStyle=obj===ref?'#bfc6d6a6':colors[idx];g.lineWidth=obj===ref?1.3:1.8;g.setLineDash(obj===ref?[4,4]:[]);g.beginPath()
 for(let r of obj.rows)g.lineTo(X(r[0]),Y(r[key]));g.stroke();g.setLineDash([])
 }
 })
 let px=pointer??(left+right)/2,sel=rows.reduce((u,v)=>abs(X(u[0])-px)<abs(X(v[0])-px)?u:v)
 line(X(sel[0]),0,X(sel[0]),h-50,'#e3edfb99')
 $('read').textContent=out.axis+'　'+fmt(sel[0])+'　　'+visible.map(i=>out.labels[i]+'　'+fmt(sel[i+1])).join('　　')
}
$('plot').onpointermove=e=>{pointer=e.offsetX;draw()}
$('plot').onpointerleave=()=>{pointer=null;draw()}
window.addEventListener('resize',draw)
history();list()
return {show(){if($('home').hidden)$('back').click();window.scrollTo(0,0)},db,open}
})()




;(()=>{
 const id=s=>document.getElementById(s),bar=id('chrome'),wv=window.chrome?.webview
 if(window.studioDesktop&&wv){
 document.body.classList.add('desktop')
 const send=s=>wv.postMessage(s)
 for(let [b,s] of [['wClose','close'],['wMax','max'],['wMin','min']])id(b).onclick=()=>send(s)
 wv.addEventListener('message',e=>{
 if(e.data!=='restore'&&e.data!=='expand')return
 let normal=e.data!=='restore',b=id('wMax')
 b.title=normal?'最大化':'还原';b.setAttribute('aria-label',b.title)
 b.querySelector('path').setAttribute('d',normal?'M3 3h10v10H3z':'M2 5h9v9H2zM5 5V2h9v9h-3')
 })
 let start=null
 bar.onmousedown=e=>{start=e.button===0&&!e.target.closest('button')?[e.screenX,e.screenY]:null}
 bar.onmousemove=e=>{if(start&&e.buttons===1&&Math.hypot(e.screenX-start[0],e.screenY-start[1])>=3){start=null;send('drag')}}
 bar.onmouseup=()=>start=null
 bar.ondblclick=e=>{if(!e.target.closest('button'))send('max')}
 }
 let hero=document.querySelector('#bhome .hero')
 const wave=document.createElementNS('http://www.w3.org/2000/svg','svg')
 wave.setAttribute('viewBox','0 0 760 230');wave.setAttribute('preserveAspectRatio','none');wave.id='art42'
 wave.innerHTML='<defs><linearGradient id="spec42"><stop stop-color="#7069ff" stop-opacity="0"/><stop offset=".31" stop-color="#7b81ff"/><stop offset=".65" stop-color="#28d3ee"/><stop offset=".9" stop-color="#48ffbf"/><stop offset="1" stop-color="#42ddc3" stop-opacity=".21"/></linearGradient><pattern id="dots42" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".9" fill="#91f5ff" opacity=".19"/></pattern></defs><rect x="130" width="630" height="230" fill="url(#dots42)"/>'
 for(let j=0;j<34;j++){
 let a=j/33,path=''
 for(let x=0;x<=760;x+=2){
 let y=119+42*(a-.5)+Math.sin(x*.015+2.5*a)*Math.exp(-(((x-465)/260)**2))*78+14*Math.sin(.039*x-1.1*a)
 path+=(x?'L':'M')+x+' '+y.toFixed(1)
 }
 const p=document.createElementNS(wave.namespaceURI,'path');p.setAttribute('d',path);p.setAttribute('stroke','url(#spec42)');p.setAttribute('fill','none');p.setAttribute('opacity',.35+.55*a);p.setAttribute('stroke-width',j===33?2:1.15);wave.append(p)
 }
 hero.prepend(wave)
 let q=id('bquery'),wrap=document.createElement('div');wrap.id='finder42';q.before(wrap);wrap.append(q)
 wrap.insertAdjacentHTML('afterbegin','<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7.5" cy="7.5" r="5.7"/><path d="m12 12 5 5"/></svg>')
 wrap.insertAdjacentHTML('beforeend','<kbd>/</kbd>')
 q.placeholder='搜索电路、功能或关键词'
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.closest('input,select,textarea')&&q.offsetWidth){e.preventDefault();q.focus()}})
 id('bhome').querySelector('h1').textContent='电路实验室'
 id('bcount').textContent='82 个实验   /   8 类电路'
 id('bquick').querySelector('small').remove()
 id('bresults').parentElement.querySelector('small').textContent='点击 ☆ 收藏常用电路'
 id('bclear').textContent='重置'
 id('bstar').textContent='☆ 收藏'
 id('bfilters').nextElementSibling.classList.add('filterline')
 id('bresults').parentElement.classList.add('resultsline')
 document.querySelectorAll('#tabs').forEach(nav=>nav.addEventListener('click',()=>window.scrollTo(0,0)))
})()

;
