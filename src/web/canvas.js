const board=(()=>{
const B=boardCore(),$=k=>document.getElementById('c'+k),svg=$('sheet'),colors=['#ffca74','#62ead0','#90afff','#ef98e6','#ff8989','#77ddff'],fmt=v=>String(+v.toPrecision(5)),snap=v=>Math.round(v/10)*10
let d,pick=null,tool='pick',placing='',drag=null,wire=null,first=null,undo=[],redo=[],cam={x:0,y:0,k:1},result=null,worker=null,hover=null,hidden=new Set(),live=false,dirty=false,prior=null
const current=id=>d.parts.find(a=>a.id===id),color=i=>colors[i%colors.length],pinLabel=k=>k.split('.')[0]+'.'+(+k.split('.')[1]+1),probeName=p=>p.mode==='I'?'I('+p.at+')':'V('+pinLabel(p.at)+(p.ref?' − '+pinLabel(p.ref):'')+')'
function organize(doc,move=true,m=null){
 const parts=doc.parts, map=new Map(parts.map(a=>[a.id,a])),owner=k=>map.get(k.split('.')[0])
 if(!parts.length)return doc
 const special=a=>['G','J'].includes(a.t)
 if(move){
 // Rebuild known stage anchors for edited templates, without touching electrical attributes.
 if(m==null)m=doc.layout15??doc.origin?.model
 let seed=null
 if(Number.isInteger(m)&&m>=0&&m<=9){
 const tech=parts.find(a=>B.power(a.t))?.t
 try{
 let proto=circuitTemplate(m,m<8?DT.profile(m):null,tech||'simple')
 if(proto.parts.length===parts.length&&proto.parts.every(a=>map.has(a.id)))seed=new Map(proto.parts.map(a=>[a.id,a]))
 }catch{}
 }
 if(seed)for(let a of parts){let ref=seed.get(a.id);a.x=ref.x;a.y=ref.y}
 if(Number.isInteger(m))doc.layout15=m
 // Compress empty columns and open congested stage gaps while preserving rail order.
 const grid=n=>Math.round(n/10)*10
 for(let axis of ['x','y']){
 let nums=[...new Set(parts.map(a=>a[axis]))].sort((a,b)=>a-b),last=nums[0],dest=80
 const slots=new Map()
 for(let u of nums){
 let delta=u-last
 if(delta>0)dest+=grid(Math.min(axis==='x'?220:165,delta*(axis==='x'?1.04:1.32)))
 slots.set(u,dest);last=u
 }
 for(let a of parts)a[axis]=slots.get(a[axis])
 }
 // Align both bridge midpoints with the transformer windings.
 if(seed&&map.has('T1')&&map.has('W1')&&[0,6,7].includes(m)){
 const y=map.get('T1').y
 function align(ids,level){for(let id of ids)if(map.has(id))map.get(id).y=level}
 if(m===0){
 align(['J1','L1','J5'],y-30);align(['J2','J6'],y+30)
 align(['V1','V2'],y)
 }else{
 align(['J1','L1','C1'],y-60);align(['J2'],y+60)
 align(['L2','V1','R1',m===6?'C2':'C3'],y)
 align(['J7','L3',...(m===7?['C2']:[])],y-30);align(['J8'],y+30)
 align(['D1','D3'],y-150);align(['D2','D4'],y+150)
 align(['J5','J9'],y-245);align(['J6','J10'],y+245);align(['G2'],y+285)
 }
 }
 let order=parts.slice().sort((a,b)=>Number(special(a))-Number(special(b))||a.x-b.x||a.y-b.y)
 let placed=[]
 for(let a of order){
 if(a.t==='W'){
 let link=doc.wires.find(w=>w.a===a.id+'.0'||w.b===a.id+'.0')
 let q=link&&owner(link.a===a.id+'.0'?link.b:link.a)
 if(q&&B.power(q.t)&&a.r===90&&!q.r){a.x=q.x-110;a.y=q.y+40}
 }
 let best=Infinity,pos
 for(let radius=0;radius<=60;radius++){
 for(let dx=-radius;dx<=radius;dx++)for(let dy of [-1,1]){
 let x=a.x+dx*20,y=a.y+dy*(radius-Math.abs(dx))*20
 let cost=Math.hypot(x-a.x,y-a.y)+(dx?8:0)
 if(cost>=best)continue
 if(placed.some(b=>{
 let h=Math.abs(x-b.x),v=Math.abs(y-b.y)
 if(special(a)&&special(b))return h<28&&v<28
 if(special(a))return h<65&&v<65
 return h<(a.t==='W'||b.t==='W'?104:130)&&v<122
 }))continue
 best=cost;pos=[x,y]
 }
 if(best<=(radius+1)*14)break
 }
 if(!pos)throw Error('空间不足，请分区整理。')
 ;[a.x,a.y]=pos;placed.push(a)
 }
 }
 const coords=new Map(),parent=new Map()
 function root(k){while(parent.has(k))k=parent.get(k);return k}
 for(let w of doc.wires){let a=root(w.a),b=root(w.b);if(a!==b)parent.set(a,b)}
 let xs=new Set(),ys=new Set(),boxes=[]
 for(let a of parts){
 let dim=B.ports(a.t),rot=a.r%180!==0
 let [hw,hh]=dim>=3?[36,37]:a.t==='J'?[0,0]:a.t==='G'?[19,15]:rot?[22,36]:[36,22]
 let box=[a.x-hw,a.y-(a.t==='G'?2:hh),a.x+hw,a.y+(a.t==='G'?26:hh)]
 boxes.push(box)
 for(let k of [-70,-50,0,50,70]){xs.add(a.x+k);ys.add(a.y+k)}
 for(let i=0;i<dim;i++){
 let [x,y]=local(a.t,i),vx=Math.sign(x),vy=dim===4?0:Math.sign(y)
 if(a.t==='G')vy=-1
 for(let j=0;j<a.r/90;j++){[x,y]=[-y,x];[vx,vy]=[-vy,vx]}
 let pin=[a.x+x,a.y+y],stub=[pin[0]+vx*15,pin[1]+vy*15]
 coords.set(a.id+'.'+i,{pin,stub})
 xs.add(stub[0]);ys.add(stub[1])
 }
 }
 const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b),width=X.length
 let blocked=new Set(),walk=new Map()
 for(let [l,top,r,bot] of boxes){
 for(let j=0;j<Y.length;j++)if(Y[j]>=top&&Y[j]<=bot)for(let i=0;i<X.length;i++)if(X[i]>=l&&X[i]<=r)blocked.add(j*width+i)
 }
 const junctions=new Map();for(let a of parts)if(a.t==='J'){let id=Y.indexOf(a.y)*width+X.indexOf(a.x);junctions.set(id,root(a.id+'.0'));blocked.delete(id)}
 const point=id=>[X[id%width],Y[Math.floor(id/width)]]
 const queue=doc.wires.map((w,i)=>{
 let a=coords.get(w.a),b=coords.get(w.b)
 return {w,i,a,b,length:Math.abs(a.pin[0]-b.pin[0])+Math.abs(a.pin[1]-b.pin[1]),gate:owner(w.a).t==='W'||owner(w.b).t==='W'}
 }).sort((a,b)=>b.gate-a.gate||a.length-b.length)
 let failed=0
 for(let {w,a,b} of queue){
 let net=root(w.a)
 const idOf=p=>Y.indexOf(p[1])*width+X.indexOf(p[0])
 let start=idOf(a.stub),end=idOf(b.stub),heap=[],costs=new Map(),via=new Map(),finish=null
 function push(item){
 let i=heap.length;heap.push(item)
 while(i>0){let k=(i-1)>>1;if(heap[k].f<=item.f)break;heap[i]=heap[k];i=k}
 heap[i]=item
 }
 function pop(){
 let head=heap[0],tail=heap.pop()
 if(heap.length){
 let i=0
 while(i*2+1<heap.length){let k=i*2+1;if(k+1<heap.length&&heap[k+1].f<heap[k].f)k++;if(tail.f<=heap[k].f)break;heap[i]=heap[k];i=k}
 heap[i]=tail
 }
 return head
 }
 const axis=p=>p.pin[0]!==p.stub[0]?1:p.pin[1]!==p.stub[1]?2:0
 let key=start*3+axis(a)
 costs.set(key,0);push({id:start,key,dir:axis(a),cost:0,f:0})
 let visits=0
 while(heap.length&&visits++<42000){
 let q=pop()
 if(costs.get(q.key)!==q.cost)continue
 if(q.id===end){finish=q.key;break}
 let [x,y]=point(q.id)
 for(let step of [1,-1,width,-width]){
 let id=q.id+step,dir=Math.abs(step)===1?1:2
 if(id<0||id>=X.length*Y.length||(dir===1&&Math.floor(id/width)!==Math.floor(q.id/width)))continue
 if(id!==end&&(blocked.has(id)||junctions.has(id)&&junctions.get(id)!==net))continue
 let [xx,yy]=point(id),len=Math.abs(xx-x)+Math.abs(yy-y)
 let bend=q.dir&&q.dir!==dir,fee=bend?38:0
 if(id===end&&axis(b)&&axis(b)!==dir)fee+=38
 let track=walk.get(id)
 if(track&&track.net!==net){
 if(track.dir&dir)fee+=600+len*30
 else fee+=125
 }
 let next=q.cost+len+fee,k=id*3+dir
 if(next>=(costs.get(k)??Infinity))continue
 costs.set(k,next);via.set(k,q.key)
 push({id,key:k,dir,cost:next,f:next+Math.abs(xx-b.stub[0])+Math.abs(yy-b.stub[1])})
 }
 }
 if(finish===null){failed++;continue}
 let pts=[b.pin]
 for(let k=finish;k!=null;k=via.get(k)){
 let i=Math.floor(k/3),existing=walk.get(i)
 walk.set(i,{net,dir:(existing?.dir||0)|(k%3)})
 pts.push(point(i))
 }
 pts.push(a.pin);pts.reverse()
 let out=[]
 for(let p of pts){
 let u=out.at(-2),v=out.at(-1)
 if(v&&p[0]===v[0]&&p[1]===v[1])continue
 if(u&&((u[0]===v[0]&&v[0]===p[0])||(u[1]===v[1]&&v[1]===p[1])))out.pop()
 out.push(p)
 }
 // Always keep an explicit bend between diagonally separated endpoints.
 if(out.length>102){failed++;continue}
 w.path=out.slice(1,-1)
 }
 if(failed)throw Error(failed+' 条线缺少绕行空间。请先拉开重叠元件。')
 return B.validate(doc)
}
function prepared(v,m){
 try{return organize(structuredClone(v),true,m)}
 catch(err){console.warn('自动整理未完成',err);return v}
}
function preset(m){
 let p=m<8&&m>=0?DT.profile(m):null
 if(m>0&&m<6)p.vo=(m===1||m===5)?p.vin*.4/p.n:m===2?p.vin/.6:p.vin*.4/.6/p.n
 return prepared(circuitTemplate(m,p,$('tech').value||'N',dead()),m)
}
try{d=B.validate(JSON.parse(localStorage.getItem('board8')));dirty=true}catch{d=preset(1)}
function say(s,err=false){$('info').className=err?'bad':'';$('info').textContent=s}
function remember(){try{localStorage.setItem('board8',JSON.stringify(d));queueMicrotask(()=>Pro.auto23())}catch{say('草稿存储不可用，请保存工程文件。',true)}}
function clearRun(){
 if(worker){worker.terminate();worker=null};$('stress').hidden=true
 $('go').textContent='▶　运行仿真'
 result=null;hidden.clear();$('empty').hidden=false;$('scope').hidden=true;$('csv').disabled=true
 for(let k of ['legend','read','runinfo'])$(k).textContent=''
}
function record(old,invalidate=true){
 undo.push(old||structuredClone(d));if(undo.length>75)undo.shift();redo.length=0;dirty=true
 if(invalidate)clearRun()
}
function restore(from,to){
 if(!from.length)return
 to.push(d);d=from.pop();pick=null;clearRun();mode('pick');sync();fit();remember();dirty=true
}
function replace(v){
 B.validate(v)
 if(dirty&&!confirm('切换电路会替换当前草稿，可用撤销返回。需要长期保留时，请先保存工程。继续吗？'))return false
 record();d=v;pick=null;if(v.layout15!=null){let wide=v.parts.length>=24;$('space').classList.toggle('wide',wide);$('focus').textContent=wide?'恢复面板':'专注看图'}mode('pick');sync();remember();fit();return true
}
function lastPeriod(){
 const origin=d.origin,driver=d.parts.find(a=>a.t==='W')
 if(!origin||!driver||!Number.isFinite(origin.power))return ''
 const T=1000/driver.v[2],start=d.duration-T
 if(start<0||d.parts.some(a=>a.t==='W'&&Math.abs(a.v[2]-driver.v[2])>1e-5))return '驱动频率不一致或时长不足一个周期，暂停额定点对照。'
 let f
 if(origin.model===0){
 let load=d.parts.find(a=>a.id==='V2'),idx=d.probes.findIndex(a=>a.mode==='I'&&a.at==='V2')
 if(!load||idx<0)return '需保留副边 V2 的电流探头才能估算端口功率。'
 f=r=>r[idx+1]*load.v[0]
 }else{
 let load=d.parts.find(a=>a.id==='R1')
 if(!load||!result.nodes)return ''
 let [u,b]=[result.nodes['R1.0'],result.nodes['R1.1']]
 let idx=d.probes.findIndex(a=>a.mode==='V'&&result.nodes[a.at]===u&&(a.ref?result.nodes[a.ref]:-1)===b)
 if(idx<0)return '需保留与 R1 同节点的负载电压探头才能计算功率。'
 f=r=>r[idx+1]**2/load.v[0]
 }
 let prev=start,P=0
 for(let row of result.rows)if(row[0]>start){P+=f(row)*(row[0]-prev)/T;prev=row[0]}
 return '设计目标 '+fmt(origin.power)+' W　·　末周期 '+(origin.model===0?'V2 吸收':'R1 消耗')+' '+fmt(P)+' W　·　偏差 '+fmt((P/origin.power-1)*100)+'%　/　末周期不一定已稳态'
}
const techOptions={N:'N-MOSFET',Q:'IGBT + 续流管',U:'SiC MOSFET',B:'GaN HEMT'}
const techMenu=()=>Object.entries(techOptions).map(([k,v])=>new Option(v,k))
$('tech').replaceChildren(...techMenu(),new Option('简化模型','simple'))
document.getElementById('atech').replaceChildren(...techMenu(),new Option('简化模型','simple'))
function switchSymbol(t){
 let ig=t==='Q',p=t==='H'
 let body=ig?'M0 -40V-20L-12 -9V9L0 20V40M-10 10L-1 18L-8 17M-18 -14V14M-40 0H-18':'M0 -40V-19H-10M0 40V19H-10M-10 -23V-13M-10 -5V5M-10 13V23M-17 -21V21M-40 0H-17M-10 0H0V19'
 let arrow=p?'M-9 0l6 -4v8z':'M-1 0l-6 -4v8z'
 let diode=p?'M12 -6H26L19 6Z M12 6H26':'M12 6H26L19 -6Z M12 -6H26'
 return '<g stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none">'+path(body)+(ig?'':path(arrow))+(t==='B'?'':path('M0 -26H19V26H0 '+diode))+'</g>'
}
function symbols(t){
 if(t==='BN'||t==='BP')return '<g stroke="currentColor" stroke-width="2.4" fill="none">'+path('M0 -40V-21L-11 -10V10L0 21V40M-11 -16V16M-40 0H-11'+(t==='BN'?'M-9 19L0 21 -2 13':'M-9 19L-11 10 -2 12'))+'</g>'
 if(t==='SCR'||t==='TRI')return '<g stroke="currentColor" stroke-width="2.3" fill="none">'+path(t==='SCR'?'M0 -40V-12H-12L0 12 12 -12H0M-13 12H13M0 12V40M-5 12L-17 0H-40':'M0 -40V-12H-20V-12L-10 12 0 -12H20M-20 12H20L10 -12 0 12V40M-13 12L-25 0H-40')+'</g>'
 if(t==='CE')return '<g stroke="currentColor" stroke-width="2" fill="none">'+path('M-40 0H-8M-8 -15V15M4 -15Q-4 0 4 15M0 0H40M-22 -10H-14M-18 -14V-6')+'</g>'
 if(B.power(t))return switchSymbol(t)
 if(t==='W')return '<g stroke="#ffcb7c" stroke-width="2" fill="none">'+path('M-40 0H-21V-15H21V15H-21V0M21 0H40M-13 6H-7V-6H7V6H13')+'</g>'
 if(t==='E')return '<g stroke="currentColor" stroke-width="2" fill="none">'+path('M-40 0H-10M-10 -14V14M-4 -7V7M4 -14V14M10 -7V7M10 0H40')+'</g>'
 if(t==='O')return '<g stroke="currentColor" stroke-width="2" fill="none">'+path('M-40 0H-26V-6H0V6H-26V0M0 0H13M13 -14V14M20 -14V14M20 0H40')+'</g>'
 if('FYZX'.includes(t))return '<g stroke="currentColor" stroke-width="2" fill="none">'+path((t==='X'?'M-40 0H-15V-13L0 0 -15 13V0M40 0H15V-13L0 0 15 13V0M0 -13V13':shapes.D)+({F:'M11 -13H5V-9M11 13H17V9',Y:'M-6 -15l10 -10m-6 0h6v6M6 -15l10 -10m-6 0h6v6',Z:'M11 -13H3M11 13H19',X:''}[t]))+'</g>'
}
function role(a,k){
 if(['BN','BP'].includes(a.t))return ['C 集电极','E 发射极','B 基极'][k]
 if(['SCR','TRI'].includes(a.t))return (a.t==='SCR'?['A 阳极','K 阴极','G 触发']:['MT2','MT1','G 触发'])[k]
 if(B.power(a.t))return (a.t==='Q'?['C 集电极','E 发射极','G 栅极']:['D 漏极','S 源极','G 栅极'])[k]
 return a.t==='W'?['OUT 输出','COM 参考'][k]:''
}
function physicalLabel(a){
 if(B.power(a.t))return a.t==='Q'?fmt(a.v[6])+'V':fmt(a.v[1])+'mΩ'
 if(a.t==='W')return a.v[7]?fmt(a.v[4])+'°':'OFF'
}
function replaceSwitches(ids,t){
 if(!B.power(t))return say('请选择一种功率管。',true)
 let parts=d.parts.filter(a=>ids.includes(a.id)&&B.power(a.t))
 if(!parts.length)return say('当前画布没有三端功率管，请先打开功率模板。',true)
 if(!confirm('用 '+B.types[t][0]+' 的示例参数替换 '+parts.length+' 个器件？保留接线，直接相连的 W 驱动会同步更新高电平。'))return
 record()
 for(let a of parts){
 let old=a.id,id=old
 if(a.t!==t){let i=1;while(current(t+i))i++;id=t+i}
 const rename=k=>k===old?id:k?.startsWith(old+'.')?id+k.slice(old.length):k
 for(let w of d.wires){
 let other=w.a===old+'.2'?w.b:w.b===old+'.2'?w.a:null
 if(other){
 let driver=current(other.split('.')[0])
 if(driver?.t==='W'&&other.endsWith('.0'))driver.v[0]=({N:12,H:-12,Q:15,U:15,B:5})[t]
 }
 w.a=rename(w.a);w.b=rename(w.b)
 }
 for(let p of d.probes){p.at=rename(p.at);if(p.ref)p.ref=rename(p.ref)}
 a.t=t;a.id=id;a.v=B.defaults(t)
 if(pick?.kind==='part'&&pick.id===old)pick.id=id
 }
 if(parts.length>1)d.name=d.name.split(' · ')[0]+' · '+B.types[t][0]
 mode('pick');commit();say('已替换功率管，请检查驱动极性与参数，再运行仿真。')
}
function extra(a){
 let box=$('props')
 if(B.power(a.t)){
 box.insertAdjacentHTML('beforeend','<div class=cr><button id=cgateprobe>测栅压</button><button id=cvprobe>测管压</button><button id=ciprobe>测电流</button></div><select id=csingle aria-label="单管类型"></select><button id=cswitch>替换这只管</button>')
 $('single').replaceChildren(...techMenu(),new Option('P-MOSFET','H'));$('single').value=a.t
 $('switch').onclick=()=>replaceSwitches([a.id],$('single').value)
 $('gateprobe').onclick=()=>probe('V',a.id+'.2',a.id+'.1')
 $('vprobe').onclick=()=>probe('V',a.id+'.0',a.id+'.1')
 $('iprobe').onclick=()=>probe('I',a.id)
 }
 if(a.t==='W'){
 box.insertAdjacentHTML('beforeend','<button id=cdisable>'+(a.v[7]?'关闭此驱动':'恢复此驱动')+'</button><p>OUT 接栅极，COM 接源极或发射极。开通延时只缩短高电平。</p>')
 $('disable').onclick=()=>{record();a.v[7]=1-a.v[7];commit();say('已修改驱动，点击运行仿真查看结果。')}
 }
}
function dead(){
 let a=$('dead');if(!a.checkValidity()||!a.value)throw Error('死区应为 0～1000 ns。')
 return +a.value
}
function showStress(){
 let list=Object.entries(result.stress)
 $('stress').hidden=!list.length
 if(!list.length)return
 $('last').textContent=lastPeriod()
 let rows=[['器件','栅压最低 V','栅压最高 V','管压峰值 V','电流峰值 A','电流 RMS A','开通 %','反向支路 %','导通损耗 W'],...list.map(([id,r])=>[id,r.gmin,r.gmax,r.vpk,r.ipk,r.rms,r.duty,r.reverse,r.loss].map(x=>typeof x==='number'?fmt(x):x))]
 $('stressTable').innerHTML='<table><thead><tr>'+rows[0].map(n=>'<th>'+n+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr data-transistor="'+r[0]+'">'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 $('stcsv').onclick=()=>file('-devices.csv','\uFEFF'+rows.map(a=>csvRow51(a)).join('\r\n'),'text/csv')
}
$('stressTable').onclick=e=>{
 let tr=e.target.closest('tr[data-transistor]')
 if(tr){pick={kind:'part',id:tr.dataset.transistor};mode('pick');info();$('space').scrollIntoView({block:'center'})}
}
$('stats').onclick=()=>{if(!$('stress').hidden)$('stress').scrollIntoView({block:'center'});else say('请先运行含功率管的电路。')}
$('alltech').onclick=()=>replaceSwitches(d.parts.map(a=>a.id),$('tech').value)
$('allgate').onclick=()=>{
 let list=d.parts.filter(a=>a.t==='W'&&a.v[3]===50)
 if(!list.length)return say('没有占空比为 50% 的桥臂驱动。',true)
 try{let ns=dead();if(list.some(a=>ns>=5e5/a.v[2]))throw Error('延时不能达到半个周期。')
 record();for(let a of list)a.v[5]=ns
 commit();say('已更新 '+list.length+' 个 50% 占空比驱动的开通延时。')}catch(e){say(e.message,true)}
}

function path(q){return '<path d="'+q+'"/>'}
const shapes={
 R:'M-40 0H-25V-8H25V8H-25V0M25 0H40',
 C:'M-40 0H-5M-5 -16V16M5 -16V16M5 0H40',
 L:'M-40 0H-24q6 -23 12 0q6 -23 12 0q6 -23 12 0q6 -23 12 0H40',
 V:'M-40 0H-16M16 0H40M-12 0H-4M-8 -4V4M4 0H12',
 I:'M-40 0H-16M16 0H40M-10 0H10L4 -5M10 0L4 5',
 P:'M-40 0H-16M16 0H40M-11 5H-6V-6H5V5H11',
 A:'M-40 0H-16M16 0H40M-11 0q5 -16 11 0t11 0',
 G:'M0 0V10M-15 10H15M-10 16H10M-5 22H5',
 D:'M-40 0H-11L-11 -13 11 0 -11 13V0M11 -13V13M11 0H40',
 S:'M-40 0H-18L15 -14M18 0H40M-8 11h4v-8h7v8h5',
 K:'M-40 0H-18L15 -14M18 0H40',
 T:'M-40 -30H-12q17 6 0 12q17 6 0 12q17 6 0 12q17 6 0 12q17 6 0 12H-40M40 -30H12q-17 6 0 12q-17 6 0 12q-17 6 0 12q-17 6 0 12q-17 6 0 12H40M-2 -32V32M2 -32V32',
 M:'M-40 -30H-18V-15L-30 12M-18 15V30H-40M40 -30H17V-11M40 30H17V11M12 -15H22M17 -20V-10M12 16H22M-19 0H12'
}
function ink15(t){
 if(B.power(t))return '#eaf6ff'
 return ({V:'#ff9b79',P:'#ff9b79',E:'#ff9b79',I:'#ff9b79',A:'#ff9b79',R:'#f3f7ff',W:'#ffdb6a',C:'#63eaff',CE:'#63eaff',L:'#ffc076',G:'#79c5ff',T:'#c5a8ff',D:'#ff9edc',F:'#ff9edc',Z:'#ff9edc',X:'#ff9edc',Y:'#ff9edc'})[t]||'#b6ccff'
}
function icon15(t){
 let p='',extra=''
 const dot=(x,y,r=2.6)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="none" fill="currentColor"/>'
 if(B.power(t)){
 const igbt=t==='Q',reverse=t==='H'
 p='M-40 0H-19M-19 -18V18'
 if(igbt)p+='M-12 -17V17M0 -40V-23L-12 -10M-12 10L0 23V40M-8 21L0 23 -2 15'
 else{
 p+='M0 -40V-20H-11M0 40V20H-11M-11 -24V-14M-11 -5V5M-11 14V24M-11 0H0V20'
 extra+='<path stroke="none" fill="currentColor" d="'+(reverse?'M-1 0L-9 -5V5Z':'M-10 0L-2 -5V5Z')+'"/>'+dot(0,20,2.1)
 }
 if(t!=='B'){
 p+='M0 -28H20V-8M20 8V28H0'
 extra+=dot(0,-28)+dot(0,28)+'<g stroke="#ffa5d6" fill="#ffa5d6" transform="translate(20,0) rotate('+(reverse?180:0)+')"><path d="M-7 7H7L0 -5Z M0 7V9"/><path d="M-8 -7H8M0 -7V-9"/></g>'
 }
 }else if(t==='W'){
 p='M-40 0H-23M23 0H40M-15 7H-9V-7H7V7H15'
 extra='<rect x="-23" y="-17" width="46" height="34" rx="5" fill="#ffda6412"/>'
 }else if(t==='T'){
 p='M-40 -30H-18'+('c13 0 13 15 0 15'.repeat(4))+'H-40M40 -30H18'+('c-13 0 -13 15 0 15'.repeat(4))+'H40M-3 -33V33M3 -33V33'
 extra=dot(-23,-22,3)+dot(23,-22,3)
 }else if(t==='R')p='M-40 0H-24M-24 -9H24V9H-24ZM24 0H40'
 else if(t==='C')p='M-40 0H-6M-6 -19V19M6 -19V19M6 0H40'
 else if(t==='L')p='M-40 0H-28'+('a7 10 0 0 1 14 0'.repeat(4))+'H40'
 else if(t==='G')p='M0 0V9M-17 9H17M-11 16H11M-5 23H5'
 else if(t==='V'||t==='I'||t==='A'||t==='P'){
 p='M-40 0H-20M20 0H40'+({V:'M-14 0H-4M-9 -5V5M9 -5V5',I:'M-12 0H12L4 -7M12 0L4 7',A:'M-13 0q6 -16 13 0t13 0',P:'M-13 7H-7V-7H6V7H13'})[t]
 extra='<circle r="20" fill="none"/>'
 }else if(t==='D'||t==='F'||t==='Z'||t==='Y'){
 p='M-40 0H-12M11 0H40M11 -15V15'+({F:'M11 -15H4V-10M11 15H18V10',Z:'M11 -15L4 -19M11 15L18 19',Y:'M-10 -17l11 -9m-6 0h6v6M3 -14l11 -9m-6 0h6v6',D:''})[t]
 extra='<path d="M-12 -14L10 0 -12 14Z" fill="currentColor"/>'
 }else return ''
 return '<g stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="none">'+path(p)+extra+'</g>'
}
function symbol(t,closed=false){let custom=icon15(t)||symbols(t);if(custom)return custom
 return '<g fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">'+('VAPI'.includes(t)?'<circle r="16"/>':'')+path(t==='K'&&closed?'M-40 0H40':shapes[t]||'')+(t==='T'?'<circle cx="-23" cy="-23" r="2" fill="currentColor"/><circle cx="23" cy="-23" r="2" fill="currentColor"/>':'')+(t==='J'?'<circle r="5" fill="currentColor"/>':'')+'</g>'
}
function param(a){let mark=physicalLabel(a);if(mark)return mark
 let v=a.v
 if(a.t==='T')return fmt(v[0])+':1'
 if(a.t==='P')return fmt(v[2])+'k '+fmt(v[3])+'%'
 if(a.t==='S')return fmt(v[0])+'k '+fmt(v[1])+'%'
 if(a.t==='K')return v[0]?'闭合':'断开'
 return v.length?fmt(v[0])+B.types[a.t][2][1]:''
}
function local(t,i){if(B.ports(t)===3)return [[0,-40],[0,40],[-40,0]][i];return B.ports(t)===1?[0,0]:B.ports(t)===2?[i?40:-40,0]:[i<2?-40:40,i%2?30:-30]}
function xy(k){
 let [id,i]=k.split('.'),a=current(id),[x,y]=local(a.t,+i)
 for(let j=0;j<a.r/90;j++)[x,y]=[-y,x]
 return [a.x+x,a.y+y]
}
function route(w){
 let pts=[xy(w.a),...w.path,xy(w.b)],v=[pts[0]]
 if(pts.length===2&&current(w.a.split('.')[0]).r%180===90&&pts[0][0]!==pts[1][0]&&pts[0][1]!==pts[1][1])return [pts[0],[pts[0][0],pts[1][1]],pts[1]]
 for(let p of pts.slice(1)){let q=v.at(-1);if(p[0]!==q[0]&&p[1]!==q[1])v.push([p[0],q[1]]);if(p[0]!==q[0]||p[1]!==q[1])v.push(p)}
 return v
}
function poly(a){return 'M'+a.map(p=>p.join(' ')).join('L')}
function netColors(){
 const parent=new Map(),root=k=>{while(parent.has(k))k=parent.get(k);return k}
 for(let w of d.wires){let x=root(w.a),y=root(w.b);if(x!==y)parent.set(x,y)}
 const net=new Map(),returns=new Set()
 for(let a of d.parts){
 let k=i=>B.key(a.id,i),mark=(i,v)=>net.set(root(k(i)),v)
 if(a.t==='V'){mark(0,'dc');mark(1,'ref')}
 if(a.t==='G')mark(0,'ref')
 if(a.t==='W'){mark(0,'gate');returns.add(k(1))}
 }
 const active=pick?.kind==='wire'&&d.wires[pick.id]?root(d.wires[pick.id].a):null
 return (w,i,s)=>{
 let r=root(w.a),type=returns.has(w.a)||returns.has(w.b)?'gate':net.get(r)||'bus',hot=r===active
 let col=hot?'#fff':{dc:'#ff886b',ref:'#6abaff',gate:'#ffda55',bus:'#49f4be'}[type]
 let width=(document.body.classList.contains('large')?3.6:2.7)+(hot?1:0)
 return '<g data-wire="'+i+'" data-net="'+type+'" fill="none"><path d="'+s+'" vector-effect="non-scaling-stroke" stroke="'+(hot?'#a840da':'#060e19')+'" stroke-width="'+(width+4)+'"/><path d="'+s+'" vector-effect="non-scaling-stroke" stroke="'+col+'" stroke-width="'+width+'" '+(type==='gate'?'stroke-dasharray="8 5"':'')+'/><path class=wirehit d="'+s+'"/></g>'
 }
}
$('focus').onclick=()=>{
 let v=$('space').classList.toggle('wide')
 $('focus').textContent=v?'恢复面板':'专注看图'
 fit()
}
$('closer').onclick=()=>{
 let a=pick?.kind==='part'&&current(pick.id)
 if(!a){zoom(cam.k*1.5);return}
 cam.k=Math.max(cam.k,2);cam.x=svg.clientWidth/2-a.x*cam.k;cam.y=svg.clientHeight/2-a.y*cam.k;render()
}
function crossings15(paths,k){
 const parent=new Map(),root=x=>{while(parent.has(x))x=parent.get(x);return x}
 for(let w of d.wires){let a=root(w.a),b=root(w.b);if(a!==b)parent.set(a,b)}
 const H=[],V=[],dots=new Set()
 let markup=''
 for(let i=0;i<paths.length;i++){
 const pts=paths[i]
 for(let j=1;j<pts.length;j++){
 let [x,y]=pts[j-1],[u,v]=pts[j]
 if(x===u)V.push([x,Math.min(y,v),Math.max(y,v),i])
 else H.push([y,Math.min(x,u),Math.max(x,u),i])
 }
 }
 // Dot only on a same-net T. Independent crossing wires keep a visible gap.
 for(let [y,l,r,i] of H)for(let [x,t,b,j] of V){
 if(i===j||x<l||x>r||y<t||y>b)continue
 let horizontal=x>l&&x<r,vertical=y>t&&y<b
 if(!horizontal&&!vertical)continue
 let same=root(d.wires[i].a)===root(d.wires[j].a)
 if(same&&(horizontal!==vertical)){
 let key=x+','+y
 if(!dots.has(key)){dots.add(key);markup+='<circle cx="'+x+'" cy="'+y+'" r="'+Math.max(3.4/k,4)+'" fill="#efffff" stroke="#0a1927" stroke-width="'+1/k+'" pointer-events="none"/>'}
 }
 }
 return {markup}
}
let labelStyle=0
$('text15').onclick=()=>{
 labelStyle=(labelStyle+1)%3
 $('text15').textContent=['智能标注','详细参数','仅编号'][labelStyle]
 render()
}
$('text15').textContent='智能标注'
function render(){
 const drawNet=netColors(),large=document.body.classList.contains('large'),k=cam.k
 const used=new Set(d.wires.flatMap(w=>[w.a,w.b])),screenW=svg.clientWidth,screenH=svg.clientHeight
 const names=[],occupied=[],lines=[],allPaths=d.wires.map(route)
 let body='',pins='',probes='',labels='',guides=''
 const box=(x,y,w,h)=>[x-w/2,y-h/2,x+w/2,y+h/2],hit=(a,b,gap=0)=>a[0]<b[2]+gap&&a[2]>b[0]-gap&&a[1]<b[3]+gap&&a[3]>b[1]-gap
 function anchor(x,y,w,h,hw,hh,prefer,extra=0){
 let best=Infinity,pos
 const dirs=[[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]
 for(let shift of [0,12,25,42,64,88,114]){
 if(shift>best)break
 for(let [j,n] of prefer.entries()){
 let [dx,dy]=dirs[n],xx=x+dx*(hw+w/2+7+shift+extra),yy=y+dy*(hh+h/2+6+shift+extra)
 let rect=box(xx,yy,w,h),value=shift+j*3
 let l=rect[0]+cam.x,r=rect[2]+cam.x,top=rect[1]+cam.y,bt=rect[3]+cam.y
 if(l<3||top<3||r>screenW-3||bt>screenH-3)value+=2500
 if(bt>screenH-50&&r>screenW-226)value+=1800
 if(value>=best)continue
 for(let b of occupied)if(hit(rect,b,3))value+=500
 for(let b of lines)if(hit(rect,b,2))value+=100
 if(value<best){pos={x:xx,y:yy,rect,value,shift};best=value}
 }
 }
 return pos
 }
 let wires=allPaths.map((points,i)=>{
 for(let j=1;j<points.length;j++){
 let [x,y]=points[j-1],[u,v]=points[j]
 lines.push(box(k*(x+u)/2,k*(y+v)/2,k*Math.abs(x-u)+3,k*Math.abs(y-v)+3))
 }
 return drawNet(d.wires[i],i,poly(points))
 }).join('')
 let stroke=Math.max(2.45,Math.min(3.9,(large?2.55:2.15)/k))
 for(let a of d.parts){
 const n=B.ports(a.t),vertical=a.r%180===90,sel=pick?.kind==='part'&&pick.id===a.id
 let [w,h]=n===4?[86,81]:n===3?[82,82]:a.t==='J'?[12,12]:a.t==='G'?[38,43]:[82,45]
 let hw=(vertical?h:w)*k/2,hh=(vertical?w:h)*k/2
 let x=a.x*k,y=a.y*k,desc=n>1?param(a).replace(/(\d)(μH|mΩ|μF|nF|pF|kHz|Ω|V|A)$/,'$1 $2'):'',clr=ink15(a.t)
 occupied.push(box(x,y,2*hw+2,2*hh+2))
 if(n>1)names.push({a,x,y,hw,hh,sel,desc,clr,vertical,n})
 const title=a.id+' · '+B.types[a.t][0]+(desc?'　'+desc:'')
 body+='<g data-part="'+a.id+'" class="body" color="'+clr+'" transform="translate('+a.x+' '+a.y+') rotate('+a.r+')"><title>'+title+'</title><rect x="'+(-w/2-3)+'" y="'+(-h/2-3)+'" width="'+(w+6)+'" height="'+(h+6)+'" rx="8" fill="transparent" class="'+(sel?'pick':'outline15')+'"/>'+symbol(a.t,a.v[0]===1)+'</g>'
 for(let i=0;i<n;i++){
 let pin=B.key(a.id,i),[u,v]=xy(pin),joint=a.t==='J',hot=wire?.a===pin||first===pin
 const radius=joint?Math.max(4.7,3.5/k):Math.max(3.3,Math.min(6,2.4/k))
 pins+='<g data-pin="'+pin+'"><title>'+pinLabel(pin)+' '+role(a,i)+'</title><circle cx="'+u+'" cy="'+v+'" r="'+Math.max(10,6/k)+'" fill="transparent"/><circle class="pin '+(used.has(pin)?'done':'')+(hot?' hot':'')+'" cx="'+u+'" cy="'+v+'" r="'+radius+'" style="'+(joint?'fill:#fff;stroke:#06131d;stroke-width:'+1.4/k:'')+'"/></g>'
 }
 }
 const px=Math.max(large?19:15,Math.min(25,k*15)),px2=Math.max(large?16:14,px-2)
 const text=(x,y,v,f,c,cls='')=>'<text class="'+cls+'" text-anchor="middle" x="'+x+'" y="'+y+'" fill="'+c+'" style="font: '+(cls==='value15'?550:700)+' '+f+'px Segoe UI,Microsoft YaHei UI,sans-serif;paint-order:stroke;stroke:#08121e;stroke-width:3px;stroke-linejoin:round">'+v+'</text>'
 // Text is positioned in screen pixels, independent of component zoom.
 const guide=(x,y,u,v,c)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+c+'" stroke-width="1.55" stroke-dasharray="4 3" fill="none" pointer-events="none"/>'
 let obstacleCount=occupied.length
 for(let item of names){
 let {a,x,y,hw,hh,sel,desc,clr,vertical,n}=item
 let pref=n===3&&vertical?[2,3,0,1,4,6,5,7]:n===3?[0,4,6,2,3,1,5,7]:n===4?[2,3,4,5,6,7,0,1]:vertical?[0,1,4,5,6,7,2,3]:[2,3,4,5,6,7,0,1]
 if(a.t==='W')pref=[1,0,5,7,4,6,2,3]
 let show=!!desc&&(labelStyle===1||(sel&&labelStyle!==2)||labelStyle===0&&(k>=.66||k>=.46&&!['W','D','F'].includes(a.t)))
 let w1=px*.76*a.id.length+6,w2=px2*.64*desc.length+6
 const one=()=>anchor(x,y,w1,px+3,hw,hh,pref)
 let p=show?anchor(x,y,Math.max(w1,w2),px+px2+8,hw,hh,pref):one()
 if(show&&labelStyle===0&&!sel&&(p.shift>24||p.value>=100)){show=false;p=one()}
 if(p.value>=500&&labelStyle!==1&&!sel&&k<.32)continue
 occupied.push(p.rect)
 let lead=p.shift>14||p.value>=100
 if(lead)guides+=guide(x,y,p.x,p.y,'#92a8c8')
 let ty=p.y+(show?-px2*.5-2:0)
 labels+='<g class="tag15" data-part="'+a.id+'"><title>'+a.id+' · '+B.types[a.t][0]+'　'+desc+'</title><rect x="'+p.rect[0]+'" y="'+p.rect[1]+'" rx="4" width="'+(p.rect[2]-p.rect[0])+'" height="'+(p.rect[3]-p.rect[1])+'" fill="'+(sel?'#23475c':'#08121e')+'" fill-opacity=".94"/>'+text(p.x,ty+px*.34,a.id,px,sel?'#92ffe6':'#f3f8ff','id15')+(show?text(p.x,ty+px2+4+px*.34,desc,px2,clr==='#eaf6ff'?'#aaccff':clr,'value15'):'')+'</g>'
 if(k>=1.25&&n===3&&a.r===0&&labelStyle!==2){
 for(let i=0;i<3;i++){
 let str=role(a,i).split(' ')[0];if(!str)continue
 let ax=x+([13,13,-34][i])*k,ay=y+([-34,34,-12][i])*k
 let r=box(ax,ay,16,15)
 if(!occupied.slice(obstacleCount).some(b=>hit(b,r)))labels+=text(ax,ay+4,str,Math.max(12,px*.69),'#abc9e9','terminal15')
 }
 }
 }
 function badge(i,at,str,ref){
 let x=at[0]*k,y=at[1]*k,clr=color(i),sel=pick?.kind==='probe'&&pick.id===i
 const w=Math.max(32,str.length*px*.7+10),h=px+7
 let p=anchor(x,y,w,h,0,0,ref?[6,7,4,5,3,2,0,1]:[4,5,6,7,2,3,0,1],12)
 occupied.push(p.rect)
 guides+=guide(x,y,p.x,p.y,clr);probes+='<g data-probe="'+i+'" class="probe15"><title>'+probeName(d.probes[i])+'</title><rect x="'+p.rect[0]+'" y="'+p.rect[1]+'" width="'+w+'" height="'+h+'" rx="6" fill="'+(ref?'#0b1626':clr)+'" stroke="'+(sel?'#fff':clr)+'" stroke-width="'+(sel?2.5:1.5)+'"/><text text-anchor="middle" x="'+p.x+'" y="'+(p.y+px*.34)+'" fill="'+(ref?clr:'#06101d')+'" style="font:bold '+px+'px Consolas,monospace">'+str+'</text></g>'
 }
 d.probes.forEach((p,i)=>{
 const a=p.mode==='I'?current(p.at):null
 badge(i,a?[a.x,a.y]:xy(p.at),(a?'A':p.ref?'Δ':'V')+(i+1),false)
 if(p.ref)badge(i,xy(p.ref),'−'+(i+1),true)
 })
 svg.innerHTML='<defs><pattern id="cDots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.3" fill="#30465e"/></pattern></defs><g id=cworld transform="translate('+cam.x+' '+cam.y+')scale('+k+')"><rect x="-50000" y="-50000" width="100000" height="100000" fill="url(#cDots)"/>'+wires+crossings15(allPaths,k).markup+body+pins+'<g style="--size:'+px+'px" transform="scale('+(1/k)+')">'+guides+labels+probes+'</g><path id=cghost stroke="#ffd17f" stroke-dasharray="6 4" stroke-width="2" fill="none" pointer-events="none"/></g>'
 for(let a of svg.querySelectorAll('.body>g'))a.style.strokeWidth=stroke+'px'
 $('scale').textContent=Math.round(k*100)+'%'
}
function fit(){
 let w=svg.clientWidth,h=svg.clientHeight;if(!w||!h)return
 let xs=d.parts.map(a=>a.x),ys=d.parts.map(a=>a.y)
 for(let w of d.wires)for(let [x,y] of w.path){xs.push(x);ys.push(y)}
 if(!xs.length){xs=[0,700];ys=[0,340]}
 let l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
 let k=Math.min(1.7,(w-85)/(r-l+100),(h-104)/(b-t+60))
 k=Math.max(.06,k);cam={k,x:w/2-k*(l+r)/2,y:h/2-k*(t+b)/2-9};render()
}
function zoom(k,x=svg.clientWidth/2,y=svg.clientHeight/2){
 k=Math.min(4,Math.max(.12,k));cam.x=x-(x-cam.x)*k/cam.k;cam.y=y-(y-cam.y)*k/cam.k;cam.k=k;render()
}
function point(e){
 let b=svg.getBoundingClientRect()
 return [snap((e.clientX-b.left-cam.x)/cam.k),snap((e.clientY-b.top-cam.y)/cam.k)]
}
function info(){
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 $('copy').disabled=$('rotate').disabled=pick?.kind!=='part';$('del').disabled=!pick
 $('stepinfo').textContent='Δt ≤ '+fmt(d.duration/d.steps)+' μs'
 $('status').textContent=d.parts.length+' 元件 · '+d.wires.length+' 连线'
 if(pick?.kind==='part'){
 let a=current(pick.id)
 $('props').innerHTML='<h3>'+a.id+' · '+B.types[a.t][0]+'</h3>'+B.types[a.t].slice(2).map(([name,unit,val,min,max],i)=>'<label>'+name+' '+unit+'<input type=number required step=any data-param="'+i+'" min="'+min+'" max="'+max+'" value="'+a.v[i]+'"></label>').join('')+'<p>端子 '+Array.from({length:B.ports(a.t)},(_,i)=>pinLabel(B.key(a.id,i))+' '+role(a,i)).join(' / ')+'</p>';extra(a)
 }else if(pick?.kind==='wire'){let w=d.wires[pick.id];$('props').innerHTML='<h3>已选导线</h3><p>'+pinLabel(w.a)+' → '+pinLabel(w.b)+'</p><button id=cstraight>清除拐点</button>';$('straight').onclick=()=>{record(null,false);w.path=[];commit()}}
 else if(pick?.kind==='probe')$('props').innerHTML='<h3>'+probeName(d.probes[pick.id])+'</h3><p>按删除键移除此探头。</p>'
 else $('props').innerHTML='<h3>元件属性</h3><p>点击元件修改参数，拖拽移动。点击空心端子开始连线。</p>'
 $('pcount').textContent=d.probes.length+' / 12'
 $('probes').innerHTML=d.probes.map((p,i)=>'<button data-probei="'+i+'" class="'+(pick?.kind==='probe'&&pick.id===i?'on':'')+'" style="color:'+color(i)+'"><span>'+probeName(p)+'</span><span data-x="x">×</span></button>').join('')
}
function sync(){
 $('name').value=d.name;$('duration').value=d.duration;$('steps').value=d.steps;render();info()
}
function commit(){sync();remember()}
function mode(t){
 tool=t;placing='';wire=null;first=null
 for(let a of $('modes').querySelectorAll('button'))a.classList.toggle('on',a.dataset.tool===tool)
 for(let a of $('palette').querySelectorAll('button'))a.classList.remove('on')
 say(({pick:'拖动元件，点端子接线。导线相交处只有带连接点才导通。',wire:'单击端子或已有导线开始，单击空白处设拐点，再单击端子结束。Esc 取消。',V:'单击端子或导线，测量相对地电压。',diff:'点击两个端子或导线，测量第一个节点减第二个节点的电压。',I:'点击元件主体测电流。正方向为端子 1 → 2。',pan:'按住鼠标拖动画布。滚轮缩放。'})[t])
 render()
}
function add(t,x,y,values,r=0){
 let i=1;while(current(t+i))i++
 let a={id:t+i,t,x,y,r,v:values||B.defaults(t)}
 d.parts.push(a);return a.id
}
function place(t,pos){
 if(d.parts.length>=100)return say('每个工程最多 100 个元件。',true)
 record();let id=add(t,...pos);pick={kind:'part',id};mode('pick');commit()
}
function probe(mode,at,ref){
 if(d.probes.length>=12)return say('最多放置 12 个探头。',true)
 if(d.probes.some(p=>p.mode===mode&&p.at===at&&p.ref===ref))return say('此位置已放置同类探头。')
 record();d.probes.push({mode,at,ref});pick={kind:'probe',id:d.probes.length-1};first=null;commit();say('已添加 '+probeName(d.probes.at(-1))+'。可继续放置，Esc 返回选择。')
}
function remove(){
 if(!pick)return
 record()
 if(pick.kind==='part'){
 let id=pick.id,belongs=k=>k?.split('.')[0]===id
 d.parts=d.parts.filter(a=>a.id!==id)
 d.wires=d.wires.filter(w=>!belongs(w.a)&&!belongs(w.b))
 d.probes=d.probes.filter(p=>!belongs(p.at)&&!belongs(p.ref))
 }else if(pick.kind==='wire')d.wires.splice(pick.id,1)
 else d.probes.splice(pick.id,1)
 pick=null;mode('pick');commit()
}
function splitWire(i,pt){
 let w=d.wires[i],a=route(w),best=Infinity,u,j=0
 for(let k=1;k<a.length;k++){
 let p=a[k-1],q=a[k],z=pt.map((v,t)=>Math.min(Math.max(p[t],q[t]),Math.max(Math.min(p[t],q[t]),v))),r=Math.hypot(z[0]-pt[0],z[1]-pt[1])
 if(r<best){best=r;u=z;j=k}
 }
 if(!u||u.every((v,k)=>v===a[0][k]))return w.a
 if(u.every((v,k)=>v===a.at(-1)[k]))return w.b
 let id=add('J',...u)+'.0'
 d.wires.splice(i,1,{a:w.a,b:id,path:a.slice(1,j)},{a:id,b:w.b,path:a.slice(j,-1)})
 return id
}
function connect(k){
 if(!wire){wire={a:k,path:[]};pick=null;render();info();say('从 '+pinLabel(k)+' 接出，继续点击空白处设拐点或选择终点。');return}
 if(wire.a===k){wire=null;render();return}
 if(d.wires.some(w=>w.a===wire.a&&w.b===k||w.b===wire.a&&w.a===k)){wire=null;render();say('这两个引脚已有直接连线。');return}
 record();d.wires.push({...wire,b:k});wire=null;pick={kind:'wire',id:d.wires.length-1};commit();say('已连接。可继续接线或运行仿真。')
}

svg.onpointerdown=e=>{
 if(e.button!==0&&e.button!==1)return
 e.preventDefault();svg.focus({preventScroll:true})
 let pos=point(e),pin=e.target.closest('[data-pin]')?.dataset.pin,id=e.target.closest('[data-part]')?.dataset.part,wi=e.target.closest('[data-wire]')?.dataset.wire,pr=e.target.closest('[data-probe]')?.dataset.probe
 if(e.button===1||tool==='pan'){
 drag={kind:'pan',x:e.clientX-cam.x,y:e.clientY-cam.y};svg.setPointerCapture(e.pointerId);return}
 if(placing){place(placing,pos);return}
 if(pr!=null){pick={kind:'probe',id:+pr};info();render();return}
 if(tool==='V'||tool==='diff'){
 let k=pin||(wi!=null?d.wires[wi].a:null)
 if(!k)return say('请点在端子或导线上。')
 if(tool==='diff'&&!first){first=k;render();say('正端 '+pinLabel(k)+'，再选择负端。');return}
 probe('V',first||k,first?k:undefined);return
 }
 if(tool==='I'){
 if(!id||B.ports(current(id).t)<2)return say('请点击带电流的元件主体。')
 probe('I',id);return
 }
 if(pin){
 let fresh=!wire;connect(pin)
 if(fresh)drag={kind:'wire',x:e.clientX,y:e.clientY}
 return
 }
 if(wi!=null&&(tool==='wire'||wire)){
 if(d.parts.length>=100||d.wires.length>=298)return say('已达电路规模上限。',true)
 record();let k=splitWire(+wi,pos);commit();connect(k);return
 }
 if(wire){
 if(wire.path.length<90)wire.path.push(pos)
 ghost(pos);return
 }
 if(id){
 pick={kind:'part',id};let a=current(id)
 drag={kind:'part',id,dx:pos[0]-a.x,dy:pos[1]-a.y,old:structuredClone(d)}
 svg.setPointerCapture(e.pointerId)
 }else if(wi!=null)pick={kind:'wire',id:+wi}
 else{pick=null;drag={kind:'pan',x:e.clientX-cam.x,y:e.clientY-cam.y};svg.setPointerCapture(e.pointerId)}
 info();render()
}
function ghost(pos){
 let pts=[xy(wire.a),...wire.path,pos],a=[pts[0]]
 if(!wire.path.length&&current(wire.a.split('.')[0]).r%180===90)pts.splice(1,0,[pts[0][0],pos[1]])
 for(let p of pts.slice(1))a.push([p[0],a.at(-1)[1]],p)
 $('ghost').setAttribute('d',poly(a))
}
svg.onpointermove=e=>{
 let pos=point(e)
 if(drag?.kind==='pan'){cam.x=e.clientX-drag.x;cam.y=e.clientY-drag.y;render()}
 if(drag?.kind==='part'){let a=current(drag.id);a.x=pos[0]-drag.dx;a.y=pos[1]-drag.dy;render()}
 if(wire){let k=e.target.closest('[data-pin]')?.dataset.pin;ghost(k?xy(k):pos)}
}
svg.onpointerup=e=>{
 if(drag?.kind==='part'){
 let a=current(drag.id),b=drag.old.parts.find(x=>x.id===drag.id)
 if(a.x!==b.x||a.y!==b.y){record(drag.old,false);commit()}
 }
 if(drag?.kind==='wire'&&wire&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){
 let k=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin]')?.dataset.pin
 if(k)connect(k)
 }
 drag=null
}
svg.onpointercancel=()=>{if(drag?.old)d=drag.old;drag=null;mode('pick')}
svg.oncontextmenu=e=>{e.preventDefault();mode('pick')}
svg.onwheel=e=>{e.preventDefault();let b=svg.getBoundingClientRect();zoom(cam.k*(e.deltaY<0?1.15:1/1.15),e.clientX-b.left,e.clientY-b.top)}
$('palette').innerHTML=['功率管','驱动与保护','双极与晶闸管','电源','无源','开关'].map(group=>'<div class=cat>'+group+'</div>'+Object.entries(B.types).filter(([k,v])=>v[1]===group).map(([t,v])=>'<button data-type="'+t+'" draggable=true><svg viewBox="-46 -46 92 92" color="'+ink15(t)+'">'+symbol(t)+'</svg>'+v[0]+'</button>').join('')).join('')
$('palette').insertAdjacentHTML('afterbegin','<input id=cfind type=search placeholder="查找元件 · '+Object.keys(B.types).length+' 项" aria-label="查找元件">')
$('find').oninput=()=>{let term=$('find').value.trim().toUpperCase();for(let b of $('palette').querySelectorAll('button'))b.hidden=!(b.innerText.toUpperCase().includes(term)||b.dataset.type===term||!term||term==='MOS'&&'NHU'.includes(b.dataset.type));for(let b of $('palette').querySelectorAll('.cat'))b.hidden=!!term}
$('palette').ondragstart=e=>{let a=e.target.closest('button');if(!a)return;e.dataTransfer.setData('text/plain',a.dataset.type);e.dataTransfer.effectAllowed='copy'}
svg.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}
svg.ondrop=e=>{e.preventDefault();let t=e.dataTransfer.getData('text/plain');if(Object.hasOwn(B.types,t))place(t,point(e))}
$('palette').onclick=e=>{let a=e.target.closest('button');if(!a)return;mode('pick');placing=a.dataset.type;a.classList.add('on');say('点击画布放置'+B.types[placing][0]+'。')}
$('modes').onclick=e=>{if(e.target.dataset.tool)mode(e.target.dataset.tool)}
$('probes').onclick=e=>{let a=e.target.closest('button');if(!a)return;pick={kind:'probe',id:+a.dataset.probei};if(e.target.dataset.x)remove();else{info();render()}}
$('rotate').onclick=()=>{if(pick?.kind==='part'){record(null,false);let a=current(pick.id);a.r=(a.r+90)%360;commit()}}
$('copy').onclick=()=>{if(pick?.kind==='part'&&d.parts.length<100){record();let a=current(pick.id);pick.id=add(a.t,a.x+60,a.y+80,a.v.slice(),a.r);commit()}}
$('del').onclick=remove;$('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo)

function tidy(move){
 if(!d.parts.length)return say('先放置元件。')
 try{
 let next=organize(structuredClone(d),move)
 record(null,false);d=next;pick=null;mode('pick');commit();fit()
 say((move?'元件已整理，':'位置已保留，')+d.wires.length+' 条线已重新布设。Ctrl + Z 可撤销。')
 }catch(e){say(e.message,true)}
}
$('plan').onclick=()=>tidy(true);$('reroute').onclick=()=>tidy(false)
$('fit').onclick=fit;$('in').onclick=()=>zoom(cam.k*1.2);$('out').onclick=()=>zoom(cam.k/1.2)
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('ircuitboard').requestFullscreen()
document.addEventListener('fullscreenchange',()=>{if(live){$('full').textContent=document.fullscreenElement?'退出全屏':'全屏';fit();graph()}})
$('props').onchange=e=>{
 let a=e.target,k=+a.dataset.param
 if(!Number.isInteger(k))return
 let v=current(pick.id)
 if(!a.checkValidity()||(v.t==='K'||'WQ'.includes(v.t)&&k===7)&&![0,1].includes(a.valueAsNumber)){say('属性超出范围，保留原数值。',true);info();return}
 record();v.v[k]=a.valueAsNumber;commit();say('参数已修改，请重新运行仿真。')
}
for(let k of ['duration','steps'])$(k).onchange=e=>{
 if(!e.target.value||!e.target.checkValidity()){sync();say('时间或步数超出范围。',true);return}
 record();d[k]=+e.target.value;commit()
}
$('name').onchange=e=>{d.name=e.target.value.trim()||'未命名电路';remember()}
$('template').replaceChildren(new Option('打开模板…',''),...[...DT.types,'RC 低通','RLC 谐振'].map((n,i)=>new Option(n,i)))
$('template').onchange=e=>{try{if(e.target.value!=='')replace(preset(+e.target.value))}catch(e){say(e.message,true)}e.target.value=''}
$('blank').onclick=()=>replace(preset(-1))
$('check').onclick=()=>{try{let a=B.network(d);say('连接检查通过 · '+a.N+' 个非地节点，'+a.branches.length+' 条支路。仿真时将进一步检查数值可解性。')}catch(e){say(e.message,true)}}
function file(ext,s,mime='text/plain'){
 let a=document.createElement('a');a.download=d.name.replace(/[\\/:*?"<>|]/g,'-')+ext;a.href=URL.createObjectURL(new Blob([s],{type:mime}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('save').onclick=()=>{try{B.validate(d);file('.pulse.json',JSON.stringify({format:'PulseLab-Circuit-1',circuit:d},null,2),'application/json');dirty=false;say('已生成可编辑工程文件。')}catch(e){say(e.message,true)}}
$('import').onclick=()=>$('inputfile').click()
$('inputfile').onchange=async e=>{
 let f=e.target.files[0];e.target.value='';if(!f)return
 try{
 if(f.size>4000000)throw Error('文件过大。')
 let obj=JSON.parse(await f.text())
 if(obj.format==='PulseLab-Circuit-1'){
 if(typeof obj.circuit?.name!=='string'||obj.circuit.name.length>60)throw Error('工程名称无效。')
 replace(B.validate(obj.circuit))
 }else if(obj.version===7&&obj.o&&obj.best){
 let i=obj.selection||0,p=obj.profile
 if(!p||!Number.isInteger(p.m)||p.m<0||p.m>7)throw Error('设计未通过，或缺少设备参数。')
 fromDesign(p,obj.best.rows[i],obj.o,false)
 }else throw Error('请选择画布工程或自动设计完整 JSON。')
 }catch(err){say('未能载入：'+err.message,true)}
}
$('svg').onclick=()=>{
 let out=svg.cloneNode(true);out.setAttribute('viewBox','0 0 '+svg.clientWidth+' '+svg.clientHeight);out.setAttribute('xmlns','http://www.w3.org/2000/svg');out.setAttribute('width',svg.clientWidth);out.setAttribute('height',svg.clientHeight)
 out.querySelectorAll('.wirehit,#cghost').forEach(a=>a.remove())
 out.insertAdjacentHTML('afterbegin','<style>text{font:14px sans-serif}.pin{fill:#93ebdb;stroke:#08121e;stroke-width:1.5}.pin.done{fill:white}.pick{fill:none}</style><rect width="100%" height="100%" fill="#0d1722"/>')
 file('.svg',new XMLSerializer().serializeToString(out),'image/svg+xml')
}
function simulate(){
 if(worker){clearRun();say('仿真已停止。');return}
 clearRun();mode('pick')
 try{
 B.network(d)
 let code='const core=('+boardCore.toString()+')();onmessage=e=>{try{postMessage(core.solve(e.data))}catch(err){postMessage({error:err.message})}}'
 let url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 worker=new Worker(url);URL.revokeObjectURL(url)
 $('go').textContent='停止计算';say('按当前接线生成节点矩阵，正在计算…')
 worker.onerror=e=>{clearRun();say(e.message,true)}
 worker.onmessage=e=>{
 worker.terminate();worker=null;$('go').textContent='▶　运行仿真'
 if(e.data.error){say(e.data.error,true);return}
 result=e.data;showStress();$('empty').hidden=true;$('scope').hidden=false;$('csv').disabled=false
 $('runinfo').textContent=result.N+' 个节点　/　'+result.steps+' 步　/　最多 '+result.maxIter+' 次迭代'
 say('仿真完成。各探头独立纵轴，RMS 按显示时段加权。改变电路参数后请重新运行。')
 graph()
 }
 worker.postMessage(d)
 }catch(e){clearRun();say(e.message,true)}
}
$('go').onclick=simulate
$('csv').onclick=()=>{if(result)file('.csv','\uFEFF'+csvRow51(['时间_us',...d.probes.map(p=>probeName(p)+'_'+(p.mode==='I'?'A':'V'))])+'\r\n'+result.rows.map(a=>csvRow51(a)).join('\r\n'),'text/csv')}
function graph(){
 let c=$('scope'),w=c.clientWidth
 if(!result||!live||!w)return
 let hidd=hidden,probes=d.probes.map((p,i)=>i).filter(i=>!hidd.has(i)),h=Math.max(214,probes.length*98+33)
 c.style.height=h+'px';c.width=w*2;c.height=h*2
 let g=c.getContext('2d');g.scale(2,2)
 let rows=result.rows,lo=d.duration*(1-+$('portion').value),hi=d.duration
 let k=Math.max(0,rows.findIndex(p=>p[0]>lo)),a=rows.slice(k),X=t=>76+(w-102)*(t-lo)/(hi-lo)
 const line=(x,y,u,v,col)=>{g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 let n=w<520?4:8,ht=(h-33)/probes.length
 g.font=(document.body.classList.contains('large')?17:15)+'px Consolas';g.fillStyle='#d3e4ff';g.textAlign='center'
 for(let j=0;j<=n;j++){let t=lo+(hi-lo)*j/n;line(X(t),0,X(t),h-33,'#29384a');g.fillText(fmt(t),X(t),h-11,51)}
 g.fillText('μs',40,h-11)
 let legend=[]
 probes.forEach((i,j)=>{
 let idx=i+1,unit=d.probes[i].mode==='I'?'A':'V',top=j*ht,low=Infinity,high=-Infinity,I=0,last=lo
 for(let r of a){let v=r[idx];low=Math.min(low,v);high=Math.max(high,v);I+=v*v*(r[0]-last);last=r[0]}
 let scale=high-low||Math.max(Math.abs(high)*.3,1),mid=(high+low)/2,Y=v=>top+ht/2-(v-mid)*(ht-32)/scale
 line(76,top,w-26,top,'#3a4758');g.textAlign='right';g.fillStyle=color(i)
 g.fillText(fmt(high),69,top+17,65);g.fillText(fmt(low),69,top+ht-11,65);g.fillText('CH'+(i+1)+' '+unit,69,top+ht/2+4)
 g.strokeStyle=color(i);g.lineWidth=2.6;g.beginPath()
 for(let r of a)g.lineTo(X(r[0]),Y(r[idx]));g.stroke();g.lineWidth=1
 legend[i]='　RMS '+fmt(Math.sqrt(Math.max(I,0)/(hi-lo)))+' '+unit+'　Δ '+fmt(high-low)+' '+unit
 })
 let px=hover??w/2,b=a.reduce((u,v)=>Math.abs(X(u[0])-px)<Math.abs(X(v[0])-px)?u:v)
 line(X(b[0]),0,X(b[0]),h-33,'#d5e5ff90')
 $('read').textContent=fmt(b[0])+' μs　'+probes.map(i=>probeName(d.probes[i])+' '+fmt(b[i+1])+(d.probes[i].mode==='I'?' A':' V')).join('　')
 $('legend').innerHTML=d.probes.map((p,i)=>'<button data-id="'+i+'" style="color:'+(hidden.has(i)?'#718398':color(i))+'">CH'+(i+1)+' '+probeName(p)+(legend[i]||'')+'</button>').join('')
}
$('legend').onclick=e=>{if(e.target.dataset.id==null)return;let i=+e.target.dataset.id;if(hidden.has(i))hidden.delete(i);else if(hidden.size<d.probes.length-1)hidden.add(i);graph()}
$('scope').onpointermove=e=>{hover=e.offsetX;graph()};$('scope').onpointerleave=()=>{hover=null;graph()};$('portion').onchange=graph
window.addEventListener('resize',()=>{if(live){fit();graph()}})
window.addEventListener('keydown',e=>{
 if(!live||e.target.closest('input,select,textarea'))return
 if(e.key==='Escape'){mode('pick');pick=null;info();render()}
 else if(e.key==='Delete')remove()
 else if(e.key.toLowerCase()==='r'&&!e.ctrlKey)$('rotate').click()
 else if(e.ctrlKey&&['s','z','y','d'].includes(e.key.toLowerCase())){e.preventDefault();$(({s:'save',z:'undo',y:'redo',d:'copy'})[e.key.toLowerCase()]).click()}
})
function fromDesign(p,x,o,switchTab=true){
 let tech=switchTab?document.getElementById('atech').value:$('tech').value
 $('tech').value=tech
 let delay=switchTab&&p.m===0?o.td:dead()
 if(switchTab&&p.m===0)$('dead').value=delay
 let v=prepared(circuitTemplate(p.m,p,tech,delay),p.m)
 v.name=DT.types[p.m]+' · '+fmt(x.v)+' V · '+fmt(x.target)+' W'
 v.origin={model:p.m,power:x.target,load:x.load}
 if(!replace(v))return
 if(switchTab)choose(8)
 fit();if(!worker)simulate()
}
return {arrange35:organize,point35:point,loadProject(v){if(!replace(B.validate(structuredClone(v))))return false;choose(8);return true},loadTrial(v,t,td){if(!replace(prepared(v,v.origin?.model)))return;$('tech').value=t;$('dead').value=td;choose(8);fit();if(!worker&&!result)simulate()},show(){live=true;window.scrollTo(0,0);sync();fit();if(!result&&!worker&&d.probes.length)simulate();else graph()},hide(){live=false},fromDesign,get doc(){return d},get result(){return result},simulate}
})()


;
function parseBrief(original,defaults){
 let s=original.normalize('NFKC').trim().toLowerCase().replace(/千瓦/g,'kw').replace(/瓦特|瓦/g,'w').replace(/毫安/g,'ma').replace(/安培|安/g,'a').replace(/伏特|伏/g,'v').replace(/千赫兹|千赫/g,'khz').replace(/兆赫兹|兆赫/g,'mhz').replace(/纳秒/g,'ns').replace(/赫兹/g,'hz').replace(/\s+/g,'').replace(/[，；、]/g,',').replace(/直流|vdc/g,x=>x==='vdc'?'v':'').replace(/负(?=\d)/g,'-').replace(/正负/g,'±')
 let errors=[],warnings=[],fix='',assume=[],fields=[],o,rec=''
 const num=x=>+Number(x).toPrecision(6)
 if(!s)return {errors:['请写下输入电压、输出电压和功率，也可以直接选用下方示例。'],warnings,fields}
 const kinds=[/双有源桥|双主动桥|dab/,/buck(?![+\-]?boost)|降压型/,/boost|升压型/,/buck[+\-]?boost|反相升降压|反向升降压/,/反激|flyback/,/正激|forward/,/(?<!c)llc|单侧谐振/,/cllc|双侧谐振/]
 let found=kinds.map((r,i)=>r.test(s)?i:-1).filter(i=>i>=0)
 if(found.includes(3))found=found.filter(x=>x!==1&&x!==2)
 if(found.length>1)errors.push('一次请选择一种拓扑。识别到多个名称，请分开比较。')
 let m=found[0]??-1,explicit=m!==-1
 let tech=/igbt/.test(s)?'Q':/sic|碳化硅/.test(s)?'U':/gan|氮化镓/.test(s)?'B':'N'
 if(/交流|市电|逆变|整流|三相|单相|vac|ac[-/]?dc|dc[-/]?ac|家用插座/.test(s))errors.push('这里求解直流到直流电源。交流输入、整流或逆变请打开电路库，不能把交流有效值直接当成直流母线电压。')
 if(/cuk|ćuk|sepic|zeta|推挽|非反相升降压|四开关|交错|半桥|三电平|光伏跟踪|多路输出/.test(s))errors.push('当前自动设计没有对应的拓扑模型，请改用电路库或在画布手动搭建。')
 if(/(?:电池|锂电|充电|光伏|电机|led|恒流|恒压|变频|双向)/.test(s))warnings.push('只检查直流功率级的正向稳态。充电曲线、反向传输、保护策略和特殊负载尚未验证。')
 if(/效率|温升|温度|散热|尺寸|体积|成本|隔离耐压|动态响应|短路|电磁兼容|emi|纹波|噪声|过压|谐波/.test(s))warnings.push('效率、温升、纹波、尺寸与保护等附加指标没有纳入本次通过判据，请单独复核。')
 if(/输出(?:电压)?(?:范围)?[为是:=]?\d+(?:\.\d+)?v?(?:~|至|到|–|—|-)\d+(?:\.\d+)?v/.test(s))errors.push("目前每次只能设计一个固定输出电压。")
 if(/(?:^|[^a-z])ac\d|\d+v?ac\b/.test(s))errors.push("仅支持直流输入，请确认电源类型。")
 if(/(?:^|[^\d])[-−]\d+(?:\.\d+)?(?:k?w|m?a)/.test(s))errors.push("请提供正的输出功率和电流。")
 if(/\d+(?:\.\d+)?(?:mv|kv|mw|ma[h]|wh)/.test(s))errors.push("请把电压换算为 V、功率换算为 W，并单独填写额定电流。")
 if(/p[-]?mos|三极管|晶闸管|scr|bjt/.test(s))errors.push("该开关类型不支持自动生成，可改用画布手动搭建。")
 let rangeMatch=s.match(/(?:输入(?:电压)?(?:范围)?[为是:=]?)?(\d+(?:\.\d+)?)v?(?:~|～|至|到|–|—|-)(\d+(?:\.\d+)?)v(?=输入|[,，]|转|输出|$)/)
 if(rangeMatch&&/到|至/.test(rangeMatch[0])&&!/范围|输入.*输出|到.*v输入/.test(s))rangeMatch=null
 if(rangeMatch&&/^(?:输入)?\d+(?:\.\d+)?v?(?:~|-|–|—)\d+(?:\.\d+)?v$/.test(rangeMatch[0])&&!(s.replace(rangeMatch[0],'').match(/\d+v/)))rangeMatch=null
 let vin,vo,range
 if(rangeMatch){
 let l=+rangeMatch[1],h=+rangeMatch[2]
 if(l>=h)errors.push('输入电压范围请按从低到高填写。')
 vin=(l+h)/2;range=num((h-l)/(h+l)*100);s=s.replace(rangeMatch[0],',')
 }
 s=s.replace(/(\d(?:\.\d+)?)(?=(?:转|→|->|降到|升到|降至|升至|变成|变为)[+-]?\d+(?:\.\d+)?v)/g,'$1v')
 .replace(/(输入(?:电压)?|输出(?:电压)?)[为是:=]?([+-]?\d+(?:\.\d+)?)(?=,|输出|输入|功率|$)/g,'$1$2v')
 const volts=Array.from(s.matchAll(/([+-]?\d+(?:\.\d+)?)v/g))
 if(volts.length>2||vin!=null&&volts.length>1)errors.push('识别到多个电压，无法确定端口。可写“输入 36~60 V，输出 12 V”。')
 if(vin!=null)vo=volts[0]?+volts[0][1]:undefined
 else if(volts.length===2){
 let reverse=/输出[^,]{0,8}$/.test(s.slice(0,volts[0].index))||/输入[^,]{0,8}$/.test(s.slice(0,volts[1].index))&&/输出/.test(s.slice(0,volts[0].index))
 vin=+volts[reverse?1:0][1];vo=+volts[reverse?0:1][1]
 }else if(volts.length===1){
 if(/输出|目标/.test(s.slice(0,volts[0].index))||/v输出/.test(s))vo=+volts[0][1]
 else vin=+volts[0][1]
 }
 let tol=s.match(/电感(?:偏差|误差|容差)?(?:为|:)?(?:±|\+\/-)?(\d+(?:\.\d+)?)%/)
 if(tol)s=s.replace(tol[0],',')
 if(/空载|零负载/.test(s))errors.push('当前优化支持 5%～100% 负载，不能覆盖空载。')
 let pct=s.match(/(?:±|\+\/-|输入(?:电压)?波动|输入浮动)(\d+(?:\.\d+)?)%/)
 if(pct&&/输出[^,]*$/.test(s.slice(0,pct.index)))errors.push('输出容差请在自动设计中单独核对。输入波动请紧跟输入电压填写。')
 else if(pct){if(range!=null)errors.push('输入范围和浮动比例请保留一种写法。');range=+pct[1]}
 let watts=Array.from(s.matchAll(/(\d+(?:\.\d+)?)(k?)w/g)).map(x=>+x[1]*(x[2]?1000:1))
 if(watts.length>1)errors.push('给出了多个功率值，请只保留额定输出功率。')
 let power=watts[0],amps,limit,imax
 for(let a of s.matchAll(/(\d+(?:\.\d+)?)(m?)a(?!c|h)/g)){
 let before=s.slice(Math.max(0,a.index-13),a.index).split(',').at(-1),i=+a[1]/(a[2]?1000:1)
 if(/峰值|峰流|电感电流|原边电流/.test(before))limit=i
 else if(/输入电流|输入限流|输入最大/.test(before)||/输入[^,]*v/.test(before)&&!/输出|转|→|升到|降到/.test(before)&&volts[1]?.index>a.index)imax=i
 else{if(amps!=null)errors.push('多个电流值请分别注明输出电流、输入限流或峰值电流。');amps=i}
 }
 if(vin==null||vo==null)errors.push('还需要'+(vin==null&&vo==null?'输入和输出电压':vin==null?'输入电压':'输出电压')+'，请带上 V 或伏。')
 if(amps!=null&&vo!=null){
 let w=num(Math.abs(vo)*amps)
 if(power==null){power=w;assume.push('按输出 '+Math.abs(vo)+' V × '+amps+' A 得到 '+w+' W')}
 else if(Math.abs(w-power)>Math.max(.001,power*.01))errors.push('输出 '+Math.abs(vo)+' V × '+amps+' A 为 '+w+' W，与 '+power+' W 不一致。请确认额定值。')
 }
 if(power==null)errors.push('还需要额定输出功率（W、kW），或输出电流（A、mA）。')
 if(vin!=null)fields.push(['输入',vin+' V'])
 if(vo!=null)fields.push(['输出',vo+' V'])
 if(power!=null)fields.push(['功率',power+' W'])
 if(vin==null||vo==null||power==null)return {errors,warnings,fields}
 let neg=vo<0||/负输出|反相输出/.test(s)
 if(vin<=0||vo===0||power<=0)errors.push('输入、输出幅值和额定功率必须大于零。')
 const u=Math.abs(vo),iso=/隔离/.test(s)&&!/非隔离|不隔离|无需隔离|不用隔离/.test(s),bi=/双向/.test(s)&&!/不用双向|不需要双向/.test(s)
 if(!explicit){
 if(neg)m=3
 else if(bi)m=0
 else if(iso)m=power<120?4:5
 else m=vin>u?1:2
 rec=['双向需求，建议先核对 DAB 正向工况','输入高于输出，先选 Buck 降压','输入低于输出，先选 Boost 升压','负输出选反相 Buck-Boost','隔离小功率先试反激','隔离单向先试正激'][m]
 }
 if((iso||bi)&&m>0&&m<4)errors.push('给定拓扑不提供所要求的隔离或双向结构，请检查拓扑。')
 if(/非隔离|不隔离/.test(s)&&(!m||m>=4))errors.push('所选拓扑含变压器，与非隔离要求冲突。')
 if(neg&&m!==3)errors.push('当前模型中只有反相 Buck-Boost 提供负输出。')
 if(m===3&&!neg)errors.push('该 Buck-Boost 模板会反相。若需要负输出请写明负电压，正输出升降压请在电路库选择四开关方案。')
 if(bi&&m!==0&&m!==7)errors.push('所选模板目前不支持双向分析。')
 if(/降压/.test(s)&&!s.includes('升降压')&&vin<u||/升压/.test(s)&&!s.includes('升降压')&&vin>u)errors.push('升降压方向和电压数值相反，请确认输入、输出顺序。')
 o=defaults(m);Object.assign(o,{vin,vo:u,power})
 if(range!=null)o.range=range
 else assume.push('输入浮动默认 ±'+o.range+'%')
 if(limit==null&&vin>0&&u>0&&o.range<=40)o.limit=Math.max(o.limit,Math.ceil(1.5*power/([1,5].includes(m)?u:vin*(1-o.range/100))))
 if(limit!=null)o.limit=limit
 else assume.push('峰值上限默认 '+o.limit+' A')
 let light=s.match(/(?:最低负载|轻载)(?:为|到|至|:)?(\d+(?:\.\d+)?)%/)
 if(!light)light=s.match(/(?:负载(?:范围)?(?:为|从|:)?)(\d+(?:\.\d+)?)%?(?:~|-|到|至)100%/)||s.match(/(\d+(?:\.\d+)?)%轻载/)
 if(light)o.light=+light[1]
 if(tol){o.tol=+tol[1];if(o.tol>25)errors.push('电感容差需在 0～25% 之间。')}
 let freq=s.match(/(\d+(?:\.\d+)?)(?:khz)?(?:~|至|到|-)(\d+(?:\.\d+)?)khz/)
 let single=s.match(/(\d+(?:\.\d+)?)(k|m)?hz/)
 if(freq){o.fmin=+freq[1];o.fmax=+freq[2]}
 else if(single)o.fmin=o.fmax=num(+single[1]*(single[2]==='m'?1000:single[2]==='k'?1:.001))
 let dead=s.match(/(\d+(?:\.\d+)?)ns/)
 if(dead&&m===0)o.td=+dead[1]
 else if(dead)warnings.push('本次未采用指定死区，请在画布的驱动器中核对。')
 if(/zvs|软开关/.test(s)){if(!m)o.zvs=1;else warnings.push('只有 DAB 搜索支持全工况 ZVS 电荷初筛。')}
 if(/低电流|电流优先|降低电流/.test(s))o.priority=1
 if(/小型化|小磁件/.test(s))o.priority=2
 let l=vin*(1-o.range/100),h=vin*(1+o.range/100)
 if(m===1&&l<=u||m===2&&h>=u){
 let buck=m===1
 errors.push((buck?'Buck 只能降压':'Boost 只能升压')+'。输入范围 '+num(l)+'～'+num(h)+' V，无法全程输出 '+u+' V。')
 if((buck&&h<u||!buck&&l>u)&&!freq&&!single&&!light&&!dead&&!imax&&!warnings.length&&!iso&&!bi)fix='输入 '+vin+' V ±'+o.range+'%，输出 '+u+' V，'+power+' W，'+(buck?'Boost':'Buck')+'，'+({N:'MOSFET',U:'SiC',Q:'IGBT',B:'GaN'})[tech]+(limit!=null?'，峰值电流 '+limit+' A':'')
 }
 if(imax!=null&&imax*l<power)errors.push('最低输入时，即使忽略损耗也需要 '+num(power/l)+' A，已超过输入限流 '+imax+' A。')
 else if(imax!=null)warnings.push('输入限流仅作理想功率下限检查，实际输入电流还取决于效率。')
 if(m===1||m===5){if(o.limit<power/u)errors.push('输出平均电流已达 '+num(power/u)+' A，峰值上限 '+o.limit+' A 不足。')}
 if((m===0||m===2)&&o.limit<power/l)errors.push('最低输入下理想平均电流至少 '+num(power/l)+' A，已超过峰值上限。')
 if(m===0&&l<100)errors.push('DAB 专用模型要求最低输入 ≥ 100 V，这是软件范围限制。')
 if(/(\d)(uf|μf|nf|uh|μh|mh|pf|欧姆|ω)/.test(s))warnings.push('指定的 R、L、C 数值未锁定。自动设计后请在电路画布核对。')
 if(neg)fields[1][1]=-u+' V'
 if(/(市电|交流|逆变|vac|acdc|整流)/.test(s))fix=''
 fields.push(['输出电流',num(power/u)+' A'],['拓扑',['DAB','Buck','Boost','反相 Buck-Boost','反激','正激','LLC','CLLC'][m]],['开关频率',o.fmin+(o.fmin===o.fmax?'':'–'+o.fmax)+' kHz'])
 return {o,errors,warnings,assume,fields,rec,fix,tech,requested:explicit?m:null,bi,peak:limit,device:/igbt|sic|碳化硅|gan|氮化镓|mosfet|硅管/.test(s)?tech:null}
}
;(function(){
 const el=k=>document.getElementById('p'+k),box=el('text'),out=el('out'),go=el('go')
 const eng=designEngine(dab,Lab.edge,fha,tank),round=n=>+n.toPrecision(4)
 let worker
 function stop(){worker?.terminate();worker=null;go.textContent='设计并检查　→'}
 function clear(){stop();out.innerHTML='<div class=pintro><div><b>01　识别条件</b>支持电压范围、功率、电流与频率</div><div><b>02　判断合理性</b>检查升降压方向、功率和电流限制</div><div><b>03　生成电路</b>查看工况、波形和可编辑的原理图</div></div><p>支持 DAB、Buck、Boost、反相 Buck-Boost、反激、正激、LLC、CLLC。使用本地规则识别，请核对实际识别的条件。</p>'}
 function btn(parent,label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b)}
 function put(v){box.value=v;clear();box.focus()}
 for(let [k,v] of [['降压 · 60 W','24 V 转 12 V，输出 5 A，用 MOSFET'],['升压 · 120 W','输入 24 V，输出 48 V，120 W，Boost'],['双向 DAB','400 V 转 48 V，2 kW，双向 DAB，用 SiC'],['全桥 LLC','LLC，输入 400 V，输出 100 V，1 kW'],['检查矛盾','12 V 转 48 V，120 W，用 Buck']])btn(el('ex'),k,()=>put(v))
 box.oninput=clear;box.onkeydown=e=>{if(e.ctrlKey&&e.key==='Enter'&&!worker)run()};el('clear').onclick=()=>put('')
 function solve(e){
 let {o,t,p}=e.data
 try{
 let r=D.design(o,n=>postMessage({n})),c=r.best.c,x=r.best.rows[0],m=o.m,a
 try{
 Object.assign(p,{vin:x.v,vo:o.vo,n:c.n,L:x.L,f:x.f,cmd:x.cmd,R:x.R,C:c.C,Lm:c.Lm,L2:c.L2,C2:c.C2})
 let doc=circuitTemplate(m,p,t,m===0?o.td:60),sim=boardCore().solve(doc),start=doc.duration-1000/p.f,sum=0
 for(let row of sim.rows)if(row[0]>start){sum+=(row[0]-start)*(m?row[1]:p.vo*row[5]);start=row[0]}
 let actual=sum*p.f/1000,target=m?(m===3?-o.vo:o.vo):o.power
 if(!Number.isFinite(actual))throw Error('输出值无效')
 a={actual,dev:100*Math.abs(actual/target-1)}
 }catch(err){a={err:err.message}}
 postMessage({r,a})
 }catch(err){postMessage({err:err.message})}
 }
 function run(){
 if(worker){clear();return}
 let b=parseBrief(box.value,eng.defaults),{o,errors,fields,tech}=b
 if(o){
 for(let [k,l,h,n] of [['vin',5,800,'输入 V'],['vo',1,800,'输出幅值 V'],['power',1,50000,'功率 W'],['range',0,40,'输入浮动 %'],['light',5,100,'最低负载 %'],['limit',.1,1000,'峰值 A'],['fmin',50,200,'频率下限 kHz'],['fmax',50,200,'频率上限 kHz'],['td',1,1000,'死区 ns']])if(!(o[k]>=l&&o[k]<=h))errors.push(n+' 超出求解范围 '+l+'～'+h+'。')
 if(!o.m)fields.push(['死区',o.td+' ns'],['要求 ZVS',o.zvs?'是':'否'])
 fields.push(['功率管',boardCore().types[tech][0]],['峰值上限',o.limit+' A'],['输入浮动','±'+o.range+'%'],['最低负载',o.light+'%'])
 }
 out.innerHTML='<article><h2></h2><div class=pfields>'+fields.map(([k,v])=>'<span>'+k+' <strong>'+v+'</strong></span>').join('')+'</div><div id=pdetail></div><div id=pactions></div></article>'
 if(out.getBoundingClientRect().top>innerHeight*.58)out.scrollIntoView({block:'start'})
 function title(s,level=''){let h=out.querySelector('h2');h.className=level;h.textContent=s}
 function line(s,cls=''){if(!s)return;let p=document.createElement('p');p.className=cls;p.textContent=s;el('detail').append(p)}
 const action=(k,fn)=>btn(el('actions'),k,fn)
 function fail(msg){stop();title('请调整设计条件','warn');line(msg,'warn')}
 if(errors.length){title('先确认这些条件','warn');errors.forEach(s=>line(s,'warn'));if(b.fix&&errors.length===1)action('改用推荐拓扑',()=>put(b.fix));action('修改需求',()=>box.focus());return}
 line(b.rec);line(b.assume.join(' · '));b.warnings.forEach(s=>line(s,'warn'))
 title('正在搜索参数…');go.textContent='停止计算'
 let src='const PI=Math.PI,abs=Math.abs,DT={types:'+JSON.stringify(DT.types)+'};const fha='+fha.toString()+';const D=('+designEngine.toString()+')('+[dab,Lab.edge,fha,tank].map(x=>x.toString()).join(',')+');'+boardCore.toString()+';'+circuitTemplate.toString()+';onmessage='+solve.toString()
 let url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 try{
 worker=new Worker(url)
 worker.onerror=e=>fail(e.message)
 worker.onmessage=e=>{
 let {n,r,a,err}=e.data
 if(err)return fail(err)
 if(n!=null)return title(n>=98?'正在复核分立开关管电路…':'正在搜索参数　'+Math.round(n)+'%')
 stop()
 let z=r.best,x=z.rows[0],ok=!z.bad&&!a.err&&a.dev<=5
 title(z.bad?'未找到满足全部工况的方案':!ok?'设计初筛通过，开关电路还需复核':b.warnings.length?'已识别的电气条件通过，附加要求待核对':'方案初步合理 · 已通过两项检查',ok&&!b.warnings.length?'pass':'warn')
 line('设计检查　'+(r.tests-z.bad)+' / '+r.tests+' 个工况通过，最坏峰值 '+round(z.pk)+' A，上限 '+o.limit+' A。额定点电感 '+round(x.L)+' μH，频率 '+round(x.f)+' kHz。','strong')
 if(z.bad){let v=z.rows.find(x=>x.problem.length);line('例如输入 '+v.v+' V、负载 '+v.load+'% 时出现'+v.problem.join('、')+'。请在自动设计中调整频率范围、负载或器件参数后重算。','warn')}
 line(a.err?'开关仿真未完成 · '+a.err:'开关仿真　额定点末周期平均'+(o.m?'输出电压 ':'输出功率 ')+round(a.actual)+(o.m?' V':' W')+'，偏差 '+round(a.dev)+'%（初筛阈值 5%）。',a.err||a.dev>5?'warn':'strong')
 if(a.dev>5)line('建议先检查波形是否稳定，再核对导通压降、死区和调制参数。')
 line('仅检查以上识别项。通用器件模型与有限周期仿真不能验证实物温升、耐压、保护或安全性。')
 function open(edit){designer.accept(r,tech);if(edit&&o.m)document.getElementById('cdead').value=60;choose(7);if(edit)document.getElementById('aedit').click()}
 action('查看参数与波形',()=>open(false));if(!a.err)action('打开电路画布 →',()=>open(true))
 }
 worker.postMessage({o,t:tech,p:DT.profile(o.m)})
 }catch(e){fail(e.message)}finally{URL.revokeObjectURL(url)}
 }
 go.onclick=run;clear()
 const big=document.getElementById('cbig')
 function scale(v){document.body.classList.toggle('large',v);big.textContent=v?'标准字号':'大字模式';big.setAttribute('aria-pressed',String(v));window.dispatchEvent(new Event('resize'))}
 big.onclick=()=>{scale(!document.body.classList.contains('large'));try{localStorage.setItem('large10',big.getAttribute('aria-pressed'))}catch{}}
 try{if(localStorage.getItem('large10')==='true')scale(true)}catch{}
})()
