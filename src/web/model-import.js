let libs38=[],model38=[],hash38='',source38='',rec38=null
ext36(20,'厂商模型 · 本地明文库与引脚映射',line('<input type=file id=x_lib38 multiple accept=".lib,.mod,.inc,.cir,.sp,.txt,.sub,.dat">',button('parse38','读取并解析',true),button('example38','载入示例'),pick('dial38','输入格式',['PSpice 常用语法转换','保留 ngspice 语法']),field('temp38','温度 °C',25,-80,250))+
line('<select id=x_model38></select>',pick('dut38','测试夹具',['二极管 A K','N 沟道 D G S','并联基准 K A REF']),'<label>按模型声明顺序填写端子<input type=text id=x_map38 value="A K"></label>')+
fields35(['v38','测试电压 V',5,.01,1000],['r38','限流 Ω',1000,.01],['drive38','驱动 V',5,0,30],button('sim38','运行夹具与半步复核',true),button('inspect38','送 SPICE 编辑'),button('wave38','送示波器'),button('log38','导出本次记录'))+
div('status38')+div('metric38')+div('chart38')+line(button('ref38','读取画布器件'),'<select id=x_target38></select>',button('bind38','生成替换网表'))+
'<details><summary>转换结果与诊断</summary><textarea id=x_normal38 readonly></textarea><pre id=x_diag38></pre></details>',
'支持同批本地 .include / .lib 文件依赖，按文件名解析。常见 .MODEL 和 .SUBCKT 可接入，额外引脚可显式接 0。请按数据表核实顺序。画布替换只修改送往 SPICE 页的网表，不会修改原生或 GPU 模型。')
function current38(){let x=model38[+val('model38')];if(!x)throw Error('请先解析库');return x}
function parse38(){
 let mode=+val('dial38'),C=num('temp38'),map=new Map(),seen=new Set(),stack=new Set(),sub=[],notes=[]
 for(let [file,s] of libs38){
 let k=file.toLowerCase();if(map.has(k))throw Error('文件名重复 '+k);map.set(k,s.replace(/^\uFEFF/,''))
 }
 function expand(k){
 if(stack.has(k))throw Error('循环引用 '+k)
 if(seen.has(k))return ''
 if(!map.has(k))throw Error('同批补选依赖文件 '+k)
 seen.add(k);stack.add(k)
 let out=map.get(k).split(/\r?\n/).map(s=>{
 if(/^\s*\*/.test(s))return ''
 if(/^\s*\.(?:include|inc|lib)\s/i.test(s)){
 let m=s.trim().match(/^\.\w+\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*$/)
 if(!m)throw Error('请用库分区栏选择 .lib 名称，跨文件引用请单独展开')
 return expand((m[1]||m[2]||m[3]).split(/[\\/]/).pop().toLowerCase())
 }
 return s
 }).join('\n');stack.delete(k);return out
 }
 let src=Array.from(map.keys(),expand).join('\n').replace(/\r/g,'').replace(/^\s*\.end\s*$/gim,'').replace(/\n[ \t]*\+/g,' ').replace(/;[^\n]*/g,'')
 if(/[^\x09\x0a\x20-\x7e]|\x60|^\s*\.(?!model\b|subckt\b|ends\b|param\b|func\b|global\b|if\b|else\b|endif\b|elseif\b)/im.test(src)||/encrypted|pragma\s+protect/i.test(src))throw Error('仅支持明文模型库，请去除加密段、外部指令、非英文标识或仿真命令')
 if(!mode){
 let n=0
 src=src.replace(/\bTC\s*=\s*([^,\s]+)\s*,\s*(\S+)/gi,'TC1=$1 TC2=$2').replace(/\bIF\s*\(/gi,()=>{n++;return 'ternary_fcn('}).replace(/(VALUE)\s*\{/gi,'$1={').replace(/(\d)VDC\b/gi,'$1').replace(/(\d)ADC\b/gi,'$1').replace(/(\.model\s+\S+\s+)RES\b/gi,'$1R').replace(/^([Rr]\S*\s+\S+\s+\S+\s+)([a-z_]\S*)\s+([+-]?\d\S*)\s*$/gm,'$1$3 $2')
 src=src.split('\n').map(line=>/^\s*\.model\b/i.test(line)?line.replace(/\bTEMP\b(?!\s*=)/gi,'('+C+')').replace(/\{[^{}]*\{.*$/g,t=>{let depth=0;return t.replace(/[{}]/g,c=>c==='{'?depth++?'(':'{':--depth?')':'}') }):line).join('\n')
 notes.push('IF 转换 '+n+' 处，模型表达式 TEMP 固定为 '+C+' °C。')
 }
 let level=0,ids=new Set()
 for(let s of src.split('\n')){
 let x=s.trim().split(/\s+/),kind=x[0].toLowerCase()
 if(kind==='.ends'){level--;if(level<0)throw Error('多余 .ends');continue}
 if(kind!=='.subckt'&&kind!=='.model')continue
 if(!level){
 let name=x[1];if(!name||!/^[\w.+:-]+$/.test(name))throw Error('无效模型名称')
 let id=kind+name.toLowerCase();if(ids.has(id))throw Error('重复定义 '+name);ids.add(id)
 let pins=[],type=(x[2]||'').split('(')[0].toUpperCase()
 if(kind==='.subckt'){for(let p of x.slice(2)){if(/=|^params?:/i.test(p))break;pins.push(p)}type='X'}
 else if(type==='D')pins=['A','K'];else if(type==='NMOS'||type==='PMOS')pins=['D','G','S','B'];else if(type==='VDMOS')pins=['D','G','S'];else continue
 sub.push({name,pins,type})
 }
 if(kind==='.subckt')level++
 }
 if(level||!sub.length)throw Error('未找到完整的子电路、二极管或 MOS 模型')
 source38=src;model38=sub;el('normal38').value=src;el('model38').replaceChildren(...sub.map((o,i)=>new Option(o.name+' · '+o.type,i)))
 el('diag38').textContent=notes.join('\n');defaults38()
}
function defaults38(){
 let o=current38(),k=o.pins.length===2?0:/431/.test(o.name)?2:1;el('dut38').value=k;pin38()
 el('status38').textContent='声明引脚　'+o.pins.join(' → ')+'　·　映射为建议值，请核实。'
}
function pin38(){let o=current38();el('map38').value=['A K',o.pins.length===4?'D G S S':'D G S','K A REF'][+val('dut38')]}
el('dut38').onchange=pin38;el('model38').onchange=defaults38
async function load38(files){
 model38=[];source38='';el('model38').replaceChildren();el('normal38').value='';el('status38').replaceChildren()
 libs38=selectCorner37(files)
 hash38=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(libs38)))),v=>v.toString(16).padStart(2,'0')).join('')
 parse38();notice('已解析 '+model38.length+' 个入口 · '+hash38.slice(0,14))
}
btn('parse38',async()=>{let f=[...el('lib38').files];if(!f.length||f.reduce((s,x)=>s+x.size,0)>2800000)throw Error('选择同批总计 2.8 MB 以内的模型和依赖');return load38(await Promise.all(f.map(async x=>[x.name,await x.text()])))})
btn('example38',()=>load38([['sample.lib','.subckt LabDiode A K\nD1 A K Dlab\n.model Dlab D(Is=1p Rs=.02 Cjo=5p)\n.ends LabDiode']]))
function deck38(target){
 let name=val('model38'),pins=val('map38'),kind=val('dut38')
 parse38();el('model38').value=name;el('map38').value=pins;el('dut38').value=kind
 let o=current38(),k=+kind,[V,R,G]=nums35('v38 r38 drive38'),map=[{A:'out',K:'0'},{D:'out',G:'gate',S:'0'},{K:'out',A:'0',REF:'out'}][k]
 let s=['PulseLab model test','Vtest in 0 PWL(0 0 5u '+V+' 20u '+V+')','Rlimit in out '+R,...(k===1?['Vgate gate 0 PWL(0 0 10u '+G+' 20u '+G+')']:[]),'.options reltol=1e-5 vntol=1e-8 bypass=0',k===2?'.tran 50n 300u 0 50n':'.tran 20n 20u 0 20n']
 if(target){
 let d=structuredClone(board.doc),a=d.parts.find(p=>p.id===target)
 if(!a||k===2||B35.power(a.t)!==!!k)throw Error('请选择匹配的画布器件')
 let {nodes}=B35.network(d),p=i=>String(1+nodes[a.id+'.'+i])
 map=k?{D:p(0),S:p(1),G:p(2)}:{A:p(0),K:p(1)}
 s=convert(d).split('\n').filter(x=>!new RegExp('^(?:S|D|Co|Cg)'+target+' |^\\.model (?:sw|md)'+target+' |^\\.end$','i').test(x))
 }
 let order=pins.trim().toUpperCase().split(/[ ,，]+/)
 if(order.length!==o.pins.length||order.some(a=>a!=='0'&&!Object.hasOwn(map,a))||Object.keys(map).some(x=>!order.includes(x)))throw Error('请按模型引脚顺序完整映射 '+Object.keys(map).join(' '))
 if(o.type==='PMOS'&&!target)throw Error('P 沟道请绑定到正确偏置的画布器件')
 s.push((o.type==='D'?'D':o.type==='X'?'X':'M')+'DUT '+order.map(a=>a==='0'?a:map[a]).join(' ')+' '+o.name,'.temp '+num('temp38'),source38,'.end')
 return s.join('\n')+'\n'
}
btn('sim38',async()=>{
 ensure();let src=deck38(),runs=[];rec38=null;el('chart38').replaceChildren();el('metric38').replaceChildren()
 for(let deck of [src,halve(src)]){
 notice('夹具仿真 '+(runs.length+1)+' / 2')
 let a=await singleNg(deck),v=a.data.find(x=>x.name==='v(out)'),i=a.data.find(x=>x.name==='i(vtest)')
 if(!v||!i||a.data[0].values.at(-1)<19.99e-6)throw Error('夹具向量不完整')
 let rows=Array.from(a.data[0].values,(t,j)=>[t*1e6,v.values[j],-1000*i.values[j]])
 runs.push({rows,log:a.log})
 }
 let r=runs[1].rows,e=Math.abs(r.at(-1)[1]-runs[0].rows.at(-1)[1])
 rec38={src,runs,hash38,files:libs38.map(x=>x[0])};metric35('metric38',{'末端 V':fmt(r.at(-1)[1]),'输入 mA':fmt(r.at(-1)[2]),'半步差 V':fmt(e),'采样点':r.length})
 chart35('chart38',r,['端电压 V','输入 mA'],'μs');el('diag38').textContent+='\n'+JSON.stringify(runs.map(x=>x.log));notice('夹具运行结束，请核对工作点与日志警告。')
})
function send38(target){let net=deck38(target);if((val("models").trim()||val("net")!==rc)&&!confirm("将覆盖 SPICE 编辑区。请先导出需要保留的网表，是否继续？"))return;el('models').value='';modelList();setNet(net,target?structuredClone(board.doc):null);show(0)}
btn('inspect38',()=>send38());btn('wave38',()=>{if(!rec38)throw Error('请先运行夹具');pass35(rec38.runs[1].rows,['端电压 V','电流 mA'],'模型夹具')})
btn('log38',()=>{if(!rec38)throw Error('请先运行夹具');save('Model-test.json',rec38)})
btn('ref38',()=>el('target38').replaceChildren(...board.doc.parts.filter(x=>B35.power(x.t)||['D','F','Y','Z'].includes(x.t)).map(a=>new Option(a.id,a.id))))
btn('bind38',()=>{if(!val('target38'))throw Error('请先读取画布器件');send38(val('target38'))})
el('page20').oninput=()=>{rec38=null;el('metric38').replaceChildren();el('chart38').replaceChildren()}



