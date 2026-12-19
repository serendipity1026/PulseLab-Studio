el('page24').insertAdjacentHTML('afterbegin',panel('长时微磁学 · WebGPU','<details id=x_long43><summary>开放边界 FFT · 长时间积分与断点恢复</summary>'+fields35(button('mega43','百万格短测'),button('million44','百万格长程'),pick('algo44','FFT',['分块加速','原始算法']),button('film43','薄膜长程示例'),['longN43','本段总步数',1000,1,100000000,1],['batch43','每批步数',50,1,5000,1],['saveEvery43','每几批存盘',5,1,1000,1],button('run43','启动 GPU',true),button('pause43','保存并暂停'),button('continue43','从断点续算'),button('extend43','从当前末态追加'),button('down43','导出当前状态'))+div('progress43')+div('longMetric43')+div('longCurve43')+note('读取下方 LLG 的网格、材料、时间步、初态与外场。每批显示一次均值，分槽在本机自动保存。续算保留原目标，追加使用当前步数。断点为本机工作副本，请先导出要保留的结果。')+'</details>'))
let gpuJob43,pauseFlag43=false
const gridIds43='nxSpin nySpin nzSpin dxSpin msSpin asSpin kuSpin alphaSpin dtSpin stepsSpin'
for(let [k,n] of [['nxSpin',1024],['nySpin',1024],['nzSpin',256]])el(k).max=n
for(let [id,cfg] of [['mega43',[512,512,4,2,1]],['million44',[1024,1024,1,4096,4]],['film43',[64,64,1,10000,100]]])btn(id,()=>{
 let [nx,ny,nz,total,batch]=cfg
 for(let [k,v] of Object.entries({nxSpin:nx,nySpin:ny,nzSpin:nz,longN43:total,batch43:batch,seedSpin:2,saveEvery43:5,dtSpin:.05}))el(k).value=v
})
function store43(record){return disk44(record,record?.slot||slot44())}
function unusedStore43(record){
 return new Promise((yes,no)=>{
 let db=indexedDB.open('PulseLabSpin44',1)
 db.onupgradeneeded=()=>db.result.createObjectStore('snap')
 db.onerror=()=>no(db.error)
 db.onsuccess=()=>{
 let base=db.result,tx=base.transaction('snap',record?'readwrite':'readonly'),s=tx.objectStore('snap'),r=record?s.put(record,'latest'):s.get('latest')
 tx.oncomplete=()=>{base.close();yes(r.result)}
 tx.onabort=()=>{base.close();no(tx.error)}
 }
 })
}
async function gpuLLG43(job){
 let {cfg,driver,seed}=job,[nx,ny,nz,d,ms,A,K,alpha,dt]=cfg,N=nx*ny*nz,size=n=>2**Math.ceil(Math.log2(2*n-1)),X=size(nx),Y=size(ny),Z=size(nz),M=X*Y*Z
 if(N>1048576||M>8388608)throw Error('网格或零填充超出 GPU 预算，请采用二次幂尺寸')
 let adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
 if(!adapter)throw Error('WebGPU 不可用，可用下方 CPU 求解')
 let dev=await adapter.requestDevice(),err='',q=dev.queue
 dev.addEventListener('uncapturederror',e=>err=err||e.error.message)
 dev.lost.then(x=>err='GPU 已断开 '+x.message)
 try{
 ms*=1000;A*=1e-12;K*=1000;d*=1e-9;dt*=1e-12
 let ex=2*A/ms/d/d,scale=dt*1.76085963e11/(1+alpha*alpha),self=4e-7*Math.PI*ms/3
 if(scale*12*ex>.45||scale*(2*K/ms+self+Math.hypot(driver[1],driver[2])*.001)>.20)throw Error('预估步长过大，请减小时间步')
 const S=GPUBufferUsage,buffer=(n,usage=S.STORAGE|S.COPY_SRC|S.COPY_DST)=>dev.createBuffer({size:n,usage})
 let m=buffer(16*N),p=buffer(16*N),slope=buffer(16*N),temp=buffer(16*N),pair=()=>[buffer(M*16),buffer(M*16)],banks=[pair(),pair()],tensor=pair(),stage=buffer(N*16,S.MAP_READ|S.COPY_DST)
 let initial=new Float32Array(4*N)
 for(let i=0;i<N;i++){
 let x=i%nx-(nx-1)/2,y=Math.floor(i/nx)%ny-(ny-1)/2,a=job.m?job.m[3*i]:seed===0?1:seed===1?(x<0?-1:1):-y,b=job.m?job.m[3*i+1]:seed===0?0:seed===1?.02:x,c=job.m?job.m[3*i+2]:seed===2?.15:0,norm=Math.hypot(a,b,c)
 initial[4*i]=a/norm;initial[4*i+1]=b/norm;initial[4*i+2]=c/norm
 }
 q.writeBuffer(m,0,initial)
 let code=shader43({nx,ny,nz,X,Y,Z,N,M,ms,ex,scale,self,alpha,anis:2*K/ms}),mod=dev.createShaderModule({code})
 let problems=(await mod.getCompilationInfo()).messages.filter(s=>s.type==='error')
 if(problems.length)throw Error(problems.map(x=>x.lineNum+' '+x.message).join(' ').slice(0,420))
 let pipes={},pass
 function uniform(v){let u=buffer(16,S.UNIFORM|S.COPY_DST);q.writeBuffer(u,0,new Uint32Array(v));return u}
 function plan(name,bindings,count){
 let pipe=pipes[name]??=dev.createComputePipeline({layout:'auto',compute:{module:mod,entryPoint:name}})
 let group=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:Object.entries(bindings).map(([k,b])=>({binding:+k,resource:{buffer:b}}))})
 return ()=>{pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(count/256))}
 }
 function transform(inv,first=0){
 let list=[],a=first,stride=1
 for(let dim of [X,Y,Z]){
 if(dim>=256&&dim<=2048&&M/dim<=65535&&!job.oldFFT){list.push(plan('row44',{0:banks[a][0],1:banks[a][1],2:banks[1-a][0],3:banks[1-a][1],4:uniform([dim,0,stride,+inv])},256*M/dim));a=1-a}else for(let width=1;width<dim;width*=2){
 list.push(plan('fft',{0:banks[a][0],1:banks[a][1],2:banks[1-a][0],3:banks[1-a][1],4:uniform([dim,width,stride,+inv])},M/2));a=1-a
 }
 stride*=dim
 }
 return {a,run(){for(let f of list)f()}}
 }
 let forward=transform(false),inverse=transform(true,1-forward.a),[fr,fi]=banks[forward.a],[or,oi]=banks[1-forward.a]
 let enc=dev.createCommandEncoder();pass=enc.beginComputePass()
 for(let k=0;k<2;k++){
 plan('kernel',{2:banks[0][0],3:banks[0][1],4:uniform([k,0,0,0])},M)();forward.run()
 plan('copyTensor',{0:fr,2:tensor[k]},M)()
 }
 pass.end();q.submit([enc.finish()])
 let mult=plan('multiply',{0:fr,1:fi,2:or,3:oi,5:tensor[0],6:tensor[1]},M)
 let fields=buffer(16*2*5000),counter=buffer(16)
 function stagePlan(input,target,correct){
 let pad=plan('pad',{0:input,2:banks[0][0],3:banks[0][1]},M)
 let next=plan('rhs',{0:input,1:banks[inverse.a][0],2:target,3:slope,4:uniform([correct,0,0,0]),5:fields,7:counter,6:correct?m:temp},N)
 return ()=>{pad();forward.run();mult();inverse.run();next()}
 }
 let predict=stagePlan(m,p,0),finish=stagePlan(p,temp,1),commit=plan('commit',{0:temp,2:m,7:counter},N)
 let limit=Math.min(job.batch,Math.max(1,Math.floor(17000000/M))),mark=performance.now(),start=job.done,batches=0
 while(job.done<job.total){
 let count=Math.min(limit,job.total-job.done),B=new Float32Array(count*8)
 for(let j=0;j<count;j++)for(let k=0;k<2;k++)B.set(fieldSpin(...driver,job.origin*1e-12+(job.done+j+k)*dt),8*j+4*k)
 q.writeBuffer(fields,0,B);q.writeBuffer(counter,0,new Uint32Array(4))
 enc=dev.createCommandEncoder();pass=enc.beginComputePass()
 for(let j=0;j<count;j++){predict();finish();commit()}
 pass.end();enc.copyBufferToBuffer(m,0,stage,0,16*N);q.submit([enc.finish()])
 await stage.mapAsync(GPUMapMode.READ)
 if(err)throw Error(err)
 let v=new Float32Array(stage.getMappedRange()),out=job.m||new Float32Array(3*N),avg=[0,0,0],worst=0
 for(let i=0;i<N;i++){
 let u=4*i,l=v[u]*v[u]+v[u+1]*v[u+1]+v[u+2]*v[u+2]
 if(!Number.isFinite(l)||Math.abs(l-1)>.001)throw Error('磁化异常，已保留前次断点')
 worst=Math.max(worst,v[u+3])
 for(let j=0;j<3;j++){out[i*3+j]=v[u+j];avg[j]+=v[u+j]/N}
 }
 stage.unmap()
 if(!(worst<.25))throw Error('步长风险，减小 dt 后从已保存状态重试')
 job.m=out;job.done+=count;batches++
 job.rows.push([job.origin+job.done*cfg[8],...avg]);if(job.rows.length>2400)job.rows=job.rows.filter((_,i,r)=>i%2===0||i===r.length-1)
 if(pauseFlag43||job.done===job.total||batches%job.every===0){await store43(job);gpuJob43=job}
 el('eta44').textContent='模拟 '+fmt(job.origin+job.done*cfg[8])+' ps · 本段剩余约 '+Math.ceil((job.total-job.done)*(performance.now()-mark)/1000/(job.done-start))+' 秒';el('progress43').textContent='GPU · '+job.done+' / '+job.total+' 步　'+fmt((job.done-start)*1000/(performance.now()-mark))+' 步/s'
 if(pauseFlag43)break
 }
 }finally{dev.destroy()}
}
function shader43(vars){
 return Object.entries(vars).map(([name,x],i)=>'const '+(name==='self'?'selfD':name)+(i<8?':u32='+x+'u;':':f32='+x.toExponential(12)+';')).join('\n')+'\n'+__SPIN_SHADER__
}
async function start43(mode){
 ensure();pauseFlag43=false
 let j=mode===1?await store43():null
 if(mode===1&&(!j||j.done>=j.total))throw Error('没有未完成的断点，可载入末态后追加')
 if(mode!==1){
 let cfg=nums35(gridIds43),old=mode===2?spinResult41:null
 if(mode===2&&(!old||cfg.slice(0,4).some((x,i)=>x!==old.cfg[i])))throw Error('请先载入末态并保持网格与格距')
 j={uid:crypto.randomUUID(),cfg,oldFFT:+val("algo44"),driver:spinDriver(),seed:+val('seedSpin'),origin:old?.rows.at(-1)[0]||0,m:old?Float32Array.from(old.m):null,rows:[],total:num('longN43'),done:0,batch:num('batch43'),every:num('saveEvery43')}
 }
 ensure()
 task=()=>{pauseFlag43=true};el('cancel').hidden=false
 try{
 el('longMetric43').replaceChildren();el('longCurve43').replaceChildren();el('progress43').textContent='WebGPU 初始化…'
 j.slot=slot44();el("slot44").disabled=true;for(let retry=0;;retry++){try{await gpuLLG43(j);break}catch(ex){if(retry>=2||pauseFlag43||!/GPU 已断开|device lost/i.test(String(ex)))throw ex;let last=await disk44(null,j.slot);if(!last||last.uid!==j.uid)throw ex;j=last;await new Promise(r=>setTimeout(r,1500))}}
 showJob43(j)
 notice(j.done===j.total?'已完成，末态已存盘':'已暂停，可恢复')
 }catch(e){el('progress43').textContent=String(e);throw e}finally{el("slot44").disabled=false;task=null;el('cancel').hidden=true}
}
function showJob43(j){
 gpuJob43=j
 let [nx,ny,nz]=j.cfg
 spinResult41={cfg:j.cfg,driver:j.driver,seed:j.seed,rows:j.rows,m:Array.from(j.m),fast:true,start:j.origin}
 el('zSpin').max=nz-1;el('zSpin').value=0;drawSpin41()
 metric35('longMetric43',{'单元':nx*ny*nz,'已算步数':j.done,'时刻 ps':fmt(j.rows.at(-1)[0]),'平均 mx':fmt(j.rows.at(-1)[1])})
 if(j.rows.length>1)chart35('longCurve43',j.rows,['mx','my','mz'],'ps')
}
btn('run43',()=>start43(0));btn('continue43',()=>start43(1));btn('extend43',()=>start43(2));btn('pause43',()=>{pauseFlag43=true})
btn('down43',async()=>{let j=await store43();if(!j)throw Error('暂无断点');save('GPU-LLG.json',{...j,m:Array.from(j.m)})})
el('longMetric43').insertAdjacentHTML('beforebegin',button('recover43','查看本机断点'))
btn('recover43',async()=>{ensure();let j=await store43();if(!j)throw Error('暂无断点');[...gridIds43.split(' '),'bmSpin','bzSpin','rotSpin'].forEach((id,i)=>el(id).value=[...j.cfg,...j.driver.slice(1)][i]);el('driveSpin').value=j.driver[0];showJob43(j)})



