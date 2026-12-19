el('page20').insertAdjacentHTML('afterbegin',panel('反馈回路 · 自动接线与 PI 整定','<details id=x_tuneBox42><summary>展开自动接线、参数搜索和稳定性筛查</summary>'+div('wireBox42')+fields35(pick('cases42','复核范围',['额定工况与半步','额定、输入 ±10% 与半步']),pick('count42','候选',['5 组','9 组']),['tol42','末段误差上限 %',3,.1,50],['ripple42','峰峰上限 %',8,.1,100],button('tune42','自动整定',true),button('tuneLog42','导出整定报告'))+note('先在下方选择拓扑与器件层级。隔离拓扑用开关函数筛选，再按所选层级复算候选。画布与自定义只验证当前工况。自定义网表需单独写 .param kp=数字 ki=数字，并用这两个参数闭环，输出节点 out。只有通过的参数才回填。')+div('tuneInfo42')+div('tuneTable42')+'</details>'))
let tuneLog42=null
function score42(data,goal,tol,limit){
 let time=data[0].values,v=data.find(a=>/^v\((plout|out)\)$/i.test(a.name))?.values
 if(!v||v.length<50||time.at(-1)<=0)throw Error('缺少有效电压或时间序列')
 let total=time.at(-1),peak=0,min=Infinity,max=-Infinity,sum=0,d=0,tail=0,prev=0,area=0,sag=0
 for(let i=1;i<v.length;i++){
 let y=v[i]/goal,t=time[i]/total,dt=(time[i]-time[i-1])/total
 if(!isFinite(y))throw Error('输出发散')
 peak=Math.max(peak,y)
 if(t>.3)area+=Math.abs(y-1)*dt
 if(t>.5)sag=Math.max(sag,Math.abs(y-1))
 if(t>.9){sum+=dt*(v[i]+v[i-1])/(2*goal);d+=dt;max=Math.max(max,y);min=Math.min(min,y);tail+=dt*(y-1)**2}
 else if(t>.8)prev+=dt*(y-1)**2
 }
 let error=100*Math.abs(sum/d-1),ripple=100*(max-min),overshoot=100*Math.max(0,peak-1),growing=Math.sqrt(tail*10)>Math.max(.01,Math.sqrt(prev*10)*1.25)
 let pass=error<=tol&&ripple<=limit&&!growing&&overshoot<=20&&sag<=.35
 return {avg:goal*sum/d,error,ripple,overshoot,stepDeviationPct:100*sag,growing,pass,score:error*3+ripple+overshoot*.4+area*100+sag*20+(growing?30:0)}
}
function param42(src,kp,ki,k){
 if(k!==4)return src.replace(/^Bint 0 plint I=.*$/m,'Bint 0 plint I='+ki*1e-6+'*(v(plerr)+2*(v(plcmd)-v(plraw)))').replace(/^Braw plraw 0 V=.*$/m,'Braw plraw 0 V=v(plint)+'+kp+'*v(plerr)')
 let re=/^[ \t]*\.param[ \t]+kp\s*=\s*[\d.eE+-]+[ \t]+ki\s*=\s*[\d.eE+-]+[ \t]*$/im
 if(!re.test(src)||!/\bkp\b/i.test(src.replace(re,''))||!/\bki\b/i.test(src.replace(re,'')))throw Error('请在网表使用独立 .param kp=数字 ki=数字 并引用两项')
 return src.replace(re,'.param kp='+kp+' ki='+ki)
}
function tableTune42(){
 let a=tuneLog42
 el('tuneTable42').innerHTML=table(['阶段','Kp','Ki','误差 %','峰峰 %','超调 %','评分','结果'],a.runs.map(r=>[r.label,fmt(r.p),fmt(r.g),...['error','ripple','overshoot','score'].map(x=>r.stats?fmt(r.stats[x]):'—'),r.stats?.pass?'通过':r.stats?'未通过':'求解失败']))
}
btn('tune42',async()=>{
 ensure()
 let k=+val('iso41'),src=isoDeck41(),quick=k<3?base42():src,[p,g,y,tol,limit]=nums35('kp41 ki41 goal41 tol42 ripple42'),wide=+val('cases42'),deep=+val('count42')
 if(k===4){
 let m=src.match(/^[ \t]*\.param[ \t]+kp\s*=\s*([\d.eE+-]+)[ \t]+ki\s*=\s*([\d.eE+-]+)[ \t]*$/im)
 if(!m)throw Error('网表需要独立 .param kp=数字 ki=数字')
 p=+m[1];g=+m[2]
 }
 if(!(p>0&&g>0&&p<=100&&g<=1e6))throw Error('请先设置正的 Kp 和 Ki')
 if(wide&&k>=3)throw Error('自定义或画布模式请选额定与半步，输入源不明确')
 let list=[[1,1],[.7,.6],[1.4,1.5],[.75,1.4],[1.35,.75],[.45,.4],[2,2],[.5,2],[2,.5]].slice(0,deep?9:5)
 let report=tuneLog42={src,k,y,tol,limit,wide,runs:[],selected:null}
 function same(){if(isoDeck41()!==src||+val('iso41')!==k||+val('goal41')!==y||+val('tol42')!==tol||+val('ripple42')!==limit||+val('cases42')!==wide||+val('count42')!==deep)throw Error('设置已变化，整定中止')}
 async function test(deck,a,b,label){
 same()
 let row={p:a,g:b,label},net=param42(deck,a,b,k)
 el('tuneInfo42').textContent=label+' · 正在计算 Kp '+fmt(a)+' / Ki '+fmt(b)
 try{row.stats=score42((await singleNg(k<3?net.replace(/^\.save .*$/m,'.save v(plout)'):net)).data,y,tol,limit)}catch(e){if(String(e).includes('已停止'))throw e;row.failure=String(e).slice(-500)}
 same();report.runs.push(row);tableTune42();return row
 }
 try{
 for(let [u,v] of list)await test(quick,Math.min(100,p*u),Math.min(1e6,g*v),'初筛')
 let ranked=report.runs.filter(a=>a.stats).sort((a,b)=>Number(b.stats.pass)-Number(a.stats.pass)||a.stats.score-b.stats.score)
 for(let best of ranked.slice(0,3)){
 let {p:a,g:b}=best,normal=quick===src?best:await test(src,a,b,'器件复核')
 if(!normal.stats?.pass)continue
 let fine=await test(halve(src),a,b,'半步')
 if(!fine.stats?.pass||Math.abs(fine.stats.avg-normal.stats.avg)>y*.005)continue
 if(wide){
 let ok=true
 for(let ratio of [.9,1.1]){
 let line=src.replace(/^Vbus bus 0 (\S+)$/m,(_,v)=>'Vbus bus 0 '+(+v*ratio))
 let r=await test(line,a,b,ratio===.9?'输入 −10%':'输入 +10%')
 if(!r.stats?.pass)ok=false
 }
 if(!ok)continue
 }
 same()
 report.selected={kp:a,ki:b,deck:param42(src,a,b,k)}
 if(k===4){el('net').value=param42(val('net'),a,b,k);el('net').dispatchEvent(new Event('input',{bubbles:true}))}
 else{el('kp41').value=a;el('ki41').value=b}
 break
 }
 el('tuneInfo42').textContent=report.selected?'已回填 Kp '+fmt(report.selected.kp)+'，Ki '+fmt(report.selected.ki)+'。按本次时窗筛查通过，请再核对其他工况。':'本次候选未通过复核，保留原参数。'
 notice(el('tuneInfo42').textContent)
 }catch(e){el('tuneInfo42').textContent='整定未完成，参数未回填。';throw e}
})
btn('tuneLog42',()=>{if(!tuneLog42)throw Error('请先整定');save('PI.json',tuneLog42)})