let bindings38=new Map(),drawing38=''
el('page20').insertAdjacentHTML('beforeend',panel('同一画布 · 多器件绑定',line(button('assign38','记录当前器件与模型'),button('batch38','生成整套网表',true),button('remove38','移除当前器件'),button('clear38','清除绑定'),button('backup38','保存映射清单'),dataFile('bindings38','.json'),button('restore38','读取清单'))+div('summary38')+note('将需要的模型与依赖一次选入，逐个选择入口、填写引脚、选择画布器件并记录。映射清单不含厂商库内容。再次使用时，按原顺序选择同一批文件，并打开相同画布。')))
function summary38(){
 el('summary38').innerHTML=table(['位号','库入口','映射','文件批次'],Array.from(bindings38.values(),x=>[x.id,x.name,x.pins,x.hash.slice(0,12)]))
}
function fingerprint38(){return JSON.stringify(board.doc.parts.map(x=>[x.id,x.t]))}
btn('assign38',()=>{
 let id=val('target38');if(!id)throw Error('请先读取画布器件')
 if(bindings38.size&&drawing38!==fingerprint38())throw Error('画布器件已变更，请清除旧绑定')
 deck38(id);drawing38=fingerprint38();bindings38.set(id,{id,name:current38().name,pins:val('map38'),kind:val('dut38'),hash:hash38});summary38()
})
btn('remove38',()=>{bindings38.delete(val('target38'));summary38()})
btn('clear38',()=>{bindings38.clear();summary38()})
btn('backup38',()=>save('Mapping.json',{drawing38,bindings:[...bindings38.values()]}))
btn('restore38',async()=>{
 let obj=JSON.parse(await fileText('bindings38'))
 if(obj.drawing38!==fingerprint38()||!Array.isArray(obj.bindings)||obj.bindings.length>100||obj.bindings.some(x=>!board.doc.parts.some(a=>a.id===x.id)||x.hash!==hash38||!['0','1'].includes(x.kind)||typeof x.pins!=='string'||!model38.some(o=>o.name===x.name)))throw Error('文件批次、画布或映射不一致')
 drawing38=obj.drawing38;bindings38=new Map(obj.bindings.map(x=>[x.id,x]));summary38()
})
btn('batch38',()=>{
 if(!bindings38.size||drawing38!==fingerprint38())throw Error('先记录当前画布映射')
 let d=structuredClone(board.doc),lines=convert(d).split('\n').filter(x=>x!=='.end'),keys=['model38','map38','dut38'],old=keys.map(val)
 try{for(let {id,name,pins,kind,hash} of bindings38.values()){
 if(hash!==hash38)throw Error('请重新选择相同批次的模型文件')
 el('model38').value=model38.findIndex(x=>x.name===name);el('map38').value=pins;el('dut38').value=kind
 let u=deck38(id).split('\n').find(x=>/^[XMD]DUT /.test(x))
 if(!u)throw Error('器件转换失败 '+id)
 lines=lines.filter(x=>!['S','D','Co','Cg','.model sw','.model md'].some(prefix=>x.startsWith(prefix+id+' ')))
 lines.push(u.replace('DUT ','DUT_'+id+' '))
 }}finally{keys.forEach((k,j)=>el(k).value=old[j])}
 if((val('models').trim()||val('net')!==rc)&&!confirm('将替换 SPICE 页网表，继续吗？'))return
 lines.push('.temp '+num('temp38'),source38,'.end');el('models').value='';modelList();setNet(lines.join('\n'),d);show(0)
})


