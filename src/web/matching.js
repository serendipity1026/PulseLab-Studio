el('wireBox42').insertAdjacentHTML('beforebegin',panel('任意网络 · 图匹配接线','<details id=x_graph43><summary>从网络描述生成电路，或为散件寻找兼容接法</summary>'+line(button('demoGraph43','填入双级滤波降压'),dataFile('fileGraph43','.json,.net,.txt,.cir'),button('openGraph43','读入参考工程或网络'),button('newGraph43','生成新电路',true),button('findGraph43','匹配现有散件'))+
'<textarea id=x_desc43 rows=8 style="width:100%"></textarea>'+note('每行写器件名、网络名、参数，以 0 为地。支持 V I R L C 的 SI 倍率、D、M（D G S）、W（栅与返回端，V、kHz、占空百分比）、T（四端与匝比）以及 .probe 正端 负端。仅接受这些简化语法。JSON 参考允许编号不同。')+line('<select id=x_options43></select>',button('applyGraph43','应用所选接法'),button('graphSave43','导出电路 JSON'))+div('explain43')+div('picture43')+'</details>'))
let graphPlan43=null
function resetGraph43(){graphPlan43=null;for(let k of ['options43','explain43','picture43'])el(k).replaceChildren()}
el('desc43').oninput=resetGraph43
btn('demoGraph43',()=>{
 resetGraph43();el('desc43').value='Vsrc in 0 24\nMmain in gate sw\nWdrv gate sw 12 100 45\nDfree 0 sw\nL1 sw mid 68u\nC1 mid 0 47u\nL2 mid out 22u\nC2 out 0 100u\nRload out 0 6\n.probe out 0'
})
btn('openGraph43',async()=>{let s=await fileText('fileGraph43');resetGraph43();el('desc43').value=s})
function graphSource43(source=val('desc43'),raw=false){
 let text=source.trim(),B=boardCore()
 if(text.startsWith('{')){let o=JSON.parse(text),d=o.circuit||o.d||o;B.network(d);return d}
 let d={parts:[],wires:[],probes:[],name:'V44 网络生成',duration:300,steps:6000},nets=new Map(),names=new Set(),probes=[],freq=0
 function scalar(v){
 let m=String(v).match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(meg|[kmunp])?$/i)
 if(!m)throw Error('数值格式错误 '+v)
 return +m[1]*({meg:1e6,k:1000,m:.001,u:1e-6,n:1e-9,p:1e-12}[m[2]?.toLowerCase()]||1)
 }
 function add(t,ns,values){
 let id=t+(1+d.parts.filter(p=>p.t===t).length)
 d.parts.push({t,id,x:100,y:100,r:0,v:B.defaults(t).map((v,i)=>values[i]??v)})
 ns.forEach((s,j)=>{if(!/^[a-z0-9_+.-]+$/i.test(s))throw Error('网络名无效');if(!nets.has(s))nets.set(s,[]);nets.get(s).push(id+'.'+j)})
 }
 for(let row of text.split('\n')){
 let s=row.trim().toLowerCase()
 if(!s||s[0]==='*'||s==='.end')continue
 let [name,...a]=s.split(/\s+/),t=name[0].toUpperCase()
 if(name==='.probe'&&a.length===2){probes.push(a);continue}
 if(names.has(name)||!['R','V','I','L','C','M','W','D','T'].includes(t)||a.length!==({M:3,W:5,D:2,T:5}[t]||3))throw Error('重复器件或不支持的语法 '+row.slice(0,65))
 names.add(name)
 if(names.size>399)throw Error('最多 399 个器件')
 if(t==='M')add('N',[a[0],a[2],a[1]],[])
 else if(t==='W'){freq=Math.max(freq,scalar(a[3]));add(t,a.slice(0,2),[scalar(a[2]),0,scalar(a[3]),scalar(a[4])])}
 else if(t==='T')add(t,a.slice(0,4),[scalar(a[4])])
 else add(t,a.slice(0,2),t==='D'?[]:[scalar(a[2])*('LC'.includes(t)?1e6:1)])
 }
 add('G',['0'],[])
 for(let [k,a] of nets){
 if(a.length<2)throw Error('网络 '+k+' 只有一个端子')
 for(let i=1;i<a.length;i++)d.wires.push({a:a[0],b:a[i],path:[]})
 }
 for(let [a,b] of probes){
 if(!nets.has(a)||!nets.has(b)||a===b)throw Error('探头网络错误')
 d.probes.push({mode:'V',at:nets.get(a)[0],ref:b==='0'?undefined:nets.get(b)[0]})
 }
 if(freq)d.duration=Math.min(300,20000/freq)
 B.network(d)
 let depth=new Map(),used=new Map(),q=d.parts.filter(p=>p.t==='V'||p.t==='I')
 q.forEach(p=>depth.set(p.id,0))
 for(let p of q)for(let [name,pins] of nets){
 if(name==='0'||!pins.some(s=>s.split('.')[0]===p.id))continue
 for(let s of pins){let id=s.split('.')[0];if(!depth.has(id)){depth.set(id,depth.get(p.id)+1);q.push(d.parts.find(t=>t.id===id))}}
 }
 for(let a of d.parts){
 let i=depth.get(a.id)??0,j=used.get(i)||0;used.set(i,j+1)
 a.x=140+220*(i+Math.floor(j/10)*12);a.y=130+190*(j%10);a.r=['V','R','C','W','D'].includes(a.t)?90:0
 }
 if(!raw)board.arrange35(d,false);B.network(d);return d
}
function match43(ref,src){
 let B=boardCore(),rn=B.network(ref).nodes,parts=src.parts
 if(parts.length!==ref.parts.length||parts.length>120)throw Error('匹配要求相同的元件数量，最多 120 件')
 let links=new Map(parts.map(x=>[x.id,[]])),matches=[],seen=new Set,assigned=new Map,used=new Set,visited=0,truncated=false
 for(let w of src.wires)for(let [u,v] of [[w.a,w.b],[w.b,w.a]]){
 let [a,k]=u.split('.'),[b,l]=v.split('.');links.get(a).push({k,b,l})
 }
 let sorted=[...parts].sort((a,b)=>links.get(b.id).length-links.get(a.id).length)
 let costs=new Map
 for(let a of sorted){
 let list=ref.parts.filter(b=>b.t===a.t).map(b=>{
 let val=a.v.reduce((s,v,i)=>s+Math.abs(v-b.v[i])/(1+Math.abs(v)+Math.abs(b.v[i])),0)
 return {b,c:val*8+Math.min(5,Math.hypot(a.x-b.x,a.y-b.y)/500)+(a.id===b.id?0:.15)}
 }).sort((u,v)=>u.c-v.c)
 if(!list.length)throw Error('缺少同类型参考器件 '+a.id)
 costs.set(a.id,list)
 }
 function dfs(i,score){
 if(++visited>60000||seen.size>=64){truncated=true;return}
 if(i===sorted.length){
 let nets=new Map()
 for(let [id,b] of assigned)for(let j=0;j<B.ports(b.t);j++){
 let n=rn[b.id+'.'+j];if(!nets.has(n))nets.set(n,[]);nets.get(n).push(id+'.'+j)
 }
 let signature=Array.from(nets.values(),a=>a.sort().join(' ')).sort().join('|')
 if(seen.has(signature))return
 seen.add(signature);matches.push({groups:signature.split('|').map((x,k)=>'N'+k+' '+x).join('\n'),score,map:Object.fromEntries(Array.from(assigned,([id,b])=>[b.id,id]))});return
 }
 let a=sorted[i]
 for(let {b,c} of costs.get(a.id)){
 if(truncated)return
 if(used.has(b.id)||links.get(a.id).some(w=>{let v=w.b===a.id?b:assigned.get(w.b);return v&&rn[b.id+'.'+w.k]!==rn[v.id+'.'+w.l]}))continue
 used.add(b.id);assigned.set(a.id,b);dfs(i+1,score+c);assigned.delete(a.id);used.delete(b.id)
 }
 }
 dfs(0,0)
 if(!matches.length)throw Error('无兼容映射或搜索预算耗尽，请增加连接约束')
 return {visited,truncated,items:matches.sort((a,b)=>a.score-b.score).slice(0,6)}
}
function showGraph43(){
 let p=graphPlan43,k=+el('options43').value
 if(!p||p.src&&p.src!==JSON.stringify(board.doc))throw Error('请重新生成候选')
 let item=p.items[k],d=p.ref
 if(p.src){
 let trial=joinPlan42(board.doc,11,item.groups);d=trial.d
 if(!board.doc.probes.length&&p.ref.probes.length)d.probes=p.ref.probes.map(x=>{
 let rename=s=>s?.replace(/^[^.]+/,m=>item.map[m])
 return {...x,at:rename(x.at),ref:rename(x.ref)}
 })
 boardCore().network(d)
 }
 el('explain43').textContent=(p.src?'搜索 '+p.visited+' 次，'+(p.truncated?'已达预算，':'')+'按参数与布局相似度排序。'+Object.entries(item.map).map(x=>x.join('→')).join(' '):'已生成 '+d.parts.length+' 个元件。')+' 请复核所有网络。'
 el('picture43').textContent=networkText42(d)
 return d
}
el('options43').onchange=()=>{try{showGraph43()}catch(e){notice(e.message,true)}}
for(let k of ['newGraph43','findGraph43'])btn(k,()=>{
 resetGraph43();let ref=graphSource43(),match=k==='findGraph43'
 graphPlan43={ref,src:match?JSON.stringify(board.doc):null,...(match?match43(ref,board.doc):{items:[{}]})}
 el('options43').replaceChildren(...graphPlan43.items.map((o,i)=>new Option(match?'接法 '+(i+1)+' · 差异 '+fmt(o.score):'生成图',i)))
 showGraph43()
})
btn('applyGraph43',()=>board.loadProject(showGraph43()))
btn('graphSave43',()=>save('Routed.json',showGraph43()))
