const memory35={},log35=(id,data)=>{memory35[id]=data},export35=(k,id)=>btn(k,()=>{if(!memory35[id])throw Error('先运行本页实验');save('Lab-'+id+'.json',memory35[id])})
render(8,panel('双脉冲测试  /  ngspice · 低侧开关',fields35(['bus24','母线 V',48,1,900],['L24','负载 μH',50,1,5000],['pw24','首脉宽 μs',6,1,40],['rg24','栅阻 Ω',5,.1,200],['lp24','杂散 nH',3,.1,300],['tt24','二极管 TT ns',5,0,300],['cd24','Cgd pF',120,.1,5000],['cj24','Cjo pF',450,.1,20000],['dt24','最大步长 ns',1,.05,10],button('go24','双步长求解',true),button('net24','送 SPICE 编辑'),button('see24','示波器'),button('file24','完整记录'))+note('合成 Level 1 NMOS，固定 3 Ω 与 1 nF 串联吸收，含栅漏耦合、非线性结电容、续流二极管存储时间。开关能量为固定窗口内 Vds × Id 的有符号积分。未标定器件。')+div('m24')+div('p24')+div('q24')+div('a24')))
function deck24(half=1){
 let [v,l,w,r,p,t,c,j,h]=nums35('bus24 L24 pw24 rg24 lp24 tt24 cd24 cj24 dt24')
 return ['PulseLab DPT','Vbus bus 0 '+v,'Lload bus x '+l+'u','Rw x sw 0.03','Df sw bus rec','Lpar sw y '+p+'n','Rp y z 0.04','Vsense z d 0','M1 d g 0 0 dut W=1m L=1u','Cgs g 0 2n','Cgd g d '+c+'p','Dbody 0 d bd','Vdrv dr 0 PWL(0 0 1u 0 1.01u 12 '+(w+1)+'u 12 '+(w+1.01)+'u 0 '+(w+3)+'u 0 '+(w+3.01)+'u 12 '+(w+4)+'u 12 '+(w+4.01)+'u 0)','Rg dr g '+r,'.model dut NMOS(level=1 VTO=3 KP=0.002 RD=0.015)','.model rec D(Is=1e-10 Rs=.015 Cjo=120p TT='+t+'n)','.model bd D(Is=1e-12 Rs=.01 Cjo='+j+'p Vj=.75 M=.45)','Rsn sw sn 3','Csn sn 0 1n','.options method=gear','.tran '+h/half+'n '+(w+5)+'u 0 '+h/half+'n','.end'].join('\n')+'\n'
}
btn('net24',()=>{setNet(deck24());show(0)})
btn('go24',async()=>{
 ensure();let w=num('pw24'),nets=[deck24(),deck24(2)],runs=[]
 delete memory35.dpt;for(let id of ['m24','p24','q24','a24'])el(id).replaceChildren()
 for(let net of nets){
 notice('ngspice · '+(runs.length+1)+' / 2')
 let {data,log}=await singleNg(net),get=k=>{let x=data.find(d=>d.name===k);if(!x)throw Error(k+' 缺失 '+data.map(x=>x.name));return x.values}
 let [t,v,i,g,il]=['time','v(d)','i(vsense)','v(g)','i(lload)'].map(get),rows=Array.from(t,(x,j)=>[x*1e6,v[j],i[j],g[j],v[j]*i[j],il[j]-i[j]])
 if(rows.at(-1)[0]<w+4.99)throw Error('仿真提前终止')
 function energy(a){let z=0;for(let j=1;j<rows.length;j++){let b=rows[j-1],c=rows[j];z+=Math.max(0,Math.min(c[0],a+.4)-Math.max(b[0],a-.05))*(c[4]+b[4])/2}return z}
 runs.push({net,log,rows,on:energy(w+3),off:energy(w+1),pk:stats(rows).max})
 }
 let [a,b]=runs,err=Math.max(...['on','off','pk'].map(k=>100*Math.abs(a[k]-b[k])/Math.max(1e-9,Math.abs(b[k]))))
 log35('dpt',runs);metric35('m24',{'开通 μJ':fmt(b.on),'关断 μJ':fmt(b.off),'峰值 V':fmt(b.pk),'最大相对差':fmt(err)+'%','步长复核':err<2?'低于 2%':'继续减步长'})
 let r=b.rows.filter(x=>x[0]>w+2.94&&x[0]<w+3.35)
 chart35('p24',r,['Vds V','Id A','Vgs V'],'第二次开通 · μs');chart35('q24',r.map(x=>[x[0],x[4]]),['瞬时功率 W'],'μs')
 el('a24').innerHTML=note('积分窗口为首关断、次开通指令前 50 ns 到后 400 ns。慢开关请在示波器复查窗口。');notice('求解完成')
})
btn('see24',()=>{if(!memory35.dpt)throw Error('请先计算');pass35(memory35.dpt[1].rows,['Vds','Id','Vgs','W','续流 A'],'双脉冲')});export35('file24','dpt')


render(10,'<div class=hero35><strong>自主实验</strong><span>01　需求　→　02　工况验证　→　03　迭代</span><input id=x_intent type=text value="24 V 转 12 V，60 W，输入波动 ±10%，轻载 20%">'+button('go26','开始实验',true)+'</div>'+
panel('实验约束',fields35(pick('m26','候选拓扑',['自动比较','隔离比较','双向 · DAB / CLLC',...topNames]),pick('t26','功率器件',['自动按电压初选','MOSFET','SiC','GaN','IGBT']),['n26','每种最多轮数',2,1,4,1],['tol26','静态偏差 %',5,.1,30],['imax26','峰值限制 A',30,.1,500],['price26','每只估价 ¥',15,0],pick('pref26','同等约束下优先',['风险','开关成本','低结温']),button('preset26','填入双向示例'))+
note('动态与散热沿用设计助手设置。只解析输入范围、输出、功率、轻载与隔离方向。其他要求请用控件指定。频率搜索在原生开关模型上运行，不满足约束时仍保留失败工况。')+div('spec26')+div('trial26'))+
panel('实验记录',line('<select id=x_pick26></select>',button('apply26','载入可编辑电路'),button('cross26','独立 SPICE 复核'),button('out26','导出实验包'),button('ask26','本地 Qwen 解读'))+div('why26')+'<div class=s35 id=x_answer26></div>'))
btn('preset26',()=>{el('intent').value='300～450 V 转 48 V，3 kW，双向隔离，轻载 25%';el('m26').value=2})
let trials26=[],errors26=[]
function refresh26(pref){
 trials26.sort((a,b)=>a.z.groups-b.z.groups||a.bad-b.bad||([a.z.risk,a.price,a.z.thermal.tj][pref]-[b.z.risk,b.price,b.z.thermal.tj][pref])||a.z.risk-b.z.risk)
 el('pick26').replaceChildren(...trials26.map((v,i)=>new Option(v.title,i)))
 let best=trials26[0]
 el('trial26').innerHTML=table(['方案','搜索 kHz','选中 kHz','电感 μH','静态 %','动态 %','结温 °C','管价 ¥','失败项'],trials26.map(({title,o,z,bad,price})=>[title,o.fmin+'–'+o.fmax,...[z.c.f,z.c.L,z.dev,z.dynamic.dev,z.thermal.tj,price].map(x=>fmt(x,4)),bad]))+note(esc(errors26.join(' · ')))
 el('why26').innerHTML=best?note((best.bad?'没有全部达标的候选。最接近的是 ':'当前通过项首选 ')+best.title+'。先比较超限类别与次数，再比较'+['最大约束利用率','开关估价','最高结温'][pref]+'。静态 / 热 / 动态未通过 '+[best.z.bad,best.z.thermal.bad,best.z.dynamic.bad].join(' / ')+'。DAB 按传输功率，其余按输出电压。')+table(['迭代','调整依据','工况数','求解调用'],trials26.map(x=>[x.title,x.reason,x.z.rows.length,x.calls])):''
}
btn('go26',async()=>{
 ensure();let tag=revision,s=val('intent').normalize('NFKC'),bounds=s.match(/([\d.]+)\s*[Vv伏]?\s*[-~至到–]\s*([\d.]+)\s*[Vv伏]/)
 if(bounds&&/转|输出|→/.test(s.slice(s.indexOf(bounds[0])+bounds[0].length))){let a=+bounds[1],b=+bounds[2];if(!(b>=a&&a>0))throw Error('输入范围不正确');s=s.replace(bounds[0],(a+b)/2+'V')+',输入波动±'+(100*(b-a)/(a+b)).toFixed(4)+'%'}
 let {o:base,errors}=proTools.parseBrief(s,proTools.eng.defaults)
 if(!base||errors.length)throw Error(errors.join(' ')||'请写明电压和功率')
 let [n,accuracy,limit,unit]=nums35('n26 tol26 imax26 price26'),pref=+val('pref26'),sel=+val('m26'),{vin,vo,power,range,light}=base,tm=+val('t26')
 let kinds=sel>2?[sel-3]:sel===2||/双向/.test(s)?[0,7]:sel===1||/隔离/.test(s)&&!/非隔离/.test(s)?[4,5,0,6,7]:/非隔离/.test(s)?[1,2]:[1,2,4,5,0,6,7]
 let t=tm?' NUBQ'[tm]:Math.max(vin*(1+range/100),vo)>75?'U':'N',cfg=proTools.dynamicOptions(t)
 trials26=[];errors26=[];fixed26=null;el('fix26').replaceChildren();delete memory35.correction;refresh26(pref);el('answer26').textContent=''
 metric35('spec26',{'输入':vin+' V ±'+range+'%','目标':vo+' V / '+power+' W','轻载':light+'%','器件':cfg.part.name,'动态限值':cfg.band+'%'})
 let controls=[...el('page10').querySelectorAll('input,select,button')];controls.forEach(x=>x.disabled=true)
 try{for(let m of kinds){
 let o={...proTools.eng.defaults(m),vin,vo,power,range,light,limit},reason='初选',last
 for(let j=1;j<=n;j++){
 let title=topNames[m]+' #'+j
 try{
 notice(title+' 计算中…')
 let r=await work(proTools.source(),{o,t,cfg,accuracy,auto:true,p:DT.profile(m)},a=>notice(title+' · '+(a.stage||fmt(a.progress??a.n,3)+'%')))
 let z=r.res[0],x=z.rows.filter(x=>x.input&&!x.error).sort((a,b)=>Math.abs(a.v-vin)-Math.abs(b.v-vin)||b.load-a.load)[0]
 if(!x)throw Error('无有效工况')
 let doc=physical(circuitTemplate(m,x.input,t,m?60:o.td),cfg,t),bad=z.bad+z.dynamic.bad+z.thermal.bad
 doc.origin={model:m,power:power*x.load/100,load:x.load}
 if(!bad&&!Number.isFinite(z.risk))throw Error('风险无效')
 trials26.push({title,o,doc,t,cfg,z,reason,price:unit*doc.parts.filter(a=>a.t===t).length,bad,calls:r.calls})
 let f=z.c.f,dir=z.thermal.bad?-1:z.dynamic.bad?1:j%2?-1:1
 reason=z.thermal.bad?'热超限，试降频':z.dynamic.bad?'动态超限，试提频':'围绕入选频率细搜'
 let center=f*(1+dir*.12/j);o={...o,fmin:Math.max(10,Math.round(center*.92)),fmax:Math.ceil(center*1.08)}
 if(last===f&&!bad)break;last=f
 }catch(e){if(tag!==revision)throw e;errors26.push(title+' '+e.message);break}
 refresh26(pref)
 }
 refresh26(pref)
 }
 notice('实验结束 · '+trials26.length+' 个有效结果',!trials26.length)
 }finally{controls.forEach(x=>x.disabled=false);refresh26(pref)}
})
function chosen26(){let x=trials26[+val('pick26')];if(!x)throw Error('请先运行自主实验');return x}
btn('apply26',()=>{let {doc,t,o}=chosen26();board.loadTrial(structuredClone(doc),t,o.m?60:o.td)})
btn('cross26',()=>{let d=structuredClone(chosen26().doc);setNet(convert(d),d);show(0);el('ngRun').click()})
btn('out26',()=>save('Trials.json',{trials26,errors26}))
btn('ask26',()=>{chosen26();return consult23('按实算记录说明取舍、未通过原因与下一轮实验。'+['spec26','trial26','why26'].map(k=>el(k).innerText).join('\n'),'answer26')})