el('wireBox42').innerHTML=fields35(pick('pattern42','画布接线依据',['自动识别',...DT.types.slice(0,8),'RC','RLC','按网络分组']),button('preview42','预览补线',true),button('accept42','应用到画布'),button('wireSave42','另存已接线工程'),button('feedback42','识别反馈与驱动'))+
note('识别使用元件编号、类型和现有连接。不会改写已有网络。多解时请选模板或给出网络分组。独立电路用下方逐行指定同一网络上的端子，格式如 VIN V1.0 L1.0。端子从 0 开始。')+
'<details><summary>自定义网络分组与原端子表</summary><textarea id=x_groups42 style="width:100%;min-height:96px"></textarea><button id=x_pins42>读取画布端子</button><pre id=x_pinInfo42 style="max-height:180px;overflow:auto"></pre></details>'+div('wireInfo42')
let plan42
function joinPlan42(source,choice,groups){
 const B=boardCore(),d=structuredClone(source),pins=d.parts.flatMap(a=>Array.from({length:B.ports(a.t)},(_,i)=>a.id+'.'+i)),parent=new Map(pins.map(x=>[x,x]))
 function root(k){if(!parent.has(k))throw Error('未知端子 '+k);while(parent.get(k)!==k)k=parent.get(k);return k}
 function link(a,b){let u=root(a),v=root(b);if(u===v)return false;parent.set(v,u);return true}
 for(let w of d.wires)link(w.a,w.b)
 let nets=[],name='',model=null,added=[],tech=d.parts.find(a=>B.power(a.t))?.t||'simple'
 if(choice===11){
 let used=new Set(),labels=new Set()
 for(let row of groups.trim().split('\n')){
 let [label,...a]=row.trim().split(/[,，\s:：]+/)
 if(!label||labels.has(label)||!a.length)throw Error('每行填写唯一网络名及端子')
 labels.add(label)
 for(let p of a){if(used.has(p))throw Error(p+' 出现在多个网络中');used.add(p);root(p)}
 nets.push(a)
 }
 name='自定义网络'
 }else{
 let candidates=[]
 for(let m=0;m<10;m++){
 if(choice&&choice!==m+1)continue
 let proto=circuitTemplate(m,m<8?DT.profile(m):null,tech)
 if(proto.parts.length!==d.parts.length||proto.parts.some(p=>!d.parts.some(a=>a.id===p.id&&a.t===p.t)))continue
 let nodes=B.network(proto).nodes
 if(d.wires.some(w=>nodes[w.a]!==nodes[w.b]))continue
 candidates.push({proto,m})
 }
 if(!candidates.length)throw Error('未找到兼容模板，请核对元件编号、已有网络，或改用网络分组')
 if(candidates.length>1)throw Error('连接存在多解，请指定 '+candidates.map(x=>x.proto.name).join(' 或 '))
 let {proto,m}=candidates[0];name=proto.name;model=m
 for(let w of proto.wires)if(link(w.a,w.b))added.push({a:w.a,b:w.b,path:[]})
 if(!d.probes.length)d.probes=proto.probes
 }
 for(let a of nets)for(let j=1;j<a.length;j++)if(link(a[0],a[j]))added.push({a:a[0],b:a[j],path:[]})
 d.wires.push(...added)
 let net=B.network(d)
 if(new Set(nets.map(a=>net.nodes[a[0]])).size!==nets.length)throw Error('现有连接会短接不同的指定网络')
 for(let a of net.branches)if(a.u===a.b&&['L','C','CE','N','H','Q','U','B','S','D','F'].includes(a.t))throw Error('器件被短接 '+a.id)
 if(!d.probes.length){let caps=d.parts.filter(a=>a.t==='C'||a.t==='CE');if(caps.length===1)d.probes.push({mode:'V',at:caps[0].id+'.0',ref:caps[0].id+'.1'})}
 if(added.length)board.arrange35(d,false,model)
 B.validate(d);B.network(d)
 return {name,model,added,d}
}
btn('pins42',()=>{
 let d=board.doc,B=boardCore()
 el('pinInfo42').textContent=d.parts.map(a=>a.id+' '+B.types[a.t][0]+'   '+Array.from({length:B.ports(a.t)},(_,i)=>a.id+'.'+i).join(' ')).join('\n')
})
function wireKey42(){return JSON.stringify([board.doc,val('pattern42'),val('groups42')])}
btn('preview42',()=>{
 plan42=null;el('wireInfo42').replaceChildren()
 let p=joinPlan42(board.doc,+val('pattern42'),val('groups42'))
 plan42={...p,key:wireKey42()}
 el('wireInfo42').textContent=p.name+' · 补 '+p.added.length+' 条线 · '+p.d.probes.length+' 个探头。'+p.added.map(w=>w.a+' ↔ '+w.b).join('，')
})
function planned42(){if(!plan42||plan42.key!==wireKey42())throw Error('请先为当前画布生成补线预览');return plan42.d}
btn('accept42',()=>board.loadProject(planned42()))
btn('wireSave42',()=>save('Connected.json',planned42()))
function feedback42(d){
 let B=boardCore(),net=B.network(d),node=id=>net.nodes[id]+1,drivers=d.parts.filter(a=>['W','P','S'].includes(a.t)&&(a.t!=='W'||a.v[7]))
 if(!drivers.length)throw Error('未找到启用的开关驱动')
 let loads=new Map(),caps=new Map(),candidates=new Map()
 let key=(a,b)=>[a,b].sort((x,y)=>x-y).join(':')
 for(let a of net.branches){
 let u=a.u+1,v=a.b+1
 if(a.t==='R')loads.set(key(u,v),[u,v])
 if(a.t==='C'||a.t==='CE')caps.set(key(u,v),[u,v])
 }
 for(let p of d.probes)if(p.mode==='V'){
 let a=node(p.at),b=p.ref?node(p.ref):0
 if(a!==b)candidates.set(key(a,b),[a,b])
 }
 let outputs=[...caps].filter(([k])=>loads.has(k)).map(([k,v])=>candidates.get(k)||v)
 if(!outputs.length&&candidates.size===1)outputs=[...candidates.values()]
 if(outputs.length!==1)throw Error('无法唯一确定输出，请指定电压探头与负载')
 if(drivers.length!==1)throw Error('多路驱动需要确定时序，请手动指定。DAB、LLC、CLLC 请直接选专用闭环。')
 let a=drivers[0],f=a.v[a.t==='S'?0:2]
 return {id:a.id,f,sense:outputs[0].join(' ')}
}
btn('feedback42',()=>{
 let plan=feedback42(board.doc)
 el('iso41').value=3;el('iso41').onchange()
 el('gate41').value=plan.id;el('sense41').value=plan.sense;el('freq41').value=plan.f
 el('kp41').value=.35;el('ki41').value=850
 el('boardInfo41').textContent='识别到 '+plan.id+'，反馈节点 '+plan.sense+'，请核对方向。'
 notice(el('boardInfo41').textContent)
})

