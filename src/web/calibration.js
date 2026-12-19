el('page20').insertAdjacentHTML('afterbegin',panel('双全桥 · 器件层级',fields35(pick('level42','隔离拓扑',['八管 MOSFET','快速开关函数']),['dead42','桥臂死区 ns',70,0,1000],['vg42','驱动 V',10,4,20],['rg42','栅阻 Ω',4,.1,100],['gs42','Cgs pF',700,1,10000],['ds42','Cds pF',160,1,5000],['rd42','串联 mΩ',8,1,200],['vt42','阈值 V',2.5,.1,8])+note('DAB 双侧移相。LLC 和 CLLC 采用副边电流极性同步整流。通用 Level 1 NMOS，体二极管和线性寄生电容。下方运行、半步与导出均使用此设置。')))
function original43(){
 let src=base42(),k=+val('iso41')
 if(k>2||+val('level42'))return src
 let [dead,vg,rg,gs,ds,rd,vt,f,n]=nums35('dead42 vg42 rg42 gs42 ds42 rd42 vt42 freq41 ratio41')
 if(vg<=vt||dead*f*(k?2.8:1)>300000)throw Error('驱动电压或死区不适合当前开关频率')
 let a=src.split('\n').filter(x=>! /^(Bpri|Bsec|Bpol|Brec|D[1-4] |Vdet|Rref |\.model d41|\.save|\.options|\.tran|\.end)/i.test(x)&&x)
 a=a.map(x=>x.replace(/^Lr pri /,'Lr pa ').replace(/^Lm pri 0 /,'Lm pa pb ').replace(/^Lm mag 0 /,'Lm mag pb ').replace(/^Rmag mag 0 /,'Rmag mag pb ').replace(/^Ex mag 0 /,'Ex mag pb '))
 if(!k)a.push('Ex rs pb ac ret '+n,'Fx ac ret Ex '+(-n))
 a.push('.model power42 NMOS(level=1 vto='+vt+' kp=.025 rd='+rd*.0005+' rs='+rd*.0005+' lambda=.001 is=1e-12)','Bmain gp 0 V=sin(6.28318530718*v(plang))','Bsecond gq 0 V='+(k?'('+n+'*i(Ex))':'sin(6.28318530718*v(plang)-1.5*v(plcmd))'))
 let margin=Math.PI*f*dead*1e-6,delta=k?margin+'*(2.8-1.8*v(plcmd))':String(margin)
 for(let [i,node] of ['pa','pb','ac','ret'].entries()){
 let plus=i<2?'bus':'plout',gate=i<2?'gp':'gq',sync=i>=2&&k
 for(let top of [true,false]){
 let name=node+(top?'h':'l'),d=top?plus:node,s=top?node:'0',sign=(i%2===0)===top?1:-1
 a.push('B'+name+' u'+name+' '+s+' V='+vg/2+'*(1+tanh('+(sync?8:70)+'*('+sign+'*v('+gate+')-('+(sync?'.25':delta)+'))))','Rg'+name+' u'+name+' g'+name+' '+rg,'Cgs'+name+' g'+name+' '+s+' '+gs+'p','Cds'+name+' '+d+' '+s+' '+ds+'p','M'+name+' '+d+' g'+name+' '+s+' '+s+' power42 W=1m L=1u')
 }}
 a.push('Epri pri 0 pa pb 1','Esec secview 0 ac ret 1','.save v(plout) v(plref) v(plcmd) v(pri) v(secview) i(Lr) i(Vbus) v(gpaH) v(gpaL) v(gacH) v(gacL) v(pa) v(ac) v(pb) v(ret) v(gpbh) v(gpbl) v(greth) v(gretl)', '.options method=gear reltol=.0005 bypass=0 itl4=150',src.split('\n').find(x=>x.startsWith('.tran')).replace(/0 [\d.e+-]+u uic$/,'0 '+Math.min(25,1e6/f/200)+'n uic'),'.end')
 return a.join('\n')+'\n'
}