render(9,panel('多页图纸 · 框选与电气检查',line(button('copy25','从画布新建页',true),'<select id=x_sheets></select>',button('erc','检查 ERC'),button('apply25','送回画布'),button('save25','保存图册'),dataFile('f25','.json'),button('read25','导入图册'))+
fields35(['factor25','所选首参数倍率',1,.001,1000],button('change25','批量调整 R L C'),button('grab25','封装选区'),button('paste25','展开副本'),button('custom25','保存为预设'),button('undo25','撤销'),button('route25','自动整理'))+
note('此页是独立副本，左键框选，点击单个器件切换选中。复制时只保留内部导线，外部端口需回画布连接。预设沿用原器件模型。')+'<svg id=x_box35></svg>'+div('stat25')+div('issues25')))
let pages25=[],clip25,selected25=new Set(),undo25=[],start25
const sheet=()=>pages25[+val('sheets')],B35=boardCore()
function refresh25(i){el('sheets').replaceChildren(...pages25.map((x,j)=>new Option((j+1)+' · '+x.name,j)));el('sheets').value=i;selected25.clear();undo25=[];paint25()}
function paint25(){
 let d=sheet(),s=el('box35');if(!d)return
 let box=k=>d.parts.map(x=>x[k]),x=Math.min(...box('x'),0)-80,y=Math.min(...box('y'),0)-50
 s.setAttribute('viewBox',[x,y,Math.max(500,...box('x'))-x+80,Math.max(200,...box('y'))-y+60].join(' '))
 let at=id=>d.parts.find(p=>p.id===id.split('.')[0])
 s.innerHTML=d.wires.map(w=>{let a=at(w.a),b=at(w.b);return '<path d="M'+a.x+' '+a.y+'H'+b.x+'V'+b.y+'" fill="none" stroke="#548ba8" stroke-width="2"/>'}).join('')+d.parts.map(a=>'<g data-k="'+a.id+'" transform="translate('+a.x+' '+a.y+')"><rect x="-31" y="-18" width="62" height="36" rx="7" fill="'+(selected25.has(a.id)?'#086d60':'#234063')+'" stroke="#72daca"/><text text-anchor="middle" y="5">'+a.id+'</text></g>').join('')
 el('stat25').textContent='连接概览 · 已选 '+[...selected25].join('、');el('issues25').replaceChildren()
}
function xy25(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(el('box35').getScreenCTM().inverse())}
el('box35').onpointerdown=e=>{let k=e.target.closest('[data-k]')?.dataset.k;if(k){if(!selected25.delete(k))selected25.add(k);paint25();return}start25=xy25(e);el('box35').setPointerCapture(e.pointerId)}
el('box35').onpointermove=e=>{if(!start25)return;let b=xy25(e),a=start25;selected25=new Set(sheet().parts.filter(p=>(a.x-p.x)*(b.x-p.x)<=0&&(a.y-p.y)*(b.y-p.y)<=0).map(p=>p.id));paint25();el('box35').insertAdjacentHTML('beforeend','<rect x="'+Math.min(a.x,b.x)+'" y="'+Math.min(a.y,b.y)+'" width="'+Math.abs(a.x-b.x)+'" height="'+Math.abs(a.y-b.y)+'" stroke="#59e2be" fill="#59e2be22"/>')}
el('box35').onpointerup=()=>{start25=null;paint25()}
btn('copy25',()=>{pages25.push(structuredClone(board.doc));refresh25(pages25.length-1)})
el('sheets').onchange=()=>refresh25(+val('sheets'))
function edit25(fn){let d=structuredClone(sheet());fn(d);B35.validate(d);undo25.push(sheet());pages25[+val('sheets')]=d;paint25()}
btn('undo25',()=>{if(undo25.length){pages25[+val('sheets')]=undo25.pop();selected25.clear();paint25()}})
btn('change25',()=>edit25(d=>d.parts.forEach(p=>{if(selected25.has(p.id)&&['R','L','C','CE'].includes(p.t))p.v[0]*=num('factor25')})))
function grab25(){let d=sheet(),parts=d.parts.filter(a=>selected25.has(a.id));if(!parts.length)throw Error('请先选择');clip25=structuredClone({parts,wires:d.wires.filter(w=>[w.a,w.b].every(k=>selected25.has(k.split('.')[0]))) });notice('已封装 '+parts.length+' 个器件')}
btn('grab25',grab25);btn('custom25',()=>{grab25();localStorage.preset35=JSON.stringify(clip25);notice('已保存本地预设，下次可直接展开副本')})
btn('paste25',()=>edit25(d=>{
 let c=structuredClone(clip25||JSON.parse(localStorage.preset35||'null'));if(!c)throw Error('请先封装');let names={},dx=Math.max(0,...d.parts.map(p=>p.x))+180-Math.min(...c.parts.map(p=>p.x))
 for(let p of c.parts){let i=1;while(d.parts.some(a=>a.id===p.t+i))i++;p.x+=dx;names[p.id]=p.id=p.t+i;d.parts.push(p)}
 for(let w of c.wires){for(let k of ['a','b'])w[k]=names[w[k].split('.')[0]]+'.'+w[k].split('.')[1];w.path.forEach(a=>a[0]+=dx);d.wires.push(w)}
 selected25=new Set(Object.values(names))
}))
btn('route25',()=>edit25(d=>board.arrange35(d,true,d.origin?.model)))
btn('erc',()=>{
 let d=sheet(),r=[],used=new Set(d.wires.flatMap(w=>[w.a,w.b]))
 for(let p of d.parts)for(let i=0;i<B35.ports(p.t);i++)if(!used.has(p.id+'.'+i))r.push([p.id,'端子 '+(i+1)+' 未连接'])
 try{let {nodes}=B35.network(d);for(let p of d.parts)if(B35.ports(p.t)>1&&nodes[p.id+'.0']===nodes[p.id+'.1'])r.push([p.id,'主端子同网络'])}catch(e){r.push(['网络',e.message])}
 el('issues25').innerHTML=r.length?table(['位置','提示'],r):note('基本连接检查通过。仍需复核器件方向、参数和驱动时序。')
})
btn('apply25',()=>board.loadProject(sheet()));btn('save25',()=>save('Sheets.json',pages25));btn('read25',async()=>{let a=JSON.parse(await fileText('f25'));if(!Array.isArray(a)||!a.length||a.length>100)throw Error('图册无效');a.forEach(x=>B35.validate(x));pages25=a;refresh25(0)})
pages25.push(structuredClone(board.doc));refresh25(0)
render(11,panel('二维磁静态有限元 · 矩形磁环截面',fields35(['size27','外宽 mm',40,10,200],['gap27','气隙 mm',1.25,0,10],['mur27','相对磁导率',1200,1,10000],['turn27','匝数',20,1,500,1],['amp27','电流 A',5,.01,200],['depth27','厚度 mm',12,1,100],['sat27','参考磁密 T',.32,.01],pick('grid27','网格',['64 × 64','128 × 128']),button('field27','求解磁场',true),button('save27','导出网格'))+div('m27')+'<canvas id=x_map27 width=580 height=580 style="width:min(100%,490px);display:block;margin:auto"></canvas>'+note('线性三角形单元，外边界 Az = 0，内外电流方向相反。窗口宽为外宽一半，气隙取整到网格。色阶从蓝到红对应 0 至参考磁密。角点磁密对网格敏感，代数残差小不代表峰值已经收敛。与具体 E 型磁芯尺寸独立。'))+
panel('对称磁通 · iGSE 与绕组筛选',fields35(['duty27','上升段占比 %',50,1,99],['layer27','层数',2,1,20,1],button('loss27','读取磁件选型参数并比较'))+div('l27')+note('按分段线性磁通计算，用正弦参考点归一化。交流倍率为单箔 Dowell 近似，不适用于绞合线。')))
btn('field27',()=>{
 let [width,gap,mu,N,I,depth,sat]=nums35('size27 gap27 mur27 turn27 amp27 depth27 sat27'),n=64<<+val('grid27'),m=n+1,M=m*m,dx=width/500/n,g=Math.round(gap/1000/dx)
 if(g>=n/4||gap&&g===0)throw Error('气隙超出可分辨范围，请调整尺寸或加密网格')
 const vec=()=>new Float64Array(M),X=vec(),Y=vec(),b=vec(),A=vec(),diag=vec(),r=vec(),p=vec(),q=vec(),z=vec(),mu0=4e-7*Math.PI
 let mesh=[],idx=(x,y)=>x+y*m
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 let a=x+.5-n/2,c=y+.5-n/2,R=Math.max(Math.abs(a),Math.abs(c)),core=R<n/4&&R>n/8&&!(a>0&&y>=n/2-Math.floor(g/2)&&y<n/2+Math.ceil(g/2))
 let J=Math.abs(c)<n/16?(Math.abs(a)<n/32?1:Math.abs(a+n*3/8)<n/32?-1:0):0
 let k=idx(x,y),nu=.5/(core?mu:1),s=J*mu0*N*I/(n*n/128)/6
 X[k]+=nu;X[k+m]+=nu;Y[k]+=nu;Y[k+1]+=nu;b[k]+=s;b[k+1]+=2*s;b[k+m]+=2*s;b[k+m+1]+=s;mesh.push([k,core])
 }
 function each(f){for(let y=1;y<n;y++)for(let i=y*m+1;i<y*m+n;i++)f(i)}
 let rho=0
 each(i=>{diag[i]=X[i]+X[i-1]+Y[i]+Y[i-m];r[i]=b[i];p[i]=b[i]/diag[i];rho+=r[i]*p[i]})
 let ini=rho,it=0
 for(;it<1800&&rho>ini*1e-16;it++){
 let d=0,next=0
 each(i=>{q[i]=diag[i]*p[i]-X[i]*p[i+1]-X[i-1]*p[i-1]-Y[i]*p[i+m]-Y[i-m]*p[i-m];d+=q[i]*p[i]})
 each(i=>{A[i]+=rho/d*p[i];r[i]-=rho/d*q[i];z[i]=r[i]/diag[i];next+=r[i]*z[i]})
 each(i=>p[i]=z[i]+next/rho*p[i]);rho=next
 }
 let ctx=el('map27').getContext('2d'),pk=0,energy=0,data=[]
 each(i=>energy+=A[i]*b[i]/mu0*.5*depth*.001)
 mesh.forEach(([k,core],i)=>{
 let x=i%n,y=i/n|0,Bx=(A[k+m]+A[k+m+1]-A[k]-A[k+1])/(2*dx),By=(A[k]+A[k+m]-A[k+1]-A[k+m+1])/(2*dx),v=Math.hypot(Bx,By)
 if(core)pk=Math.max(v,pk)
 data.push([x,y,Bx,By,+core]);ctx.fillStyle='hsl('+220*(1-Math.min(1,v/sat))+' 78% '+(core?53:30)+'%)';ctx.fillRect(x*580/n,y*580/n,580/n+1,580/n+1)
 })
 metric35('m27',{'单元':2*n*n,'离散气隙 mm':fmt(g*dx*1000),'磁芯峰值 T':fmt(pk),'电感 μH':fmt(2e6*energy/I/I),'相对残差':fmt(Math.sqrt(rho/ini)),'检查':rho>ini*1e-16?'未收敛':pk>sat?'超出线性参考':'线性解'})
 log35('fem',{width,depth,mu,N,I,gap,dx,columns:['x','y','Bx_T','By_T','core'],data})
})
export35('save27','fem')
btn('loss27',()=>{
 let [D,layers,V,f,B,n,a,b,k,d]=nums35('duty27 layer27 mV mF mB mN mA mX mK mD');D/=100
 if(a>6||b>6)throw Error('请检查材料指数')
 let J=0;for(let i=0;i<1024;i++)J+=Math.abs(Math.cos(2*Math.PI*i/1024))**a/1024
 let h=d*Math.sqrt(f)/2.09,ac=h>15?h*(1+(2*layers**2-1)/3):h<.01?1:h*((Math.sinh(2*h)+Math.sin(2*h))/(Math.cosh(2*h)-Math.cos(2*h))+(2*layers**2-1)/3*(Math.sinh(h)-Math.sin(h))/(Math.cosh(h)+Math.cos(h)))
 el('l27').innerHTML=table(['全桥候选','原边','副边','Bpk T','iGSE W','箔厚按单丝直径 · Rac/Rdc'],cores.map(([name,A,vol])=>{let p=Math.ceil(250*V/f/B/A),flux=250*V/f/A/p;return [name,p,Math.max(1,Math.round(p/n)),fmt(flux),fmt(k*vol/1e6*(f/100)**a*(flux/.1)**b*(D**(1-a)+(1-D)**(1-a))/(Math.PI**a*J)),fmt(ac)]}))
})
render(12,panel('PCB 走线与寄生 · KiCad 直线段',line(dataFile('board28','.kicad_pcb'),button('import28','读取走线'),button('net28','导出画布连接表'))+
fields35(['len28','长度 mm',50,.01],['w28','宽度 mm',2,.01],['cu28','铜厚 μm',35,1],['i28','电流 A',6,0],['di28','di/dt A/ns',.8],['dv28','dv/dt V/ns',20],['cp28','共模耦合 pF',30],['freq28','噪声 MHz',2,.001],['atten28','目标衰减 dB',30,1,120],['cf28','滤波 C nF',100,.01],button('run28','估算与标记',true),button('send28','寄生 L 送双脉冲'))+div('m28')+div('map28')+div('tab28')+note('直线段按同一假设电流独立估算，点击图中线段查看。忽略回流、过孔、弧线和铺铜。孤立直导体部分电感与理想 LC 高频渐近式只用于筛查，不能判断 EMC 合规性。')))
let traces28=[]
btn('import28',async()=>{
 let s=await fileText('board28'),out=[]
 for(let z of s.split(/\(segment\s/).slice(1)){
 let v=k=>z.match(new RegExp('\\('+k+'\\s+([^)]*)\\)'))?.[1]?.trim(),pt=k=>v(k)?.split(/\s+/).map(Number)||[]
 let [x,y]=pt('start'),[u,w]=pt('end'),a=+v('width')
 if([x,y,u,w,a].every(Number.isFinite)&&a>0&&Math.hypot(u-x,w-y)>0)out.push({x,y,u,w,a,net:v('net')||'?',l:Math.hypot(u-x,w-y)})
 }
 if(!out.length||out.length>30000)throw Error('需要 1～30000 个直线段')
 traces28=out;run28()
})
function run28(){
 let [l,w,t,i,di,dv,c,f,db,cf]=nums35('len28 w28 cu28 i28 di28 dv28 cp28 freq28 atten28 cf28');t/=1000
 let R=(l,w)=>.01724*l/w/t,L=(l,w)=>.2*l*(Math.log(2*l/(w+t))+.5+.2235*(w+t)/l)
 let u=L(l,w),C=3*num('cj24')
 metric35('m28',{'铜阻 mΩ':fmt(R(l,w)),'铜耗 W':fmt(i*i*R(l,w)/1e3),'电流密度 A/mm²':fmt(i/w/t),'部分 L nH':l>3*w?fmt(u):'过短','感应尖峰 V':l>3*w?fmt(u*di):'—','共模 A':fmt(c*dv/1000),'差模 L μH':fmt(1e3*10**(db/20)/(2*Math.PI*f)**2/cf),'RC 初值':fmt(Math.sqrt(u*1000/num('cj24')))+' Ω / '+C+' pF'})
 if(traces28.length){
 let a=traces28.slice().sort((x,y)=>y.l/y.a-x.l/x.a),xs=a.flatMap(o=>[o.x,o.u]),ys=a.flatMap(o=>[o.y,o.w]),min=Math.min(...xs),low=Math.min(...ys)
 el('map28').innerHTML='<svg viewBox="'+[min-2,low-2,Math.max(...xs)-min+4,Math.max(...ys)-low+4].join(' ')+'">'+a.map((o,j)=>'<path data-j="'+j+'" stroke="'+(j<a.length*.1?'#ff9178':'#58cabc')+'" stroke-width="'+Math.max(.25,o.a)+'" d="M'+o.x+' '+o.y+'L'+o.u+' '+o.w+'"/>').join('')+'</svg>'
 el('map28').onclick=e=>{let o=a[e.target.dataset.j];if(o){el('len28').value=o.l;el('w28').value=o.a;run28()}}
 el('tab28').innerHTML=note(a.length+' 段 · 红色为长宽比最高的前 10%')+table(['网络','长度 mm','宽 mm','铜阻 mΩ','尖峰 V'],a.slice(0,100).map(o=>[o.net,fmt(o.l),o.a,fmt(R(o.l,o.a)),o.l>3*o.a?fmt(L(o.l,o.a)*di):'—']))
 }
 return u
}
btn('run28',run28);btn('send28',()=>{let u=run28();if(num('len28')<=3*num('w28')||u<.1||u>300)throw Error('超出估算范围');el('lp24').value=u;show(8);notice('已更新杂散电感，请重新计算')})
btn('net28',()=>{let d=board.doc,{nodes}=B35.network(d);csv('Connectivity',['reference','pin','node'],Object.entries(nodes).map(([k,v])=>[...k.split('.'),v+1]))})

render(13,panel('双器件共用散热器 · 温度反馈',fields35(['amb29','环境 °C',35,-50,170],['r29','单管 R25 mΩ',30,.001],['alpha29','温度系数 /K',.005,0,.05],['cur29','第一管 RMS A',15,0,1000],['sw29','每管开关损耗 W',4],['ratio29','第二管电流比',.75,0,5],['jc29','结至壳 K/W',.8,.01],['cs29','界面 K/W',.3,.01],['sa29','散热器 K/W',2,.01],['cj29','结热容 J/K',.1,.001],['cc29','壳热容 J/K',2,.001],['ch29','散热器 J/K',50,.001],['sec29','仿真秒',180,1,3600],['max29','结温限制 °C',125,20,250],['life29','电容额定小时',2000,1],['temp29','电容热点 °C',70,-30,150],button('go29','温升与环境扫描',true),button('pull29','读取双脉冲能量'),button('log29','导出温升'))+div('m29')+div('p29')+div('a29')+note('Cauer 五节点隐式积分，固定 RMS 和开关损耗，导通电阻随温度变化。电容寿命按 105°C 起每降 10°C 翻倍，仅为假设。')))
btn('pull29',()=>{let d=memory35.dpt?.[1];if(!d)throw Error('先运行双脉冲');el('sw29').value=Math.max(0,(d.on+d.off)*num('mF')/1000);notice('按磁件页 '+num('mF')+' kHz 换算，需核对工作点')})
btn('go29',()=>{
 let [amb,r,a,I,W,b,j,c,h,C,D,H,T,lim,life,temp]=nums35('amb29 r29 alpha29 cur29 sw29 ratio29 jc29 cs29 sa29 cj29 cc29 ch29 sec29 max29 life29 temp29')
 function run(A,s){
 let x=Array(5).fill(A),dt=T/2000,rows=[[0,...x]],max=-Infinity
 for(let n=1;n<=2000;n++){
 let q=[0,1].map(k=>W+I*I*(k?b*b:1)*r/1000*Math.max(.01,1+a*(x[k]-25)))
 let u=C/dt+1/j,v=D/dt+1/j+1/c-1/(j*j*u),y=q.map((p,k)=>p+C/dt*x[k]),z=y.map((p,k)=>D/dt*x[k+2]+p/(j*u))
 x[4]=(H/dt*x[4]+A/s+(z[0]+z[1])/(c*v))/(H/dt+1/s+2/c-2/(c*c*v))
 for(let k=0;k<2;k++){x[k+2]=(z[k]+x[4]/c)/v;x[k]=(y[k]+x[k+2]/j)/u}
 max=Math.max(max,x[0],x[1]);rows.push([n*dt,...x]);if(max>350)break
 }
 let k1=I*I*r*a/1000,k2=k1*b*b,R=j+c+s,gain=(R*(k1+k2)+Math.hypot(R*(k1-k2),2*s*Math.sqrt(k1*k2)))/2
 return {rows,max,gain}
 }
 let o=run(amb,h);log35('thermal',o)
 metric35('m29',{'最高结温 °C':fmt(o.max),'反馈增益':fmt(o.gain),'状态':o.gain>=1?'热失稳风险':o.max>lim?'超过限制':'时窗内未超限','电容假设小时':fmt(life*2**((105-temp)/10))})
 chart35('p29',o.rows,['结 1','结 2','壳 1','壳 2','散热器'],'秒 / °C')
 el('a29').innerHTML=table(['环境 °C','散热器 K/W','峰值 °C','判定'],[amb,amb+10,amb+20].flatMap(A=>[h,h*.7,h*.4].map(s=>{let z=run(A,s);return [A,fmt(s),fmt(z.max),z.gain>=1?'失稳':z.max>lim?'超限':'时窗内通过']})))
})
export35('log29','thermal')
const ctrlNames=['PI','一步预测 MPC','线性自抗扰','滑模','开环']
render(14,panel('数字控制对比 · 同步 Buck 平均模型',fields35(['vin30','输入 V',48,.1,800],['vo30','目标 V',12,.1,500],['L30','电感 μH',100,.1],['C30','电容 μF',220,.1],['f30','采样 kHz',100,1,2000],['time30','时长 ms',12,1,500],['adc30','ADC 位',12,4,24,1],['pwm30','PWM 位',10,4,24,1],['wait30','延迟周期',1,0,20,1],['dead30','死区 ns',45,0,2000],['noise30','噪声 mV',5],['kp30','Kp',.007],['ki30','Ki',12],['bw30','带宽 Hz',550,10,20000],button('go30','比较五种策略',true),button('tune30','PI 搜索'))+
note('共用虚拟仪器页的电源与负载。启动 1 ms，采样电压满量程为输入的 1.5 倍，含可重复噪声、周期延迟、占空比量化及死区近似。')+div('m30')+div('p30')+div('t30')))
render(15,panel('可编程电源与电子负载 · 同步 Buck',fields35(pick('kind31','负载类型',['CR 恒阻 Ω','CC 恒流 A','CP 恒功率 W','CV 钳位 V']),['lo31','初值',6,.01],['hi31','阶跃后',3,.01],['jump31','阶跃时刻 %',50,5,90],['sag31','末段输入变化 %',-10,-80,100],pick('alg31','控制器',ctrlNames),['level31','触发电压 V',10,-1000],pick('slope31','触发',['上升沿','下降沿']),button('go31','运行仪器',true),button('see31','送频谱 / 示波器'),button('freeze31','保留轨迹'))+note('电路参数在数字控制页设置。输入变化从 75% 时刻开始。CC / CP 有低压折返和 50 A 限流，CV 通过 0.1 Ω 钳位。')+div('m31')+div('p31')+div('a31'))+
panel('交流阻抗 · 串联 RLC',fields35(['R31','R Ω',1,0],['L31','L μH',10,.001],['C31','C μF',1,.001],button('z31','扫频 10 Hz～10 MHz'))+div('zview')))
function plant35(k,kp=num('kp30'),ki=num('ki30')){
 let [V,U,L,C,f,ms,bits,pwm,delay,dead,noise,w,l,h,j,s]=nums35('vin30 vo30 L30 C30 f30 time30 adc30 pwm30 wait30 dead30 noise30 bw30 lo31 hi31 jump31 sag31')
 let type=+val('kind31'),dt=.001/f,N=Math.round(ms*f),out=[],fifo=Array(delay).fill(0),x=0,i=0,acc=0,prev=0,z1=0,z2=0,z3=0,err=0,pk=0,energy=0,load=0,loss=0
 L*=1e-6;C*=1e-6;w*=2*Math.PI
 let M=Math.max(4,Math.ceil(15*dt/Math.sqrt(L*C)),Math.ceil(dt/(C*(type===3?.1:type===0?Math.min(l,h):1))*4))
 if(U>=V||N<40||N>60000||N*M>2e6)throw Error('请检查降压比、采样与时长，限制 40～60000 点和 200 万子步')
 const clamp=(a,b=0,c=.96)=>Math.max(b,Math.min(a,c)),quant=(x,m)=>Math.round(x*(2**m-1))/(2**m-1)
 function current(v,r){return [v/r,Math.min(r,50)*clamp(v,0,1),Math.min(50,r/Math.max(1,v))*clamp(v,0,1),clamp((v-r)*10,0,50)][type]}
 for(let n=0;n<N;n++){
 let t=n*dt,v=V*(n>=.75*N?1+s/100:1),r=n>=N*j/100?h:l,ref=U*Math.min(1,t/.001),y=1.5*V*quant(clamp((x+noise*.001*Math.sin(n*715.73))/(V*1.5),0,1),bits),e=ref-y,d=ref/v,il=current(x,r),slope=(i-il)/C
 if(k===0){acc=clamp(acc+ki*e*dt,-.3,.3);d+=kp*e+acc-.018*(i-il)}
 if(k===1){let cost=Infinity;for(let a=0;a<=48;a++){let u=a*.02,ip=i+dt*(v*u-x-.03*i)/L,yp=y+dt*((i+ip)/2-il)/C,g=(ref-yp)**2+.03*(ip-il-1.3*e)**2+.002*(u-prev)**2;if(g<cost){cost=g;d=u}}}
 if(k===2){let q=z1-y,b=v/L/C,wo=3*w;z1+=dt*(z2-3*wo*q);z2+=dt*(z3+b*prev-3*wo*wo*q);z3-=dt*wo**3*q;d=(w*w*(ref-z1)-2*w*z2-z3)/b}
 if(k===3)d+=.1*Math.tanh(3*(e-slope/w))
 fifo.push(quant(clamp(d),pwm));d=clamp(fifo.shift()-dead*1e-9/dt*Math.sign(i));prev=d
 for(let a=0;a<M;a++){
 let step=dt/M,im=i+.5*step*(v*d-x-.03*i)/L,xm=x+.5*step*slope
 xm=x+.5*step*(i-current(x,r))/C
 let io=current(xm,r)
 i+=step*(v*d-xm-.03*im)/L;x+=step*(im-io)/C
 energy+=step*v*d*im;load+=step*xm*io;loss+=step*.03*im*im
 }
 if(!Number.isFinite(x+i+z3)||Math.abs(i)>10000)throw Error('状态发散，请降低带宽或提高采样频率')
 if(n>=.25*N)err+=(x-U)**2
 pk=Math.max(pk,Math.abs(i));out.push([(n+1)*dt*1e6,x,i,d,v,current(x,r)])
 }
 return {out,rmse:Math.sqrt(err/(N-Math.ceil(.25*N))),pk,energy,load,loss,resid:energy-load-loss-.5*(L*i*i+C*x*x)}
}
btn('go30',()=>{
 let r=ctrlNames.map((name,k)=>{try{return {...plant35(k),name}}catch(e){return {name,error:e.message}}})
 el('m30').innerHTML=table(['策略','后 75% RMSE V','峰值 A','末值 V','状态'],r.map(x=>[x.name,fmt(x.rmse),fmt(x.pk),fmt(x.out?.at(-1)[1]),x.error||'完成']))
 draw('p30',r.filter(x=>x.out).map(x=>({name:x.name,points:x.out.map(a=>a.slice(0,2))})),'μs / V')
})
btn('tune30',()=>{
 let a=[]
 for(let p of [.002,.006,.012,.022])for(let i of [3,8,16,32]){let r=plant35(0,p,i);a.push({p,i,score:r.rmse+.002*r.pk})}
 let {p,i,score}=a.sort((a,b)=>a.score-b.score)[0];el('kp30').value=p;el('ki30').value=i;el('go30').click();el('t30').textContent='16 组候选 · RMSE + 0.002 × 峰值电流 = '+fmt(score)
})
let hold31
btn('go31',()=>{
 let a=plant35(+val('alg31')),r=a.out,y=num('level31'),d=+val('slope31')?-1:1,j=r.findIndex((x,i)=>i&&d*(x[1]-y)>=0&&d*(r[i-1][1]-y)<0)
 log35('instrument',r)
 metric35('m31',{'首次触发 μs':fmt(r[j]?.[0]),'平均输入 W':fmt(a.energy*1e6/r.at(-1)[0]),'平均负载 W':fmt(a.load*1e6/r.at(-1)[0]),'绕组损耗 W':fmt(a.loss*1e6/r.at(-1)[0]),'储能修正残差 μJ':fmt(a.resid*1e6)})
 draw('p31',[{name:'输出 V',points:r},...(hold31?[{name:'上次 V',points:hold31}]:[])],'μs',j<0?[]:[[r[j][0],'触发']])
 chart35('a31',r.map(x=>[x[0],x[2],x[5]]),['电感 A','负载 A'],'μs')
})
btn('freeze31',()=>{hold31=memory35.instrument;notice('下一次运行叠加上一条轨迹')})
btn('see31',()=>pass35(memory35.instrument,['输出 V','电感 A','占空比','输入 V','负载 A'],'虚拟仪器'))
btn('z31',()=>{let [r,l,c]=nums35('R31 L31 C31');draw('zview',[{name:'阻抗 Ω',points:Array.from({length:601},(_,i)=>{let f=10**(1+i/100),w=f*Math.PI*2;return [f,Math.hypot(r,w*l*1e-6-1e6/(w*c))]})}],'Hz',[[1e6/(2*Math.PI*Math.sqrt(l*c)),'谐振']],true)})

render(16,panel('虚拟设备群 · 通信与健康回放',fields35(['cnt32','设备数',4,1,20,1],['loss32','丢包 %',4,0,90],['lag32','通信延迟 ms',3,0,100,1],['noise32','测量噪声 mV',30,.1,500],['age32','每千小时退化 %',3,.01,20],['warn32','告警退化 %',15,1,80],['seed32','随机种子',35,1,1e8,1],pick('filter32','状态估计',['EKF','UKF']),pick('inj32','首台故障',['传感器偏置','通信中断','增益漂移','无']),button('go32','生成设备流',true))+
note('每毫秒一个数据包，记录 2 秒。设备采用不同初始服役小时数，退化率按预设线性外推。隐状态为等效串联电阻，观测为负载端功率，滤波不使用真实电阻。')+div('list32')+line('<select id=x_dev32></select>',[''].map(()=>field('at32','回溯 ms',1600,0,1999,1)).join(''),button('back32','回溯'),button('send32','送残差回放'),button('save32','导出全部'))+div('m32')+div('p32')))
function view32(){
 let d=memory35.fleet?.[+val('dev32')];if(!d)throw Error('请先生成设备流')
 let i=num('at32'),x=d.rows[i];metric35('m32',{'时刻 ms':i,'真值 mΩ':fmt(x[1]),'估计 mΩ':fmt(x[2]),'接收 W':fmt(x[3]),'观测时间 ms':x[4]??'丢包','残差 W':fmt(x[5])})
 draw('p32',[1,2].map(k=>({name:k===1?'注入真值':'滤波估计',points:d.rows.map(x=>[x[0],x[k]])})),'ms / mΩ',[[i,'回溯']])
}
btn('go32',()=>{
 let [N,loss,lag,noise,age,warn,seed]=nums35('cnt32 loss32 lag32 noise32 age32 warn32 seed32'),filter=+val('filter32'),fault=+val('inj32')
 let rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),fleet=[]
 for(let k=0;k<N;k++){
 let rows=[],history=[],x=.08,p=.0004,dropped=0,alerts=0,hours=k*900,rate=age*(1+k*.05),deg=rate*hours/1000,r0=.08*(1+deg/100),recent=0
 for(let t=0;t<2000;t++){
 let R=3+Math.sin(t/65),h=u=>144*R/(R+u)**2,power=h(r0),sig=2*12*noise/1000/R,active=k===0&&t>=1000&&t<1600
 history.push([R,power+sig*(rand()+rand()+rand()-1.5)*2+(active?[1.5,0,(t-1000)*.004,0][fault]:0),power])
 let src=t-lag,obs=null,e=null;p+=1e-9
 if(src<0||rand()<loss/100||active&&fault===1){dropped++;recent++}
 else{
 let [l,z]=history[src],f=u=>144*l/(l+u)**2,sigma=24*noise/1000/l,H=-288*l/(l+x)**3,mean=f(x),varY=sigma*sigma+H*H*p,cov=p*H
 if(filter){let a=Math.sqrt(3*p),u=f(x+a),v=f(x-a);mean=(4*f(x)+u+v)/6;cov=a*(u-v)/6;varY=sigma*sigma+((u-mean)**2+(v-mean)**2+4*(f(x)-mean)**2)/6}
 obs=z;e=z-mean;if(Math.abs(e)>4*Math.sqrt(varY))alerts++
 x=Math.min(2,Math.max(.0001,x+cov/varY*e));p=Math.max(1e-12,p-cov*cov/varY);recent=0
 }
 rows.push([t,1000*r0,1000*x,obs,obs==null?null:src,e,12*R/(R+x),12*R/(R+r0),recent])
 }
 let estimate=100*(x/.08-1)
 fleet.push({hours,rate,rows,dropped,alerts,estimate,remaining:estimate<0||alerts>20||rows.some(a=>a[8]>lag+20)?null:Math.max(0,1000*(warn-estimate)/rate),offline:rows.some(a=>a[8]>lag+20)})
 }
 log35('fleet',fleet);el('list32').innerHTML=table(['设备','已用 h','估计退化 %','距阈值 h · 假设','缺包','4σ 异常','断流'],fleet.map((a,i)=>[i+1,a.hours,fmt(a.estimate),a.remaining==null?"异常 · 暂停外推":fmt(a.remaining),a.dropped,a.alerts,a.offline?'有':'无']))
 el('dev32').replaceChildren(...fleet.map((x,i)=>new Option('设备 '+(i+1),i)));view32()
})
el('dev32').onchange=view32;btn('back32',view32);export35('save32','fleet')
btn('send32',()=>{view32();identify(memory35.fleet[+val('dev32')].rows.map(x=>[x[0]*1000,x[6],x[7]]));show(5);notice('来源为仿真设备的估计与真值电压，非实测')})
const cat35=['MOSFET','IGBT','SiC','GaN','电阻','电容','电感','变压器','驱动','传感器','MCU','散热器','风扇','其他']
const columns35=['类别','料号','耐压 V','额定 A','斜阻 mΩ','单价 ¥','数量','来源 / 备注']
render(17,panel('本地器件库与 BOM',line('<input id=x_find33 type=text placeholder="搜索料号、来源和类别">',button('match33','筛选'),button('board33','生成画布清单'),button('csv33','导出选中 BOM'),button('db33','备份 JSON'),dataFile('f33','.json'),button('read33','合并资料'))+
fields35(['vol33','最低耐压 V',0],['cur33','最低额定 A',0],['budget33','预算 ¥',500],['amp33','估算 RMS A',5],button('sort33','比较候选'))+div('metric33')+div('list33')+div('rank33')+note('内置四款器件参数来自已有仿真库。价格、额定电流未知时留空，筛选有下限时排除未知项。仅比较斜阻铜耗，不包含开关损耗和 IGBT 膝压。'))+
panel('新增或更新记录',fields35(pick('type33','类别',cat35),'<input type=text id=x_name33 placeholder="料号">',...['耐压 V','额定 A','斜阻 mΩ','单价 ¥','数量'].map((s,i)=>['d33'+i,s,i===4?1:0,0]),'<input type=text id=x_src33 placeholder="数据来源 / 封装 / 替代关系">',button('add33','保存到本机',true))+note('前四个数字填 0 代表未知。按类别和料号更新。')))
let db35=Object.entries(proTools.getParts()).map(([t,x])=>[cat35['NQUB'.indexOf(t)],x[0],x[1],null,x[3],null,1,'内置模型 · 待核对']),chosen35=new Set()
function validate33(rows){if(!Array.isArray(rows)||rows.length>3000||rows.some(a=>!Array.isArray(a)||a.length!==8||!cat35.includes(a[0])||typeof a[1]!=='string'||!a[1].trim()||typeof a[7]!=='string'||!a.slice(2,7).every(x=>x===null||Number.isFinite(x)&&x>=0)||!Number.isInteger(a[6])))throw Error('请导入本页备份的器件 JSON')}
try{let a=JSON.parse(localStorage.parts35);validate33(a);db35=a}catch{}
function selected33(){return db35.filter((v,i)=>chosen35.has(i))}
function list33(){
 let q=val('find33').toLowerCase(),v=num('vol33'),i=num('cur33'),budget=num('budget33'),a=db35.map((r,j)=>[j,...r]).filter(r=>r.join(' ').toLowerCase().includes(q)&&r[3]>=v&&r[4]>=i)
 el('list33').innerHTML=table(['加入',...columns35],a.map(r=>r.map(x=>x??'—')))
 el('list33').querySelectorAll('td:first-child').forEach((td,n)=>{let j=a[n][0],x=document.createElement('input');x.type='checkbox';x.checked=chosen35.has(j);x.onchange=()=>{if(x.checked)chosen35.add(j);else chosen35.delete(j);totals()};td.replaceChildren(x)})
 function totals(){let s=selected33(),c=s.reduce((x,r)=>x+r[5]*r[6],0),u=s.filter(r=>r[5]==null).length;metric35('metric33',{'符合条件':a.length,'已选型号':s.length,'已知小计 ¥':fmt(c),'缺价项':u,'预算':c>budget?'超出':u?'待补价':'范围内'})}
 totals();return a
}
function insert33(rows){
 validate33(rows);let next=db35.slice();for(let x of rows){let i=next.findIndex(y=>x[0]===y[0]&&x[1]===y[1]);if(i<0)next.push(x);else next[i]=x}
 validate33(next);localStorage.parts35=JSON.stringify(next);db35=next;list33()
}
btn('match33',list33);btn('db33',()=>save('Parts.json',db35));btn('read33',async()=>insert33(JSON.parse(await fileText('f33'))))
btn('add33',()=>insert33([[cat35[+val('type33')],val('name33').trim(),...[0,1,2,3].map(i=>num('d33'+i)||null),num('d334'),val('src33')]]))
btn('sort33',()=>{let I=num('amp33'),a=list33().filter(r=>r[5]!=null&&r[6]!=null&&r[6]*r[7]<=num('budget33')).sort((a,b)=>a[5]-b[5]);el('rank33').innerHTML=a.length?table(['预算内型号','每只 I²R W','单价'],a.map(r=>[r[2],fmt(I*I*r[5]/1000),r[6]])):note('缺少价格或斜阻数据，或预算内无候选。')})
const safeCSV35=a=>a.map(r=>r.map(x=>typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'"+x:x))
btn('csv33',()=>csv('BOM',columns35,safeCSV35(selected33())))
btn('board33',()=>csv('Canvas-BOM',['位号','类型','参数'],safeCSV35(board.doc.parts.filter(a=>!['J','G'].includes(a.t)).map(a=>[a.id,B35.types[a.t][0],a.v.map((v,i)=>B35.types[a.t][2+i][0]+' '+v+B35.types[a.t][2+i][1]).join(' / ')]))))
list33()
render(18,panel('画布并行验证 · 步长、稳态与容差',fields35(['workers34','并行数',3,1,6,1],['tol34','RLC 公差 %',5,0,30],['goal34','允许相对差 %',1,.001,100],button('run34','并行验证',true),button('sp34','送 ngspice 交叉验证'),button('save34','导出报告'))+note('取画布首探头，比较末两段各 10% 窗口的时间加权均值。原生求解器最多 30000 步，超过时自动选 15000 和 30000 步。容差采用共同倍率及单类偏移。')+div('m34')+div('p34')+div('log34'))+
panel('理想 Buck CCM · 批量频响',line(button('gpu34','GPU 计算与 CPU 抽查'),button('cpu34','CPU 扫频'))+note('从控制设计页读取 Vin、L、C 和负载。九组 LC 角点各 4096 个频点，仅针对理想占空比到输出传递函数。GPU 需要 WebGPU 支持。')+div('gpuStat')+div('gain34')))
async function parallel34(doc,count,tol){
 let n=Math.min(doc.steps,15000),jobs=[[n,1,1,1],[n*2,1,1,1]]
 for(let u of [-tol,tol])for(let i=0;i<4;i++)jobs.push([n,...[1,2,3].map(k=>!i||i===k?1+u:1)])
 let pool=[],url=URL.createObjectURL(new Blob([boardCore.toString()+';const stats='+stats.toString()+';onmessage='+function(e){
 let {doc,j,job}=e.data
 try{
 doc.steps=job[0];for(let a of doc.parts){let k=['','R','L','C','CE'].indexOf(a.t);if(k>0)a.v[0]*=job[Math.min(3,k)]}
 let r=boardCore().solve(doc).rows;if(!doc.probes.length)throw Error('请放置探头')
 let t=r.at(-1)[0],prev=stats(r.filter(x=>x[0]>=.8*t&&x[0]<=.9*t)),last=stats(r.filter(x=>x[0]>=.9*t))
 postMessage({j,job,prev,last})
 }catch(e){postMessage({j,job,error:e.message})}
 }.toString()],{type:'text/javascript'}))
 return new Promise((resolve,reject)=>{
 let next=0,out=[],done=0
 function finish(msg){pool.forEach(x=>x.terminate());clearTimeout(timeout);URL.revokeObjectURL(url);task=null;el('cancel').hidden=true;if(msg)reject(Error(msg));else resolve(out)}
 let timeout=setTimeout(()=>finish('并行计算超时'),180000)
 task=()=>finish('已停止');el('cancel').hidden=false
 function send(w){if(next<jobs.length)w.postMessage({doc,j:next,job:jobs[next++]})}
 for(let i=0;i<count;i++){let w=new Worker(url);pool.push(w);w.onerror=e=>finish(e.message||'线程异常');w.onmessage=e=>{out[e.data.j]=e.data;notice('已完成 '+(++done)+' / '+jobs.length);if(done===jobs.length)finish();else send(w)};send(w)}
 })
}
btn('run34',async()=>{
 ensure();let d=structuredClone(board.doc),limit=num('goal34'),t=performance.now(),workers=num('workers34'),out=await parallel34(d,workers,num('tol34')/100)
 let [a,b]=out,ratio=(a,b)=>100*Math.abs(a.avg-b.avg)/Math.max(1e-10,b.rms)
 log35('report',{d,limit,out,workers,ms:performance.now()-t})
 el('log34').innerHTML=table(['步数','R ×','L ×','C ×','前窗','末窗','末窗 RMS','漂移 %'],out.map(o=>[...o.job,fmt(o.prev?.avg),fmt(o.last?.avg),fmt(o.last?.rms),o.error||fmt(ratio(o.prev,o.last))]))
 if(a.error||b.error)throw Error(a.error||b.error)
 let diff=ratio(a.last,b.last),drift=ratio(b.prev,b.last),y=out.slice(2).filter(o=>o.last).map(o=>o.last.avg)
 metric35('m34',{'用时 ms':fmt(performance.now()-t),'均值差 / RMS %':fmt(diff),'末窗漂移 %':fmt(drift),'容差结果区间':fmt(Math.min(...y))+' ～ '+fmt(Math.max(...y)),'数值检查':out.some(x=>x.error)?'存在失败':Math.max(diff,drift)>limit?'继续细化或延长':'两项低于阈值'})
 notice('只检查首探头的两项指标，不代表整个模型准确')
})
export35('save34','report')
btn('sp34',()=>{fromBoard();show(0);el('ngRun').click()})
async function gain35(gpu){
 let [v,l,c,r,tol]=nums35('lv ll lc lr tol34'),n=4096,N=n*9,h=tol/100
 let data=new Float32Array(N*4),result=new Float32Array(N),t=performance.now()
 for(let i=0;i<N;i++){let w=2*Math.PI*10**(1+5*(i%n)/(n-1)),a=l*1e-6*(1+h*(Math.floor(i/n)%3-1)),b=c*1e-6*(1+h*(Math.floor(i/n/3)-1));data.set([w,a,b,r],4*i)}
 function gain(i){let [w,a,b,d]=data.subarray(i*4,i*4+4);return v/Math.hypot(1-w*w*a*b,w*a/d)}
 if(gpu){
 let adapter=await navigator.gpu?.requestAdapter();if(!adapter)throw Error('WebGPU 不可用，请用 CPU 扫频')
 let device=await adapter.requestDevice()
 try{
 let buf=(size,usage)=>device.createBuffer({size,usage}),input=buf(data.byteLength,136),out=buf(N*4,132),copy=buf(N*4,9)
 device.queue.writeBuffer(input,0,data)
 let code='@group(0) @binding(0) var<storage,read> x:array<vec4f>; @group(0) @binding(1) var<storage,read_write> y:array<f32>; @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){let a=x[id.x];y[id.x]='+v.toExponential(10)+'/length(vec2f(1.0-a.x*a.x*a.y*a.z,a.x*a.y/a.w));}'
 let pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module:device.createShaderModule({code}),entryPoint:'main'}}),cmd=device.createCommandEncoder(),p=cmd.beginComputePass()
 p.setPipeline(pipe);p.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[input,out].map((buffer,binding)=>({binding,resource:{buffer}}))}));p.dispatchWorkgroups(N/64);p.end();cmd.copyBufferToBuffer(out,0,copy,0,N*4);device.queue.submit([cmd.finish()]);await copy.mapAsync(1);result.set(new Float32Array(copy.getMappedRange()));copy.unmap()
 }finally{device.destroy()}
 }else for(let i=0;i<N;i++)result[i]=gain(i)
 let err=0;for(let i=0;i<N;i+=17)err=Math.max(err,Math.abs(result[i]/gain(i)-1))
 if(!(err<.005))throw Error('抽查差异超限，请改用 CPU')
 metric35('gpuStat',{'路径':gpu?'WebGPU':'CPU','频点总数':N,'相对差最大 %':fmt(err*100),'含初始化 ms':fmt(performance.now()-t)})
 draw('gain34',Array.from({length:9},(_,j)=>({name:'角点 '+(j+1),points:Array.from({length:n},(_,i)=>[data[i*4]/(2*Math.PI),20*Math.log10(result[j*n+i])])})),'Hz / dB',[],true)
}
btn('gpu34',()=>gain35(true));btn('cpu34',()=>gain35(false))
render(19,panel('常用工具 · 拖动调整顺序',div('quick35')+line(button('reset35','重置布局'),button('style35','主题和停靠位置'),button('restore35','恢复最近备份'),button('history35','查看操作记录'))+note('Ctrl + K 查找工具。拖动各页的卡片标题调整顺序，双击折叠。独立窗口可移到第二块屏幕。重要设计请在工程管理导出。')+div('hist35'))+
panel('快速开始',note('先打开自主实验，输入 24 V 转 12 V、60 W，点击开始实验。选中方案后载入画布，运行仿真，再到数值验证。')+note('双脉冲、磁场、电热和虚拟仪器使用各自的参数。跨页传值请使用指定按钮。设备群使用合成数据。')+line(button('jump26','自主实验',true),button('jump25','当前画布'),button('jump34','验证结果'))))
let order35=Array.from({length:28},(_,i)=>i),drag35,history35=[]
try{let a=JSON.parse(localStorage.order35);if(a.length===28&&order35.every(i=>a.includes(i)))order35=a}catch{}
function quick35(){
 el('quick35').innerHTML=line(...order35.map(i=>button('jumpTo'+i,(16+i)+'　'+names23[i])))
 for(let i of order35){
 let x=el('jumpTo'+i);x.draggable=true;x.ondragstart=()=>drag35=i;x.ondragover=e=>e.preventDefault();x.ondrop=e=>{e.preventDefault();if(!order35.includes(drag35))return;order35.splice(order35.indexOf(drag35),1);order35.splice(order35.indexOf(i),0,drag35);localStorage.order35=JSON.stringify(order35);quick35()}
 btn('jumpTo'+i,()=>show(i))
 }
}
quick35()
for(let i of order35){
 let page=el('page'+i),cards=[...page.querySelectorAll(':scope > .xp')]
 if(!cards.length||page.children.length!==cards.length)continue
 let key='panels35-'+i
 try{let ids=JSON.parse(localStorage[key]);if(ids.length===cards.length&&cards.every((a,j)=>ids.includes(j)))ids.forEach(j=>page.append(cards[j]))}catch{}
 let drag
 for(let x of cards){
 let h=x.querySelector('h3');h.draggable=true;h.className='drag35';h.ondblclick=()=>x.classList.toggle('fold35');h.ondragstart=()=>drag=x;x.ondragover=e=>e.preventDefault();x.ondrop=e=>{e.preventDefault();if(!drag||drag===x)return;let below=e.clientY>x.getBoundingClientRect().top+x.offsetHeight/2;page.insertBefore(drag,below?x.nextSibling:x);localStorage[key]=JSON.stringify([...page.children].map(y=>cards.indexOf(y)));drag=null}
 }
}
root.addEventListener('click',e=>{let x=e.target.closest('button');if(!x)return;history35.unshift([new Date().toLocaleTimeString(),names23[tab],x.innerText]);history35.length=Math.min(100,history35.length)},true)
btn('history35',()=>el('hist35').innerHTML=table(['本次会话','所在页','动作'],history35))
btn('reset35',()=>{order35.sort((a,b)=>a-b);localStorage.order35=JSON.stringify(order35);quick35();for(let i of order35)localStorage.removeItem('panels35-'+i);notice('工具顺序已恢复，面板顺序将于重启后恢复')})
btn('style35',()=>show(7));btn('jump26',()=>show(10));btn('jump25',()=>choose(8));btn('jump34',()=>show(18))
btn('restore35',()=>{let x=backups().find(a=>a.name.startsWith('自动备份'));if(!x)throw Error('暂无自动备份');restore23(x)})
root.addEventListener('change',e=>{if(e.target.matches('input[type=number],#x_net,#x_models'))auto23()})