function networkText42(d){
 let net=boardCore().network(d),map=new Map()
 for(let [id,n] of Object.entries(net.nodes)){
 if(!map.has(n))map.set(n,[])
 map.get(n).push(id)
 }
 return Array.from(map,([n,pins])=>[n<0?'GND':'N'+(n+1),...pins].join(' ')).join('\n')
}
el('groups42').insertAdjacentHTML('beforebegin',line(dataFile('reference42','.json,.txt,.net'),button('refWire42','从工程或网络表读取'),button('captureWire42','导出画布网络表')))
btn('captureWire42',()=>save('Connections.txt',networkText42(board.doc)))
btn('refWire42',async()=>{
 let raw=await fileText('reference42'),s=raw.trim()
 if(s.startsWith('{')){
 let ref=JSON.parse(s);ref=ref.circuit||ref.d||ref
 let d=board.doc
 if(!Array.isArray(ref.parts)||ref.parts.length!==d.parts.length||!ref.parts.every(p=>d.parts.some(a=>a.id===p.id&&a.t===p.t)))throw Error('参考图与当前器件编号或类型不匹配')
 s=networkText42(ref)
 }
 el('pattern42').value=11;el('groups42').value=s;el('preview42').click()
})


function gateReview42(data){
 let values=Object.fromEntries(data.map(a=>[a.name.toLowerCase(),a.values])),t=data[0].values,stats=[]
 if(!values['v(gpbh)']||!values['v(greth)'])return
 let threshold=num('vt42')
 for(let [idx,n] of ['pa','pb','ac','ret'].entries()){
 let high=values['v(g'+n+'h)'],low=values['v(g'+n+'l)'],node=values['v('+n+')'],rail=idx<2?null:values['v(plout)'],maxA=0,maxB=0,over=0,h=0,l=0,onH=0,onL=0
 for(let i=1;i<t.length;i++){
 let a=high[i]-node[i],b=low[i],v=rail?rail[i]:num('bus41'),dt=t[i]-t[i-1]
 h=Math.max(h,a);l=Math.max(l,b);maxA=Math.max(maxA,Math.abs(v-node[i]));maxB=Math.max(maxB,Math.abs(node[i]))
 if(a>threshold)onH+=dt
 if(b>threshold)onL+=dt
 if(a>threshold&&b>threshold)over+=dt
 }
 stats.push([n.toUpperCase(),fmt(h),fmt(l),fmt(maxA),fmt(maxB),fmt(100*onH/t.at(-1)),fmt(100*onL/t.at(-1)),fmt(over*1e9)])
 }
 el('gates42').innerHTML=table(['桥臂','上 Vgs 峰值 V','下 Vgs 峰值 V','上 |Vds| 峰值 V','下 |Vds| 峰值 V','上开启 %','下开启 %','双栅超阈 ns'],stats)+note('PA、PB 为原边，AC、RET 为副边。时间统计按采样区间末值估计，仅用于排查，不能证明硬件无直通。')
}
function isoPlot42(t,y){
 let s=Math.max(1,Math.ceil(t.length/5000)),a=[]
 for(let i=0;i<t.length;i+=s){
 let l=i,h=i
 for(let j=i+1;j<Math.min(i+s,t.length);j++){if(y[j]<y[l])l=j;if(y[j]>y[h])h=j}
 if(l>h)[l,h]=[h,l]
 a.push([t[l]*1000,y[l]]);if(l!==h)a.push([t[h]*1000,y[h]])
 }
 return a
}