el('page24').insertAdjacentHTML('afterbegin',panel('磁材参数标定 · 准静态 B–H','<details id=x_fitBox42><summary>导入回线、拟合并写入材料编辑框</summary>'+line(dataFile('bhFile42','.csv,.txt'),pick('history42','历史',['重复周期','从零状态开始']),button('fit42','拟合文件',true),button('sample42','合成算例自检'),button('write42','写入编辑框'),button('export42','保存拟合记录'),button('sampleCsv42','样例 CSV'))+note('表头 H,B 或 Hx,Hy,Hz,Bx,By,Bz，单位 A/m、T，按采集顺序排列。支持 V41 回线导出。单轴数据采用各向同性假设。拟合磁导率、饱和极化、特征场和记忆半宽，不能从准静态数据推定频散。')+div('fitM42')+div('fitP42')+div('fitMsg42')+'</details>'))
let fitData42;el("bhFile42").onchange=()=>{fitData42=null;for(let k of ["fitM42","fitP42","fitMsg42","holdInfo42"])el(k).replaceChildren()}
function synth42(){
 let rows=[],w=[0,0,0],o={sat:.32,hk:145,hc:38},axes=[2,3,4]
 for(let i=0;i<=1200;i++){
 let a=2*Math.PI*i/400,h=[900*Math.cos(a),540*Math.sin(2*a),300*Math.sin(3*a)],j=[],u=[]
 vector41(h,w,o,j,u);w=u
 if(i>=800)rows.push([...h,...h.map((x,k)=>j[k]+4e-7*Math.PI*axes[k]*x+1e-6*Math.sin(17*i+k))])
 }
 return rows
}
function fitWorker42(e){
 try{
 let {rows,cycle,single}=e.data,N=rows.length,mu=4e-7*Math.PI,dim=single?1:3,hh=[0,0,0],hb=[0,0,0],max=0,low=Infinity,peak=0
 for(let r of rows){let h=Math.hypot(...r.slice(0,3));max=Math.max(max,h);low=Math.min(low,h);for(let k=0;k<dim;k++){hh[k]+=r[k]**2;hb[k]+=r[k]*r[k+3];peak=Math.max(peak,Math.abs(r[k+3]))}}
 if(!max||!peak||hh.slice(0,dim).some(v=>v<max*max*1e-10))throw Error('缺少有效轴激励。单轴请使用 H,B 表头')
 let values=new Float64Array(3*N)
 function trial(hk,hc,detail=false){
 let o={sat:1,hk,hc},w=[0,0,0],j=[],u=[],h=[0,0,0],hj=[0,0,0],jj=0,jb=0
 for(let i=cycle?-N:0;i<N;i++){
 let r=rows[i<0?i+N:i]
 for(let k=0;k<3;k++)h[k]=r[k]
 vector41(h,w,o,j,u)
 for(let k=0;k<3;k++)w[k]=u[k]
 if(i>=0)for(let k=0;k<dim;k++){values[3*i+k]=j[k];hj[k]+=r[k]*j[k];jj+=j[k]**2;jb+=r[k+3]*j[k]}
 }
 let axes=[],sat=0,best=Infinity
 for(let n=0;n<2**dim;n++){
 let p=jb,q=jj
 for(let k=0;k<dim;k++)if(n>>k&1)p-=mu*hj[k];else{p-=hj[k]*hb[k]/hh[k];q-=hj[k]**2/hh[k]}
 if(q<1e-16)continue
 let s=Math.max(0,Math.min(3,p/q)),z=0,a=[]
 for(let k=0;k<dim;k++){let v=n>>k&1?mu:Math.min(1000*mu,(hb[k]-s*hj[k])/hh[k]);if(v<mu){z=Infinity;break}a.push(v/mu);z+=v*v*hh[k]+2*v*(s*hj[k]-hb[k])}
 z+=s*s*jj-2*s*jb
 if(z<best){axes=a;sat=s;best=z}
 }
 let error=0,pred=[]
 for(let i=0;i<N;i++)for(let k=0;k<dim;k++){let v=mu*axes[k]*rows[i][k]+sat*values[i*3+k];error+=(rows[i][k+3]-v)**2;if(detail){if(!k)pred.push([]);pred[i].push(v)}}
 return {hk,hc,sat,axes,error:Math.sqrt(error/(dim*N)),pred}
 }
 let best={error:Infinity}
 function consider(x,y){let a=trial(Math.max(1,Math.min(1e7,x)),Math.max(0,Math.min(max*.98,1e7,y)));if(a.error<best.error)best=a}
 for(let i=0;i<23;i++){for(let j of [0,.001,.005,.015,.03,.06,.1,.18,.3,.45,.65,.85])consider(max*2**(i/2-8),j*max);postMessage({progress:2*i})}
 for(let d=.2;d>1e-7;d*=.55){
 for(let r=0;r<8;r++){
 let b=best;for(let i of [-1,0,1])for(let j of [-1,0,1])consider(b.hk*(1+i*d),b.hc+max*d*j*.2)
 if(best===b)break
 }}
 if(!Number.isFinite(best.error))throw Error('拟合失败')
 let a=trial(best.hk,best.hc,true),flags=[]
 if((max-low)/max<.12)flags.push('场强模长变化不足，建议补充多幅值数据')
 if(max/a.hk<2||a.hk<=1||a.sat<1e-9||a.sat>=3||a.axes.some(x=>x>=999.99))flags.push('饱和区覆盖不足或参数触及边界')
 if(a.error/peak>.05)flags.push('相对峰值误差超过 5%')
 postMessage({a,flags,peak})
 }catch(err){postMessage({err:String(err)})}
}
async function fit42(sample){
 ensure();fitData42=null
 for(let k of ['fitM42','fitP42','fitMsg42','holdInfo42'])el(k).replaceChildren();let rows,single=false,cycle=sample||!+val('history42')
 if(sample)rows=synth42()
 else{
 ;({rows,single}=parseFit42(await fileText('bhFile42')))}
 let result=await work(vector41.toString()+';onmessage='+fitWorker42.toString(),{rows,single,cycle},x=>notice('拟合中 '+fmt(x.progress)+'%'),120000),{a,flags}=result
 notice("拟合完成");fitData42={sample,single,cycle,rows,...result}
 metric35('fitM42',{'主轴 μr':a.axes.map(x=>fmt(x)).join(' / '),'Js T':fmt(a.sat),'Hk A/m':fmt(a.hk),'半宽 A/m':fmt(a.hc),'RMSE T':fmt(a.error)})
 chart35('fitP42',rows.map((r,i)=>[i,r[3],a.pred[i][0]]),['输入 Bx','拟合 Bx'],'样本 / T')
 el('fitMsg42').textContent=(sample?'合成数据，自检专用。':'文件拟合。')+(flags.join('。')||'请用独立回线复核。')
}
btn('sample42',()=>fit42(true));btn('fit42',()=>fit42(false))
btn('sampleCsv42',()=>csv('Synthetic',['Hx','Hy','Hz','Bx','By','Bz'],synth42()))
btn('export42',()=>{if(!fitData42)throw Error('请先拟合');save('Fit.json',fitData42)})
btn('write42',()=>{
 if(!fitData42)throw Error('请先拟合')
 let {a,single,flags}=fitData42
 if(flags.length&&!confirm(flags.join('。')+'。仍然填入待复核参数？'))return
 for(let [k,v] of Object.entries({mat38:0,vector41:0,tensor40:single?0:1,muInf:a.axes[0],my40:a.axes[1]||a.axes[0],mz40:a.axes[2]||a.axes[0],sat40:a.sat,hk40:a.hk,hc40:a.hc,muStep:0}))el(k).value=v
 notice('已填入编辑框，磁弛豫增量已归零。点击添加实体或更新选中生效')
})