function selectCorner37(files){
 let corner=val('corner37').trim().toLowerCase(),used=false,found=new Set()
 let filesOut=files.map(([k,s])=>{
 if(!/^\s*\.endl\b/im.test(s))return [k,s]
 let now='',out=[]
 for(let line of s.split(/\r?\n/)){
 let m=line.match(/^\s*\.lib\s+([\w+.-]+)\s*(?:;.*)?$/i)
 if(m&& !/\.(lib|inc|mod|cir)$/i.test(m[1])){
 if(now)throw Error('无法展开嵌套分区')
 now=m[1].toLowerCase();found.add(now);if(now===corner)used=true;continue
 }
 if(/^\s*\.endl\b/i.test(line)){if(!now)throw Error('分区未匹配');now='';continue}
 if(!now||now===corner)out.push(line)
 }
 if(now)throw Error('模型分区未结束')
 return [k,out.join('\n')]
 })
 if(found.size&&!used)throw Error('请在库分区填写一个名称并重新解析，可用 '+[...found].join(' / '))
 return filesOut
}
el('parse38').insertAdjacentHTML('beforebegin','<label>库分区<input type=text id=x_corner37 placeholder="如 TT 或 SS，普通库留空"></label>')
el('corner37').oninput=()=>{model38=[];el('model38').replaceChildren();rec38=null;el('status38').textContent='请重新解析'}