el('page14').insertAdjacentHTML('beforeend',panel('DAB 双向调制 · 最小 RMS 搜索',fields35(['dv1','原边 V',400,1,2000],['dv2','副边 V',48,1,2000],['dn','匝比 Np/Ns',8,.01,200],['dl','串联 μH',40,.01],['df','频率 kHz',100,.1,5000],['dp','目标 W · 可负',3000,-1e6,1e6],['dtol','容许误差 %',2,.01,30],button('dab35','搜索 4 类移相',true),button('dscope','波形对比'))+div('dres')+div('dplot')+note('理想桥、无死区，按 1° 分段积分，内移相以 15° 搜索。每半周期电流反对称。按达标优先、RMS 次之排序。负功率表示反向。')))
function dab35(){
 let [V,U,n,L,f,P,tol]=nums35('dv1 dv2 dn dl df dp dtol'),scale=1000/(360*f*L),sign=P<0?-1:1,solution=[]
 if(!P)throw Error('目标不能为零')
 const square=a=>((a+1080)%360)<180?1:-1
 function run(a,b,h,detail=false){
 let I=0,s=0,e=0,peak=0,r=[],power=0,min=0,max=0
 for(let t=0;t<180;t++){
 let u=V*(square(t)-square(t-a))/2,v=U*n*(square(t-h)-square(t-h-b))/2,d=(u-v)*scale
 power+=v*(I+d/2);s+=I+d/2;e+=I*I+I*d+d*d/3
 if(detail)r.push([t,u,v,I]);I+=d;min=Math.min(min,I);max=Math.max(max,I)
 }
 let offset=-I/2
 power=(power+offset*(squareSum(b,h))*U*n)/180
 let rms=Math.sqrt(Math.max(0,(e+2*offset*s)/180+offset**2)),err=100*Math.abs(power/P-1)
 return {a,b,h,power,rms,peak:Math.max(Math.abs(min+offset),Math.abs(max+offset)),err,ok:err<=tol,rows:detail?[1,-1].flatMap((k,j)=>r.map(([t,u,v,i])=>[(180*j+t)*1000/(360*f),k*u,k*v,k*(i+offset)])):null}
 }
 function squareSum(b,h){let a=0;for(let t=0;t<180;t++)a+=(square(t-h)-square(t-h-b))/2;return a}
 function less(x,y){return !y||(+y.ok-+x.ok||(x.ok?x.rms-y.rms:x.err-y.err))<0}
 for(let m of ['SPS','EPS','DPS','TPS']){
 let best
 for(let a=30;a<=180;a+=15)for(let b=30;b<=180;b+=15){
 if(m==='SPS'&&a+b!==360||m==='EPS'&&b!==180||m==='DPS'&&a!==b)continue
 for(let h=-105;h<=105;h++){let z=run(a,b,h);if(less(z,best))best=z}
 }
 solution.push({...run(best.a,best.b,best.h,true),m})
 }
 solution.sort((x,y)=>less(x,y)?-1:less(y,x)?1:0);let best=solution[0];log35('dab',best.rows)
 el('dres').innerHTML=table(['策略','原内 °','副内 °','外移 °','功率 W','RMS A','峰值 A','误差 %','状态'],solution.map(x=>[x.m,x.a,x.b,x.h,fmt(x.power),fmt(x.rms),fmt(x.peak),fmt(x.err),x.ok?'达标':'未达标']))
 draw('dplot',solution.map(x=>({name:x.m,points:x.rows.map(a=>[a[0],a[3]])})),'μs / 电感电流 A')
}
btn('dab35',dab35);btn('dscope',()=>pass35(memory35.dab,['原边 V','折算副边 V','电感 A'],'DAB 移相'))
el('page13').insertAdjacentHTML('beforeend',panel('Foster 瞬态热阻 · 矩形功率脉冲',fields35(['pulse29','功率 W',25,.01],['width29','脉宽 ms',100,.001],button('foster','计算热响应'))+'<textarea id=x_ft class=short35>0.12,0.002\n0.38,0.05\n0.7,1.2</textarea>'+note('每行是一阶支路的热阻 K/W、时间常数 s。示例参数仅用于演示。')+div('ftplot')))
btn('foster',()=>{
 let a=val('ft').trim().split('\n').map(s=>s.split(',').map(Number)),T=num('width29')/1000,P=num('pulse29'),A=num('amb29')
 if(a.length>40||a.some(x=>x.length!==2||!x.every(v=>isFinite(v)&&v>0)))throw Error('每行两个正数')
 let rows=Array.from({length:2001},(_,i)=>{let t=i*T/500;return [1000*t,A+a.reduce((s,[r,tau])=>s+P*r*(1-Math.exp(-Math.min(T,t)/tau))*Math.exp(-Math.max(0,t-T)/tau),0)]})
 chart35('ftplot',rows,['结温估算 °C'],'ms')
})
el('page10').insertAdjacentHTML('beforeend',panel('让本机 Qwen 规划实验',line(button('ai26','从上方需求提取规格'),button('adopt26','采用结构化规格'))+div('plan26')+note('模型建议先预览再采用。点击开始实验才会调用求解器。未描述的输入波动、轻载等参数会使用默认假设。')))
let plan26
btn('ai26',async()=>{
 if(!proTools.ready())throw Error('本地模型忙')
 if(window.studioAiIssue||!window.chrome?.webview)throw Error('本地 AI 未配置，可填写完整规格后直接开始实验。')
 plan26=null;el('plan26').textContent='读取本机模型…'
 let s=await proTools.ask([{role:'system',content:'仅输出 JSON 对象。提取直流转换需求。low和high为最低最高输入V，恒压时相同，vo为输出V，power为瓦，light为轻载百分比默认25，mode为0通用、1隔离、2双向。缺失输入输出功率填0。不要推测器件参数。'},{role:'user',content:val('intent').slice(0,1200)}],{type:'object',properties:Object.fromEntries(['low','high','vo','power','light','mode'].map(k=>[k,{type:'number'}])),required:['low','high','vo','power','light','mode']})
 let a=JSON.parse(s)
 if(!['low','high','vo','power','light','mode'].every(k=>Number.isFinite(a[k]))||a.low<=0||a.high<a.low||a.vo<=0||a.power<=0||a.light<=0||a.light>=100||![0,1,2].includes(a.mode)){el('plan26').textContent='规格不完整，请补充电压、功率和轻载范围。';return}
 let brief=a.low+'～'+a.high+' V 转 '+a.vo+' V，'+a.power+' W，轻载 '+a.light+'%'
 plan26={brief,mode:a.mode};el('plan26').textContent=brief+' · '+['通用','隔离','双向'][a.mode]
})
btn('adopt26',()=>{if(!plan26)throw Error('请先生成实验计划');el('intent').value=plan26.brief.replace(/^(\d+(?:\.\d+)?)～\1 /,'$1 ');el('m26').value=plan26.mode;window.scrollTo(0,0)})

