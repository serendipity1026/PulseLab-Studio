const shaderLarge37=__LARGE_SHADER__;const shader36=__NETWORK_SHADER__;
const ext36=(i,title,ui,help)=>render(i,panel(title,ui+note(help)))
const kinds36={V:1,T:2,P:3,A:4,R:5,C:6,L:7,CE:8,W:9,N:10,U:10,B:10,H:11,Q:12,D:13,F:13,Y:13,Z:14,X:15,I:16,S:17,K:18,M:19,E:20,O:21,BN:22,BP:23,SCR:24,TRI:25}
ext36(23,'WebGPU 瞬态 · 直接读取电路网络',fields35(pick('src36','来源',['当前画布',...topNames,'RC 梯形规模测试','导入的独立工程']),['lanes36','工况数',5,1,512,1],['range36','输入波动 ±%',10,0,50],['depthGPU','梯形节数',96,2,190,1],['steps36','观察步数',400,40,30000,1],button('run36','GPU 求解',true),button('suite36','跑八种拓扑'),button('cpu36','原生 CPU'))+line(dataFile('fileGPU','.json'),button('readGPU','直接导入电路'),button('checkGPU','检查规模'),button('saveGPU','导出测试电路'))+div('sizeGPU')+div('msg36')+line('<select id=x_case36></select>',button('scope36','全部探头送示波器'),button('export36','导出数值包'))+div('view36')+div('grid36')+div('report36'),'每个并行工况从相同初态出发，仅改变首个直流源，按原步长截取开头一段。默认短窗用于核对瞬态，不表示稳态。单精度改进节点分析，功率管和二极管关断电导 1 μS，微小漏电请用 CPU 复核，动态矩阵最高 192 阶、384 支路，512 工况分批。开关状态反复切换时判定容差从 2 μV 放宽至 0.2 mV。厂商宏模型请用对应的 CPU 求解器。')
function doc36(m){
 if(m===8)return ladder37();if(m===9){if(!external37)throw Error('请先导入独立电路');return structuredClone(external37)}if(m<0)return structuredClone(board.doc)
 let p=structuredClone(DT.profile(m))
 if(m>0&&m<6)p.vo=(m===1||m===5)?p.vin*.4/p.n:m===2?p.vin/.6:p.vin*.4/.6/p.n
 return circuitTemplate(m,p,'N',60)
}
let busy36=false,gpuPack36,device36,pipeline36,halt36=false
async function ready36(){
 if(pipeline36)return
 let a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
 if(!a)throw Error('WebGPU 不可用，可手动选择原生 CPU')
 let d=await a.requestDevice(),m=d.createShaderModule({code:shader36}),issues=(await m.getCompilationInfo()).messages.filter(x=>x.type==='error')
 if(issues.length)throw Error(issues.map(x=>x.lineNum+' '+x.message).slice(0,4).join(' / '))
 pipeline36=await d.createComputePipelineAsync({layout:'auto',compute:{module:m,entryPoint:'main'}});device36=d
 d.lost.then(()=>{if(device36===d)pipeline36=device36=null})
}
function timeline36(d,branches){
 let dt=d.duration/d.steps,clocks=branches.map(({t,v})=>{
 if(!['P','W','S'].includes(t))return null
 let k=t==='S'?0:2,T=1000/v[k],blank=t==='W'?v[5]*.001/T:0,duty=v[k+1]/100-blank,delay=v[k+2]/360+blank
 if(dt>T*.05000001||duty<=0)throw Error('驱动脉宽或步数无效')
 return {T,duty,delay}
 }),times=[],list=[],t=0
 for(let i=1;i<=d.steps;i++){
 let end=i*dt,eps=dt*1e-7
 while(t<end-eps){
 let b=end
 for(let a of clocks)if(a){let k=Math.floor((t+eps)/a.T-a.delay);for(let u of [a.duty,1]){let v=(k+a.delay+u)*a.T;if(v>t+eps&&v<b-eps)b=v}}
 if(times.length>50000)throw Error('事件过多')
 list.push(b-t,b,...clocks.map(a=>{if(!a)return 0;let z=(b+t)/2/a.T-a.delay;return +(z-Math.floor(z)<a.duty)}));times.push(b);t=b
 }
 t=end
 }
 return {times,list}
}
async function gpu36(d,ratios){
 let {branches:b,size:n,nodes}=B35.network(d),count=b.length,np=d.probes.length,L=ratios.length
 if(n>192||count>384||!np)throw Error('请检查探头及网络规模')
 if(L*d.steps*np>4500000)throw Error("请减小工况、步数或探头数");let src=b.find(o=>o.t==='V'),pos=k=>(k??-1)+1
 if(!src&&L>1)throw Error('没有可扫描的直流电压源')
 let {times,list}=timeline36(d,b),N=times.length,large=n>32,chunk=large?(n>100?1:3):12,F=count*10+2,state=new Float32Array(F*L),data=[L,n,count,N,np,chunk,0,0]
 b.forEach(({t,v,u,b,w,y,row,id},i)=>{
 if(!kinds36[t])throw Error(id+' 尚未支持 GPU')
 data.push(kinds36[t],pos(u),pos(b),pos(w),pos(y),pos(row),...Array.from({length:9},(_,j)=>v[j]??0),+(id===src?.id))
 for(let j=0;j<L;j++)state[j*F+2+i*10]=['C','L','CE'].includes(t)?v[1]:0
 })
 for(let p of d.probes)data.push(...(p.mode==='V'?[0,pos(nodes[p.at]),pos(nodes[p.ref])]:[1,b.findIndex(x=>x.id===p.at),0]))
 let input=new Float32Array(data.length+L+list.length);input.set(data);input.set(ratios,data.length);input.set(list,data.length+L)
 await ready36();let pipe=large?await large37():pipeline36;let batch=large?chunk*4:144
 let dev=device36,arr=[],bytes=4*L*N*np
 function buf(size,usage,x){let o=dev.createBuffer({size,usage});arr.push(o);if(x)dev.queue.writeBuffer(o,0,x);return o}
 try{
 let ib=buf(input.byteLength,136,input),ob=buf(bytes,132),sb=buf(state.byteLength,140,state),read=buf(bytes+state.byteLength,9)
 let buffers=[ib,ob,sb];if(large)buffers.push(buf(L*(n+1)**2*4,128));let group=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))})
 for(let a=0;a<N;a+=batch){
 if(halt36)throw Error('已停止')
 let cmd=dev.createCommandEncoder(),pass=cmd.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,group)
 for(let j=a;j<Math.min(a+batch,N);j+=chunk)pass.dispatchWorkgroups(Math.ceil(L/16))
 pass.end();dev.queue.submit([cmd.finish()]);await dev.queue.onSubmittedWorkDone()
 }
 let cmd=dev.createCommandEncoder();cmd.copyBufferToBuffer(ob,0,read,0,bytes);cmd.copyBufferToBuffer(sb,0,read,bytes,state.byteLength);dev.queue.submit([cmd.finish()]);await read.mapAsync(1)
 let raw=new Float32Array(read.getMappedRange().slice(0));read.unmap()
 return ratios.map((ratio,j)=>{
 let k=bytes/4+j*F
 if(raw[k]!==N)return {ratio,error:['未完成','矩阵奇异或数值越界','开关状态未收敛'][raw[k+1]]||'GPU 异常'}
 let rows=times.map((t,i)=>{let z=(j*N+i)*np;return [t,...raw.subarray(z,z+np)]})
 if(rows.some(r=>r.some(x=>!isFinite(x))))return {ratio,error:'输出异常'}
 return {ratio,rows}
 })
 }finally{arr.forEach(x=>x.destroy())}
}
function native36(d,ratio){
 let v=d.parts.find(a=>a.t==='V'),prev=v?.v[0]
 try{if(v)v.v[0]*=ratio;return {ratio,rows:B35.solve(d).rows}}catch(e){return {ratio,error:e.message}}finally{if(v)v.v[0]=prev}
}
async function run36(m,cpu,suite){
 let d=doc36(m),steps=Math.min(num('steps36'),d.steps);d.duration*=steps/d.steps;d.steps=steps
 showSize37(d);let n=num('lanes36'),h=num('range36')/100,ratios=Array.from({length:n},(_,j)=>j===0?1:1+h*(n===2?1:2*(j-1)/(n-2)-1))
 if(!h||!d.parts.some(x=>x.t==='V'))ratios=[1]
 if(steps*ratios.length*d.probes.length>4500000)throw Error('请减少工况、步数或探头数');let t=performance.now(),results=cpu?ratios.map(x=>native36(d,x)):await grouped37(d,ratios),elapsed=performance.now()-t
 let ref=cpu?null:native36(d,1),base=results[0],error=base.error||ref?.error,checks=[]
 if(!cpu&&!error){
 if(ref.rows.length!==base.rows.length)error='事件数量不一致'
 else checks=d.probes.map((p,k)=>{let e=0,s=0;ref.rows.forEach((r,i)=>{s+=r[k+1]**2;e+=(r[k+1]-base.rows[i][k+1])**2});return 100*Math.sqrt(e/Math.max(1e-12,s))})
 }
 let comparisons=[];if(!cpu&&suite)for(let j=1;j<results.length;j++){let x=results[j],q=native36(d,x.ratio);if(!x.rows||!q.rows||x.rows.length!==q.rows.length){error=error||q.error||x.error||'采样不匹配';continue}for(let k=1;k<=d.probes.length;k++){let e=0,s=0;q.rows.forEach((r,i)=>{s+=r[k]**2;e+=(r[k]-x.rows[i][k])**2});comparisons.push(100*Math.sqrt(e/Math.max(1e-12,s)))}}let peak=checks.length?Math.max(...checks,...comparisons):NaN
 gpuPack36={name:d.name,d,results,checks,ref,elapsed,engine:cpu?'CPU':'WebGPU'}
 if(!suite){
 el('case36').replaceChildren(...results.map((r,i)=>new Option('输入 × '+fmt(r.ratio),i)))
 metric35('msg36',{'引擎':gpuPack36.engine,'含初始化 ms':fmt(elapsed),'完成':results.filter(x=>x.rows).length+' / '+results.length,'标称最大相对 RMS 差':fmt(peak)+'%','复核':error|| (cpu?'仅 CPU':peak>2?'偏差较大':'低于 2%')})
 el('grid36').innerHTML=table(['倍率','首探头 RMS','末值','状态'],results.map(r=>[fmt(r.ratio),r.rows?fmt(stats(r.rows).rms):'—',fmt(r.rows?.at(-1)[1]),r.error||'完成']))+note('标称逐通道相对 RMS 差 %　'+checks.map(x=>fmt(x)).join(' / '))
 plot36()
 }
 return [d.name,results.filter(x=>x.rows).length+'/'+results.length,base.rows?.length||0,fmt(peak),error||(peak>2?'偏差较大':results.some(x=>x.error)?'部分失败':'完成')]
}
function selected36(){let x=gpuPack36?.results?.[+val('case36')];if(!x?.rows)throw Error(x?.error||'请先运行单项求解');return x}
function plot36(){el('view36').replaceChildren();let x=selected36();draw('view36',[{name:gpuPack36.engine,points:x.rows},...(x.ratio===1&&gpuPack36.ref?.rows?[{name:'CPU',points:gpuPack36.ref.rows}]:[])],'μs · 第一探头')}
el('case36').onchange=()=>{try{plot36()}catch(e){notice(e.message,true)}}
btn('scope36',()=>pass35(selected36().rows,gpuPack36.d.probes.map(x=>x.mode+' '+x.at),gpuPack36.name))
btn('export36',()=>{if(!gpuPack36)throw Error('请先计算');save('Transient.json',gpuPack36)})
async function job36(cpu,suite){
 ensure();if(busy36)throw Error('上一批计算正在退出');busy36=true;halt36=false;let cancel36=()=>halt36=true;task=cancel36;el('cancel').hidden=false;let r=[]
 el('report36').replaceChildren();gpuPack36=null
 for(let k of ['view36','msg36','grid36','case36'])el(k).replaceChildren()
 try{
 if(!suite){notice('正在求解…');await run36(+val('src36')-1,cpu,false)}
 else{
 for(let i=0;i<8&&!halt36;i++){
 notice(topNames[i]+' · '+(i+1)+'/8')
 try{r.push(await run36(i,false,true))}catch(e){r.push([topNames[i],0,0,'—',e.message])}
 el('report36').innerHTML=table(['拓扑','完成','时间点','全工况最大差 %','状态'],r)
 }
 gpuPack36={suite:r}
 }
 notice(halt36?'已停止':'计算结束，请核对误差与失败项')
 }finally{busy36=false;if(task===cancel36){task=null;el('cancel').hidden=true}}
}
btn('run36',()=>job36(false,false));btn('cpu36',()=>job36(true,false));btn('suite36',()=>job36(false,true))



