el('tuneBox42').insertAdjacentHTML('afterbegin',panel('约束接线 · 缺失节点搜索',line(button('example44','双级降压缺线示例'),button('from44','读入图匹配描述'),button('search44','枚举并仿真',true),button('graph44','送图匹配区'),button('match44','分配至画布散件'),button('json44','导出候选'))+fields35(['target44','目标电压 V',11,-5000,5000],['size44','枚举上限',512,1,10000,1],['runLimit44','试算上限',60,1,500,1],['duration44','时窗 μs',300,.1,10000],['steps44','积分步数',6000,200,20000,1])+
'<textarea id=x_rule44 style="width:100%" rows=10></textarea><select id=x_pick44></select>'+div('count44')+div('plan44')+div('chart44')+note('采用图匹配区简化语法。?a 表示未知节点，?a(in|out|0) 限定候选；重复的 ?a 是同一节点。可写 .different ?a ?b 排除短接。支持 .subckt 子模块与 X 实例。用首个电压探头的末段误差、纹波、峰值与漂移排序，不自动接通硬件。')))
let routes44
function expand44(text){
 let defs=new Map(),root=[],block=null
 for(let line of text.trim().toLowerCase().split(/\r?\n/)){
 let [op,...args]=line.trim().split(/\s+/)
 if(!op||op[0]==='*'||op==='.end')continue
 if(op==='.subckt'){
 if(block||args.length<2||defs.has(args[0]))throw Error('子模块定义错误')
 block={name:args.shift(),pins:args,rows:[]};defs.set(block.name,block)
 }else if(op==='.ends'){if(!block)throw Error('多余 .ends');block=null}
 else (block?block.rows:root).push([op,...args])
 }
 if(block)throw Error('缺少 .ends')
 let count=0,result=[],nodeSet=new Set(['0']),vars=new Map(),constraints=[]
 function flatten(rows,prefix,env,stack){
 let names=new Set()
 function node(s){
 if(!s)throw Error('引脚数量不正确')
 if(env.has(s))return env.get(s)
 if(s[0]==='?'){
 let m=s.match(/^\?(\w+)(?:\(([^()]*)\))?$/)
 if(!m)throw Error('未知端子格式错误 '+s)
 let key='?'+prefix+m[1],d=m[2]?.split('|').map(x=>{if(!/^[a-z0-9_+.-]+$/.test(x))throw Error('候选节点格式错误');return node(x)})
 if(!vars.has(key))vars.set(key,null)
 if(d){let old=vars.get(key);vars.set(key,old?old.filter(x=>d.includes(x)):[...new Set(d)])}
 return key
 }
 let n=s==='0'?'0':prefix+s
 if(!/^[a-z0-9_+.-]+$/.test(n))throw Error('非法节点 '+s)
 nodeSet.add(n);return n
 }
 for(let [name,...a] of rows){
 if(++count>1200)throw Error('展开超过预算')
 if(name==='.different'){if(a.length<2)throw Error('排除约束至少需要两个节点');constraints.push(a.map(node));continue}
 if(name==='.probe'){result.push([name,...a.map(node)]);continue}
 if(names.has(name))throw Error('器件重名 '+name);names.add(name)
 if(name[0]==='x'){
 let sub=defs.get(a.pop());if(!sub||a.length!==sub.pins.length||stack.includes(sub.name)||stack.length>10)throw Error('模块或端口错误 '+name)
 flatten(sub.rows,prefix+name+'_',new Map(sub.pins.map((s,i)=>[s,node(a[i])])),[...stack,sub.name]);continue
 }
 let k=name[0]==='m'?3:name[0]==='t'?4:2
 if(a.length<k)throw Error('缺少端子 '+name)
 result.push([name[0]+prefix+name.slice(1),...a.slice(0,k).map(node),...a.slice(k)])
 }
 }
 flatten(root,'',new Map(),[])
 if(vars.size>32)throw Error('最多同时搜索 32 个未知节点')
 let entries=Array.from(vars,([key,a])=>[key,a||[...nodeSet]]).sort((a,b)=>a[1].length-b[1].length)
 if(entries.some(x=>!x[1].length))throw Error('同名变量的取值域没有交集')
 return {entries,result,constraints}
}
function worker44(e){
 try{
 let {text,target,limit,sims,duration,steps}=e.data,{entries,result,constraints}=expand44(text),trials=0,solved=0,valid=0,errors=[],best=[],B=boardCore(),total=entries.reduce((n,x)=>n*x[1].length,1)
 function run(i){
 let rem=i,values=new Map
 for(let [name,list] of entries){values.set(name,list[rem%list.length]);rem=Math.floor(rem/list.length)}
 let replace=k=>values.get(k)??k
 if(constraints.some(a=>new Set(a.map(replace)).size!==a.length))return
 let lines=result.map(a=>a.map(replace))
 for(let [name,a,b,c] of lines)if(a===b||name[0]==='m'&&(c===a||c===b))return
 let wire=lines.map(a=>a.join(' ')).join('\n'),d=graphSource43(wire,true)
 if(!d.probes.length)throw Error('需要 .probe out 0')
 let network=B.network(d)
 for(let a of network.branches)if(B.power(a.t)){
 let g=network.nodes[a.id+'.2']
 if(!network.branches.some(b=>b!==a&&[b.u,b.b].includes(g)))throw Error('栅极悬空')
 }
 d.duration=duration;d.steps=steps
 solved++
 let r=B.solve(d),a=r.rows,L=a.length,s=0,lo=Infinity,hi=-Infinity,p=0,prev=0,m=0,n=0
 for(let j=0;j<L;j++){let x=a[j][1];p=Math.max(p,Math.abs(x));if(j>=.9*L){s+=x;n++;lo=Math.min(x,lo);hi=Math.max(x,hi)}else if(j>=.8*L){prev+=x;m++}}
 let avg=s/n,err=Math.abs(avg-target),pp=hi-lo,drift=Math.abs(avg-prev/m),score=err+.3*pp+.5*drift+.1*Math.max(0,p-1.2*Math.abs(target))
 if(!Number.isFinite(score))throw Error('波形异常')
 valid++
 let record={wire,avg,err,pp,drift,peak:p,score,values:Object.fromEntries(values),trace:a.filter((_,j)=>j%Math.ceil(L/1000)===0).map(x=>x.slice(0,2))}
 best.push(record);best.sort((a,b)=>a.score-b.score);best.length=Math.min(6,best.length)
 }
 for(;trials<Math.min(limit,total)&&solved<sims;trials++){
 if(!(trials%10))postMessage({progress:100*trials/Math.min(total,limit)})
 try{run(trials)}catch(e){if(errors.length<6&&!errors.includes(e.message))errors.push(e.message)}
 }
 postMessage({best,trials,total,solved,valid,errors,duration,steps,target})
 }catch(e){postMessage({err:String(e)})}
}
function invalidate44(){routes44=null;for(let k of ['pick44','count44','plan44','chart44'])el(k).replaceChildren()}
for(let k of ['rule44','target44','size44','runLimit44','duration44','steps44'])el(k).oninput=invalidate44
btn('example44',()=>{invalidate44();el('target44').value=11;el('duration44').value=2000;el('steps44').value=20000;el('rule44').value='Vsrc in 0 24\nMmain in gate ?sw(in|sw|0)\nWdrive gate ?sw 12 100 45\nDfree 0 ?d(in|sw|mid|out)\nLfirst sw mid 68u\nCfirst mid 0 47u\nXfilter ?tap(mid|sw|in) out output\nRload out 0 6\n.probe out 0\n.subckt output a b\nLseries a b 22u\nCend b 0 100u\n.ends'})
btn('from44',()=>{invalidate44();el('rule44').value=val('desc43')})
function routeKey44(){return ['rule44','target44','size44','runLimit44','duration44','steps44'].map(k=>val(k)).join(';')}
function chosen44(){
 let o=routes44?.best[+val('pick44')]
 if(!o)throw Error('请先搜索可行接法')
 return o
}
function preview44(){
 let o=chosen44()
 el('plan44').textContent=JSON.stringify(o.values)+'　均值 '+fmt(o.avg)+' V　与目标差 '+fmt(o.err)+' V　峰峰 '+fmt(o.pp)+' V　末窗漂移 '+fmt(o.drift)+' V'
 chart35('chart44',o.trace,['候选输出'],'μs')
}
el('pick44').onchange=preview44
btn('search44',async()=>{
 ensure();invalidate44()
 let [target,limit,sims,duration,steps]=nums35('target44 size44 runLimit44 duration44 steps44'),text=val('rule44'),key=routeKey44()
 let w=[boardCore,graphSource43,expand44].map(f=>f.toString()).join('\n')+';onmessage='+worker44.toString()
 let r=await work(w,{text,target,limit,sims,duration,steps},x=>notice('搜索 '+fmt(x.progress)+'%'),300000)
 if(routeKey44()!==key)throw Error('约束已修改')
 routes44=r
 el('count44').textContent='已查 '+r.trials+' / '+r.total+' 组，试算 '+r.solved+'，获得 '+r.valid+' 个有限波形。'+(r.total>r.trials?'未穷举。':'')+(!r.best.length?r.errors.join('；'):'')
 el('pick44').replaceChildren(...r.best.map((o,i)=>new Option('候选 '+(i+1)+' · 评分 '+fmt(o.score),i)))
 if(r.best.length)preview44()
 notice(r.best.length?'已排序，请复核接线与波形后再应用。':'没有可用候选，请检查约束。')
})
for(let k of ['graph44','match44'])btn(k,()=>{
 let o=chosen44()
 resetGraph43();el('desc43').value=o.wire;el('graph43').open=true
 el(k==='graph44'?'newGraph43':'findGraph43').click()
 if(k==='graph44'&&graphPlan43){graphPlan43.ref.duration=routes44.duration;graphPlan43.ref.steps=routes44.steps}el('graph43').scrollIntoView({block:'start'})
})
btn('json44',()=>{let o=chosen44(),d=graphSource43(o.wire);d.duration=routes44.duration;d.steps=routes44.steps;save('Routed44.json',d)})