el('fitMsg42').insertAdjacentHTML('afterend',line(dataFile('holdFile42','.csv,.txt'),button('hold42','独立回线验证'))+div('holdInfo42'))
btn('hold42',async()=>{
 let fit=fitData42
 if(!fit)throw Error('先拟合一组参数，再用另一条回线验证')
 let text=await fileText('holdFile42')
 if(fit!==fitData42)throw Error('拟合数据已变更')
 let {rows,single}=parseFit42(text)
 if(single!==fit.single)throw Error('验证文件轴数与拟合数据不匹配')
 if(JSON.stringify(rows)===JSON.stringify(fit.rows))throw Error('验证数据与拟合数据相同，请换独立回线')
 let last=[0,0,0],n=single?1:3,err=0,peak=0,max=0,curve=[],a=fit.a
 for(let i=fit.cycle?-rows.length:0;i<rows.length;i++){
 let r=rows[(i+rows.length)%rows.length],j=[],u=[]
 vector41(r,last,a,j,u);last=u
 if(i<0)continue
 for(let k=0;k<n;k++){
 let v=4e-7*Math.PI*a.axes[k]*r[k]+j[k],e=Math.abs(v-r[3+k])
 err+=e*e;max=Math.max(max,e);peak=Math.max(peak,Math.abs(r[3+k]))
 if(k===0)curve.push([i,r[3],v])
 }
 }
 let rms=Math.sqrt(err/(n*rows.length))
 fit.validation={rows,rms,max,peak}
 metric35('holdInfo42',{'验证 RMSE T':fmt(rms),'最大残差 T':fmt(max),'峰值归一误差 %':peak?fmt(100*rms/peak):'—'})
 chart35('fitP42',curve,['验证 Bx','预测 Bx'],'样本 / T')
 notice('验证未修改拟合参数')
})