el('page10').insertAdjacentHTML('beforeend',panel('Buck 双求解器折中校正',line(button('repair26','按两边偏差试调占空比',true),button('loadfix26','载入试调副本'),button('proof26','下载复核记录'))+note('仅适用于已比选的单开关 Buck，采用额定点两个模型中较大的绝对误差作评分。试调副本未重跑全工况，不覆盖原排名。')+div('fix26')))
let fixed26
btn('repair26',async()=>{
 ensure();let a=chosen26();if(a.o.m!==1)throw Error('请选择 Buck')
 let d=structuredClone(a.doc),w=d.parts.find(p=>p.t==='W'),r=[],V=a.o.vo
 fixed26=null
 if(!w||!d.probes[0]||d.probes[0].mode!=='V'||d.probes[0].ref)throw Error('需要单端输出探头和栅极驱动')
 let key='v('+(B35.network(d).nodes[d.probes[0].at]+1)+')'
 for(let j=0;j<3;j++){
 notice('额定点校正 · '+(j+1)+' / 3')
 let native=B35.solve(d).rows,v=stats(native.filter(x=>x[0]>=.95*d.duration)).avg,net=convert(d)+'\n',y=[],logs=[]
 for(let deck of [net,halve(net)]){
 let {data,log}=await singleNg(deck),g=data.find(x=>x.name===key)
 if(!g)throw Error('找不到输出向量')
 let rows=Array.from(data[0].values,(t,i)=>[t*1e6,g.values[i]]);y.push(stats(rows.filter(x=>x[0]>=.95*d.duration)).avg);logs.push(log)
 }
 let score=Math.max(Math.abs(v-V),Math.abs(y[1]-V)),ok=Math.abs(y[1]-y[0])<.005*V
 r.push({net,logs,doc:structuredClone(d),v,y,score,ok})
 el('fix26').innerHTML=table(['占空比 %','原生 V','SPICE V','半步 V','较大偏差 V','步长'],r.map(o=>[fmt(o.doc.parts.find(p=>p.t==='W').v[3]),fmt(o.v),fmt(o.y[0]),fmt(o.y[1]),fmt(o.score),o.ok?'通过':'敏感']))
 if(!ok||score<.001*V)break
 w.v[3]=Math.min(95,Math.max(5,w.v[3]+Math.max(-3,Math.min(3,80*(V-(v+y[1])/2)/a.o.vin))))
 }
 log35('correction',r);let best=r.filter(x=>x.ok).sort((a,b)=>a.score-b.score)[0];if(!best)throw Error('步长敏感，不采用校正')
 fixed26={a,best};notice('较大绝对误差从 '+fmt(r[0].score)+' V 到 '+fmt(best.score)+' V。试调副本只验证了额定点。')
})
btn('loadfix26',()=>{if(!fixed26||chosen26()!==fixed26.a)throw Error('请对当前候选先运行校正');board.loadTrial(structuredClone(fixed26.best.doc),fixed26.a.t,60)})
export35('proof26','correction')
el('page14').insertAdjacentHTML('beforeend',panel('LLC / CLLC 调频 · 基波近似',fields35(pick('llc35','拓扑',['LLC','CLLC']),['lv35','输入 V',400,1],['lo35','目标 V',48,1],['ln35','匝比',8,.01],['ll35','Lr μH',40,.1],['lc35','Cr nF',63,.1],['lm35','Lm μH',240,.1],['lr35','满载 Ω',2.4,.1],['lf35','最低 kHz',60,1],['lh35','最高 kHz',180,1],button('tank35','生成前馈表',true))+div('lt35')+div('lg35')+note('CLLC 副边谐振参数折算到原边后与原边相同，串联电阻 0.1 Ω。优先感性区内误差低于 1% 的低电流点，不能据此保证 ZVS。')))
btn('tank35',()=>{
 let [v,vo,n,L,C,Lm,R,lo,hi]=nums35('lv35 lo35 ln35 ll35 lc35 lm35 lr35 lf35 lh35')
 if(hi<=lo)throw Error('检查频率范围')
 let rows=[],lines=[]
 for(let vin of [.9*v,v,1.1*v])for(let load of [10,25,50,75,100]){
 let a=Array.from({length:801},(_,i)=>{let f=lo+(hi-lo)*i/800,q=fha({vin,n,L,C,Lm,L2:L,C2:C,R:R*100/load,f,r:.1},+val('llc35')),err=100*Math.abs(q.vo/vo-1);return {...q,f,err,ok:err<=1&&q.phase>0}})
 if(vin===v)lines.push({name:load+'%',points:a.map(x=>[x.f,x.vo])})
 let b=a.sort((x,y)=>+y.ok-+x.ok||(x.ok?x.rms-y.rms:x.err-y.err))[0]
 rows.push([fmt(vin),load,fmt(b.f),fmt(b.vo),fmt(b.rms),fmt(b.phase),b.ok?'候选':'未满足'])
 }
 el('lt35').innerHTML=table(['输入 V','负载 %','频率 kHz','输出 V','RMS A','相位 °','筛查'],rows);draw('lg35',lines,'标称输入 · kHz / V')
})
el('page18').insertAdjacentHTML('beforeend',panel('容差代理模型 · 独立留出验证',line(button('sur35','拟合并验证'),button('surcsv','下载样本'))+div('surOut')+note('先执行并行验证。用单参数正负扰动建立线性代理，用未参与拟合的同向三参数扰动验证。抽样区间均匀独立，结果只用于初筛。')))
btn('sur35',()=>{
 let a=memory35.report?.out;if(!a||a.some(x=>!x.last))throw Error('先完成 10 个有效验证算例')
 let y=a.map(x=>x.last.avg),coef=[0,1,2].map(i=>(y[i+7]-y[i+3])/2),p=(u,v,w)=>y[0]+u*coef[0]+v*coef[1]+w*coef[2],seed=35,rand=()=>2*(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296-1
 let s=Array.from({length:4096},()=>{let x=[rand(),rand(),rand()];return [...x,p(...x)]}).sort((a,b)=>a[3]-b[3])
 log35('sur',s);metric35('surOut',{'低角点绝对差':fmt(Math.abs(p(-1,-1,-1)-y[2])),'高角点绝对差':fmt(Math.abs(p(1,1,1)-y[6])),'P05':fmt(s[204][3]),'中位数':fmt(s[2048][3]),'P95':fmt(s[3891][3])})
})
btn('surcsv',()=>{if(!memory35.sur)throw Error('请先拟合');csv('screening',['R_norm','L_norm','C_norm','predicted'],memory35.sur)})

el('page11').insertAdjacentHTML('beforeend',panel('磁件空间预览 · 依照磁件选型页的匝数',line(button('preview35','刷新预览'),'<label>旋转视角<input type=range min=-170 max=170 value=30 id=x_angle35></label>')+div('shape35')+note('磁路以矩形骨架示意。最多绘制 60 圈用于展示绕向与层次，未考虑实际布线和绝缘间距。')))
function preview35(){
 let [V,F,B,N,L,P,A]=nums35('mV mF mB mN mL mP ma'),ind=+val('mk'),np=Math.ceil((ind?L*P:250*V/F)/B/A),ns=ind?0:Math.max(1,Math.round(np/N)),t=+val('angle35')*Math.PI/180,c=Math.cos(t),s=Math.sin(t),faces=[]
 function add(pts,color,stroke,width=1){
 let p=pts.map(([x,y,z])=>[x*c+z*s,y,z*c-x*s])
 faces.push([p.reduce((a,r)=>a+r[2],0)/p.length,'<polyline points="'+p.map(([x,y,z])=>[360+4*x,180+3.5*y+1.6*z].join(',')).join(' ')+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'])
 }
 function box(x,y,w,h,d){
 let p=[-d,d].flatMap(z=>[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]])
 for(let f of [[0,1,2,3],[4,5,6,7],[0,4,5,1],[1,2,6,5],[2,3,7,6],[3,0,4,7]])add([...f,f[0]].map(j=>p[j]),'#253c54','#7593aa')
 }
 box(-44,-30,88,8,8);box(-44,22,88,8,8);box(-44,-22,9,44,8);box(35,-22,9,44,8);box(-9,-22,18,44,8)
 for(let [n,y,color] of [[np,-19,'#ffbd65'],[ns,2,'#5ce6ce']]){
 let count=Math.min(30,n);for(let j=0;j<count;j++)for(let k=0;k<24;k++)add([k,k+1].map(l=>[18*Math.cos(l*Math.PI/12),y+17*(j+l/24)/count,14*Math.sin(l*Math.PI/12)]),'none',color,2)
 }
 el('shape35').innerHTML='<svg viewBox="0 0 720 380">'+faces.sort((a,b)=>a[0]-b[0]).map(a=>a[1]).join('')+'<text x="25" y="355">原边 '+np+' 匝　副边 '+ns+' 匝</text></svg>'
}
btn('preview35',preview35);el('angle35').oninput=preview35
el('page14').insertAdjacentHTML('beforeend',panel('强化学习 · 离线占空比微调',fields35(['epochs35','训练回合',60,5,250,1],['seed35','种子',35,1,100000,1],button('train35','训练并留出测试',true),button('policy35','导出动作表'))+note('表格 Q 学习按误差及电感电流余量选择占空比修正。沿用 Buck 的输入、输出、L、C、采样。训练用随机恒阻阶跃，测试用未参与训练的负载序列。无噪声、延迟和保护，仅用于算法比较。')+div('rl35')+div('rlplot')))
btn('train35',()=>{
 let [V,U,L,C,f,E,seed]=nums35('vin30 vo30 L30 C30 f30 epochs35 seed35')
 let dt=.001/f;L*=1e-6;C*=1e-6
 if(U>=.9*V||dt>Math.min(Math.sqrt(L*C)*.3,C))throw Error('请提高采样频率，并保留降压余量')
 let rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),actions=[0,.01,-.01,.035,-.035,.07,-.07],Q=Array.from({length:81},()=>actions.map(()=>0))
 function run(e,baseline=false){
 let train=e>=0,vin=V*(train?.9+.2*rand():.97),r=train?3+rand()*6:5,r2=train?1.8+rand()*4:2.65,x=U,i=U/r,rows=[],score=0
 let bin=a=>Math.max(0,Math.min(8,Math.round(a*4)+4)),state=()=>bin((U-x)/U*10)*9+bin((i-x/r)/Math.max(1,U/r))
 for(let j=0;j<480;j++){
 if(j===120)r=r2;if(j===320)r=train?4+rand()*4:7.25
 let a=state(),q=Q[a],k=baseline?0:train&&rand()<.3*(1-e/E)?Math.floor(rand()*actions.length):q.indexOf(Math.max(...q)),u=Math.max(0,Math.min(.96,U/vin+actions[k]))
 for(let b=0;b<4;b++){i+=dt/4*(u*vin-x-.03*i)/L;x+=dt/4*(i-x/r)/C}
 if(!Number.isFinite(x+i)||Math.abs(i)>1e4)throw Error('训练状态发散')
 let reward=-Math.abs(x-U)-.02*Math.abs(i-x/r)-.04*Math.abs(actions[k]);if(train)q[k]+=.16*(reward+.9*Math.max(...Q[state()])-q[k])
 score+=(x-U)**2;rows.push([j*dt*1e6,x])
 }
 return {rmse:Math.sqrt(score/480),rows}
 }
 for(let j=0;j<E;j++)run(j)
 let a=run(-1,true),b=run(-1)
 log35('policy',{Q,actions,V,U,L,C,f,E,seed:num('seed35'),test:[a.rmse,b.rmse]})
 metric35('rl35',{'前馈 RMSE V':fmt(a.rmse),'学习策略 RMSE V':fmt(b.rmse),'留出结果':b.rmse<a.rmse?'误差下降':'没有改善'})
 draw('rlplot',[{name:'基准',points:a.rows},{name:'策略',points:b.rows}],'μs / V')
})
export35('policy35','policy')

el('page10').querySelector('.hero35').insertAdjacentHTML('afterend','<details class=xp><summary>第一次使用？点这里看操作顺序</summary>'+note('① 保持默认需求，点「开始实验」。也可以先到下方用本机 Qwen 提取参数。首次加载模型需要等待。')+note('② 等出现“实验结束”。优先查看失败项为 0 的候选。往下滚至实验记录，选择方案，点「独立 SPICE 复核」或「载入可编辑电路」。')+note('③ 回到画布修改参数并运行。按 Ctrl + K 输入“数值验证”，检查步长与容差。实验包和工程请分开保存。')+note('④ 旧工程请进“工程管理”导入 JSON。画布与原理图分页各自保存，先点“从画布新建页”再编辑副本。')+'</details>')
function invalidate35(){
 trials26=[];errors26=[];fixed26=null;refresh26(0)
 for(let id of ['answer26','fix26','spec26','why26','trial26'])el(id).replaceChildren()
 delete memory35.correction
}
el('page10').addEventListener('input',e=>{if(e.target!==el('pick26')&&!el('go26').disabled)invalidate35()})
for(let id of ['preset26','adopt26'])el(id).addEventListener('click',invalidate35)
el('page8').oninput=()=>{delete memory35.dpt;for(let k of ['m24','p24','q24','a24'])el(k).replaceChildren()}
el('page18').oninput=()=>{delete memory35.report;delete memory35.sur;for(let k of ['m34','log34','surOut','gain34','gpuStat'])el(k).replaceChildren()}
el('run34').addEventListener('click',()=>{delete memory35.sur;el('surOut').replaceChildren()})
el('page10').addEventListener('click',e=>{if(e.target===el('cross26')&&task)e.stopPropagation()},true)