let bigPipeline37,external37
async function large37(){
 if(!bigPipeline37){
 let d=device36,m=d.createShaderModule({code:shaderLarge37}),issues=(await m.getCompilationInfo()).messages.filter(x=>x.type==='error')
 if(issues.length)throw Error(issues[0].message)
 bigPipeline37=await d.createComputePipelineAsync({layout:'auto',compute:{module:m,entryPoint:'main'}})
 d.lost.then(()=>bigPipeline37=null)
 }
 return bigPipeline37
}
function ladder37(){
 const n=num('depthGPU'),d={name:'RC '+n+' 级',parts:[],wires:[],probes:[],duration:80,steps:400}
 function add(t,i,v,x,y){let id=t+i;d.parts.push({t,id,v,x,y,r:0});return id}
 function wire(a,b){d.wires.push({a,b,path:[]})}
 add('V',1,[5],0,0);add('G',1,[],0,140);wire('V1.1','G1.0')
 for(let i=1;i<=n;i++){
 let x=i*120;add('R',i,[1],x,0);add('C',i,[.001,0],x,120)
 wire(i===1?'V1.0':'C'+(i-1)+'.0','R'+i+'.0');wire('R'+i+'.1','C'+i+'.0');wire('C'+i+'.1','G1.0')
 }
 for(let i=1;i<=3;i++){add('R',n+i,[3000],120*n+140,120*i);wire('C'+n+'.0','R'+(n+i)+'.0');wire('R'+(n+i)+'.1','G1.0')}
 d.probes=[{mode:'V',at:'C'+n+'.0'},{mode:'V',at:'C'+Math.ceil(n/2)+'.0'},{mode:'I',at:'V1'}]
 return d
}
function showSize37(d){
 let {size,branches}=B35.network(d)
 metric35('sizeGPU',{'矩阵阶数':size,'支路':branches.length,'探头':d.probes.length,'矩阵存储':size>32?'分批显存':'线程私有'})
}
async function grouped37(d,ratios){
 let {size}=B35.network(d),res=[],cap=size>100?16:size>32?32:128
 for(let i=0;i<ratios.length;i+=cap){
 if(halt36)throw Error('已停止')
 notice(d.name+' · '+(i+1)+'–'+Math.min(i+cap,ratios.length)+' / '+ratios.length)
 res.push(...await gpu36(d,ratios.slice(i,i+cap)))
 }
 return res
}
btn('readGPU',async()=>{let x=JSON.parse(await fileText('fileGPU')),d=x.circuit||x.d||x;showSize37(d);external37=d;el('src36').value=10})
btn('checkGPU',()=>showSize37(doc36(+val('src36')-1)))
btn('saveGPU',()=>save('Network.json',{format:'PulseLab-Circuit-1',circuit:doc36(+val('src36')-1)}))