el('progress43').insertAdjacentHTML('beforebegin',line(pick('slot44','断点槽',['A','B','C']),button('backup44','从上一存盘恢复'),button('ns44','薄膜 1 ns'),button('trace44','导出轨迹 CSV'))+div('eta44')+note('每个槽保留两代记录。恢复操作读取所选槽而非当前表单，继续长程前请核对目标步数。百万格分块 FFT 使用单精度，首次运行请用短程和原始算法对照。'))
function slot44(){return 'llg-'+val('slot44')}
async function disk44(record,key,previous=false){
 return new Promise((ok,fail)=>{
 let request=indexedDB.open('PulseLabSpin44',1)
 request.onupgradeneeded=()=>request.result.createObjectStore('snap')
 request.onerror=()=>fail(request.error)
 request.onsuccess=()=>{
 let db=request.result,tx=db.transaction('snap',record?'readwrite':'readonly'),st=tx.objectStore('snap'),ptr=st.get(key+'-active'),result
 ptr.onsuccess=()=>{
 let active=ptr.result??0
 if(record){st.put(record,key+'-'+(1-active));st.put(1-active,key+'-active')}
 else{let r=st.get(key+'-'+(previous?1-active:active));r.onsuccess=()=>{result=r.result}}
 }
 tx.oncomplete=()=>{db.close();ok(result)}
 tx.onabort=()=>{db.close();fail(tx.error||Error('保存中断'))}
 }
 })
}
let old44=false
btn('backup44',async()=>{
 ensure();let j=await disk44(null,slot44(),true);if(!j)throw Error('此槽暂无上一代断点')
 showJob43(j);[...gridIds43.split(' '),'bmSpin','bzSpin','rotSpin'].forEach((id,i)=>el(id).value=[...j.cfg,...j.driver.slice(1)][i])
 el('driveSpin').value=j.driver[0];el('algo44').value=j.oldFFT||0
 notice('上一代已载入。按需切换到其他存盘槽并追加。')
})
btn('ns44',()=>{el('million44').click();el('longN43').value=20000;el('saveEvery43').value=32})
btn('trace44',async()=>{let j=await store43();if(!j)throw Error('该槽无轨迹');csv('LLG',['ps','mx','my','mz'],j.rows)})