function parseFit42(text){
let rows,single,lines=text.trim().replace(/"/g,'').split(/\r?\n/).filter(x=>x.trim()),split=s=>s.trim().split(/\s*[,，;\t]\s*| +/)
 let header=split(lines.shift().toLowerCase().replace('h_a_m','h').replace('b_t','b'));single=header.includes('h')&&header.includes('b')
 let ids=(single?['h','b']:['hx','hy','hz','bx','by','bz']).map(x=>header.indexOf(x))
 if(ids.includes(-1)||lines.length<20||lines.length>20000)throw Error('请检查表头和行数，支持 20 至 20000 点')
 rows=lines.map((s,i)=>{let arr=split(s),r=ids.map(j=>arr[j]?+arr[j]:NaN);if(!r.every(Number.isFinite))throw Error('无效数据行 '+(i+2));return single?[r[0],0,0,r[1],0,0]:r})
 return {rows,single}}


btn('big42',()=>{for(let [k,v] of Object.entries({nxSpin:64,nySpin:64,nzSpin:4,stepsSpin:24,dtSpin:.05,backend42:1,seedSpin:2}))el(k).value=v})
function paint42({m,cfg:[x,y]}){
 let canvas=document.createElement('canvas'),z=+val('zSpin'),scale=8
 canvas.width=x*scale;canvas.height=y*scale;canvas.style.cssText='display:block;max-width:100%;max-height:560px;margin:auto'
 let ctx=canvas.getContext('2d')
 for(let j=0;j<x*y;j++){
 let i=(j+z*x*y)*3,a=m[i],b=m[i+1],c=m[i+2],u=j%x*scale,v=Math.floor(j/x)*scale
 ctx.fillStyle='hsl('+(c>=0?14:207)+' 74% '+(16+Math.abs(c)*31)+'%)';ctx.fillRect(u,v,scale,scale)
 ctx.strokeStyle='white';ctx.beginPath();ctx.moveTo(u+4,v+4);ctx.lineTo(u+4+a*3.8,v+4-b*3.8);ctx.stroke()
 }
 el('spinMap').replaceChildren(canvas)
}
btn('vtk42',()=>{
 if(!spinResult41)throw Error('请先运行微磁学')
 let {m,cfg:[x,y,z,d]}=spinResult41,lines=['# vtk DataFile Version 3.0','PulseLab normalized magnetization nm','ASCII','DATASET STRUCTURED_POINTS','DIMENSIONS '+[x,y,z].join(' '),'ORIGIN 0 0 0','SPACING '+[d,d,d].join(' '),'POINT_DATA '+m.length/3,'VECTORS magnetization double']
 for(let i=0;i<m.length;i+=3)lines.push(m.slice(i,i+3).join(' '))
 save('Spin.vtk',lines.join('\n')+'\n')
})

el('spinMetrics').insertAdjacentHTML('beforebegin',line(dataFile('restart42','.json'),button('restore42','载入 LLG 末态')))
btn('restore42',async()=>{
 let r=JSON.parse(await fileText('restart42')),ids='nxSpin nySpin nzSpin dxSpin msSpin asSpin kuSpin alphaSpin dtSpin stepsSpin bmSpin bzSpin rotSpin'.split(' ')
 if(!Array.isArray(r.cfg)||r.cfg.length!==10||!Array.isArray(r.driver)||r.driver.length!==4||![0,1,2].includes(r.seed)||![0,1,2].includes(r.driver[0]))throw Error('请选择微磁全场 JSON')
 let v=[...r.cfg,...r.driver.slice(1)]
 if(v.some((x,i)=>{let e=el(ids[i]);return !Number.isFinite(x)||x<+e.min||x>+e.max||([0,1,2,9].includes(i)&&!Number.isInteger(x))}))throw Error('文件中网格或参数越界')
 let [x,y,z]=v,N=x*y*z
 if(N>1048576||!Array.isArray(r.m)||r.m.length!==3*N||!r.m.every(Number.isFinite)||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>3000||r.rows.some(row=>!Array.isArray(row)||row.length!==4||!row.every(Number.isFinite)))throw Error('磁化数据维度或轨迹错误')
 for(let i=0;i<r.m.length;i+=3)if(Math.abs(Math.hypot(r.m[i],r.m[i+1],r.m[i+2])-1)>1e-5)throw Error('磁化向量未归一化')
 ids.forEach((id,i)=>el(id).value=v[i]);el('driveSpin').value=r.driver[0];el('seedSpin').value=r.seed;el('backend42').value=0
 spinResult41=r;el('zSpin').max=z-1;el('zSpin').value=0;drawSpin41()
 chart35('spinPlot',r.rows,['mx','my','mz'],'ps')
 metric35('spinMetrics',{'载入单元':N,'时刻 ps':fmt(r.rows.at(-1)[0])})
 notice('已载入末态，点续算继续。点求解 LLG 将从初态重新开始。')
})
