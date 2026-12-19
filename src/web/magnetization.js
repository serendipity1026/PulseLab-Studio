el('page24').insertAdjacentHTML('afterbegin',panel('三维矢量磁滞与微磁学','<details id=x_spinPanel41><summary>展开旋转磁场、磁畴和 LLG 试验</summary>'+fields35(pick('driveSpin','外场',['圆锥旋转','三角扫场','恒定场']),['bmSpin','横向 mT',80,0,5000],['bzSpin','轴向 mT',15,-5000,5000],['rotSpin','频率 GHz',5,.01,1000],button('vecSpin','矢量回线',true),button('vecCsv','回线 CSV'))+note('矢量回线读取下方材料编辑框的饱和极化、半宽、特征场和主轴参数。微磁学使用独立的 SI 材料参数。')+div('vecPlot')+div('vecInfo')+
fields35(pick('backend42','退磁求解',['自动','FFT 开放边界','直接求和']),button('big42','填入 16 384 单元'),['nxSpin','Nx',6,1,256,1],['nySpin','Ny',4,1,256,1],['nzSpin','Nz',2,1,128,1],['dxSpin','格距 nm',4,1,100],['msSpin','Ms kA/m',800,1,3000],['asSpin','交换 pJ/m',13,0,100],['kuSpin','易轴 X · kJ/m³',20,0,3000],['alphaSpin','阻尼',.1,0,2],['dtSpin','时间步 ps',.05,.0001,10],['stepsSpin','步数',4000,10,50000,1],pick('seedSpin','初态',['沿 X','双畴','涡旋']),button('runSpin','求解 LLG',true),button('resume42','续算'),button('vtk42','磁化 VTK'),button('spinSave','保存全场与轨迹'),button('spinCsv','磁化 CSV'))+
div('spinMetrics')+div('spinPlot')+'<label>Z 层<input type=range min=0 max=1 value=0 id=x_zSpin></label>'+div('spinMap')+note('归一化预测校正积分，六邻域交换、单轴各向异性、外场和偶极退磁。最多 131072 单元，零填充上限 1048576 点。自动模式对大网格使用 FFT。立方单元自退磁取 1/3，近邻采用点偶极近似。颜色表示 mz，箭头表示平面磁化。')+'</details>'))
function fieldSpin(mode,b,z,f,t){
 let u=f*t*1e9,a=2*Math.PI*u
 return [b*.001*(mode===0?Math.cos(a):mode===1?4*Math.abs(u%1-.5)-1:1),mode===0?b*.001*Math.sin(a):0,z*.001]
}
let vecResult41,spinResult41
function spinDriver(){return [+val('driveSpin'),...nums35('bmSpin bzSpin rotSpin')]}
btn('vecSpin',()=>{
 let o=law40(),axes=o.axes||Array(3).fill(num('muInf')),dm=num('muStep'),args=spinDriver(),w=[0,0,0],j=[],mu=4e-7*Math.PI,rows=[],loss=0
 if(!o.sat)throw Error('请先填写非线性示例或设置饱和极化')
 for(let i=0;i<=2160;i++){
 let h=fieldSpin(...args,i/(720*args[3]*1e9)).map(v=>v/mu),u=[]
 vector41(h,w,o,j,u);w=u
 let b=h.map((x,k)=>x*mu*(axes[k]+dm)+j[k])
 if(i>=1440){let prev=rows.at(-1);if(prev)for(let k=0;k<3;k++)loss+=(h[k]+prev[1+k])*.5*(b[k]-prev[4+k]);rows.push([(i-1440)/2,...h,...b,...j])}
 }
 vecResult41=rows;chart35('vecPlot',rows.map(a=>[a[0],...a.slice(7)]),['Jx','Jy','Jz'],'° / T')
 metric35('vecInfo',{'矢量环面积 J/m³':fmt(loss),'峰值 |J| T':fmt(Math.max(...rows.map(a=>Math.hypot(...a.slice(7)))))})
})
btn('vecCsv',()=>{if(!vecResult41)throw Error('请先计算');csv('Vector',['deg','Hx','Hy','Hz','Bx','By','Bz','Jx','Jy','Jz'],vecResult41)})
function spinWorker41(e){
function fftDipoles42(nx,ny,nz,ms){
 let size=n=>2**Math.ceil(Math.log2(2*n-1)),X=size(nx),Y=size(ny),Z=size(nz),M=X*Y*Z
 if(M>1048576)throw Error('零填充网格超过 1048576 点，请缩小或改用 2 的幂次尺寸')
 let f=()=>new Float64Array(M),plans=new Map
 function line(n,stride,re,im,inverse){
 if(n===1)return
 if(!plans.has(n)){
 let a=[],c=[],s=[]
 for(let i=0,j=0;i<n;i++){
 if(i<j)a.push(i,j)
 c.push(Math.cos(2*Math.PI*i/n));s.push(Math.sin(2*Math.PI*i/n))
 let k=n>>1;while(k&&j&k){j^=k;k>>=1}j^=k
 }
 plans.set(n,[new Int32Array(a),new Float64Array(c),new Float64Array(s)])
 }
 let [swap,C,S]=plans.get(n),dir=inverse?1:-1
 for(let base=0;base<M;base+=stride*n)for(let q=base;q<base+stride;q++){
 for(let j=0;j<swap.length;j+=2){
 let x=q+swap[j]*stride,y=q+swap[j+1]*stride,r=re[x],v=im[x]
 re[x]=re[y];im[x]=im[y];re[y]=r;im[y]=v
 }
 for(let half=1;half<n;half*=2){
 let step=n/(2*half),span=half*stride
 for(let start=q;start<q+n*stride;start+=2*span)for(let x=start,l=0;x<start+span;x+=stride,l+=step){
 let y=x+span,c=C[l],s=dir*S[l],r=c*re[y]-s*im[y],v=s*re[y]+c*im[y]
 re[y]=re[x]-r;im[y]=im[x]-v;re[x]+=r;im[x]+=v
 }
 }
 }
 }
 function fft(r,i,inv=false){line(X,1,r,i,inv);line(Y,X,r,i,inv);line(Z,X*Y,r,i,inv)}
 let K=Array.from({length:6},f),R=[f(),f(),f()],I=[f(),f(),f()],index=new Int32Array(nx*ny*nz),field=new Float64Array(3*index.length)
 for(let z=1-nz;z<nz;z++)for(let y=1-ny;y<ny;y++)for(let x=1-nx;x<nx;x++){
 let i=(z+Z)%Z*X*Y+(y+Y)%Y*X+(x+X)%X,d=x*x+y*y+z*z
 if(x>=0&&y>=0&&z>=0)index[(z*ny+y)*nx+x]=i
 if(!d)continue
 let q=1e-7*ms/(M*d**1.5),p=3*q/d
 K[0][i]=p*x*x-q;K[1][i]=p*y*y-q;K[2][i]=p*z*z-q
 K[3][i]=p*x*y;K[4][i]=p*x*z;K[5][i]=p*y*z
 }
 for(let r of K){I[0].fill(0);fft(r,I[0])}
 function product(u){
 let [a,b,c]=u,[xx,yy,zz,xy,xz,yz]=K
 for(let i=0;i<M;i++){
 let x=a[i],y=b[i],z=c[i]
 a[i]=xx[i]*x+xy[i]*y+xz[i]*z
 b[i]=xy[i]*x+yy[i]*y+yz[i]*z
 c[i]=xz[i]*x+yz[i]*y+zz[i]*z
 }
 }
 return a=>{
 for(let k=0;k<3;k++){
 let r=R[k],v=I[k];r.fill(0);v.fill(0)
 for(let j=0;j<index.length;j++)r[index[j]]=a[3*j+k]
 fft(r,v)
 }
 product(R);product(I)
 for(let k=0;k<3;k++){
 fft(R[k],I[k],true)
 for(let j=0;j<index.length;j++)field[3*j+k]=R[k][index[j]]
 }
 return field
 }
}

 try{
 let {cfg,driver,seed}=e.data,[nx,ny,nz,d,ms,A,K,alpha,dt,steps]=cfg,N=nx*ny*nz,mu=4e-7*Math.PI,gamma=1.76085963e11/(1+alpha*alpha)
 let fast=e.data.backend===1||(!e.data.backend&&(N>128||N*N*steps>6e7)),start=e.data.start||0;if(N>131072)throw Error('超过 131072 单元');if(!fast&&(N>256||N*N*steps>6e7))throw Error('最多 256 个单元，单元数平方乘步数不得超过 6000 万')
 d*=1e-9;ms*=1e3;A*=1e-12;K*=1e3;dt*=1e-12
 let dip=fast?fftDipoles42(nx,ny,nz,ms):null;let cells=[],m=new Float64Array(3*N),near=[],pairs=[],torque=()=>new Float64Array(3*N),p=torque(),k1=torque(),k2=torque(),rows=[],maxStep=0
 function unit(a,i){let l=Math.hypot(a[i],a[i+1],a[i+2]);if(!(l>0&&Number.isFinite(l)))throw Error('磁化向量异常');for(let k=0;k<3;k++)a[i+k]/=l}
 for(let i=0;i<N;i++){
 let x=i%nx-(nx-1)/2,y=Math.floor(i/nx)%ny-(ny-1)/2,z=Math.floor(i/(nx*ny))
 cells.push([x,y,z]);m.set(seed===0?[1,0,0]:seed===1?[x<0?-1:1,.02,0]:[-y,x,.15],3*i);unit(m,3*i)
 }
 for(let i=0;i<N;i++){
 near[i]=[];pairs[i]=[]
 if(e.data.init)for(let k=0;k<3;k++)m[3*i+k]=e.data.init[3*i+k]
 if(fast){
 let x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny)),q=near[i]
 if(x>0)q.push((i-1)*3);if(x+1<nx)q.push((i+1)*3)
 if(y>0)q.push((i-nx)*3);if(y+1<ny)q.push((i+nx)*3)
 if(z>0)q.push((i-nx*ny)*3);if(z+1<nz)q.push((i+nx*ny)*3)
 continue
 }

 for(let j=0;j<N;j++)if(i!==j){
 let [x,y,z]=cells[i].map((v,k)=>v-cells[j][k]),s=x*x+y*y+z*z
 if(s===1)near[i].push(j*3)
 pairs[i].push([3*j,x,y,z,3/s,1e-7*ms/s**1.5])
 }}
 function rhs(a,out,t){
 let demag=fast?dip(a):null,ext=fieldSpin(...driver,t+start*1e-12),ex=2*A/(ms*d*d)
 for(let j=0;j<N;j++){
 let i=3*j,x=a[i],y=a[i+1],z=a[i+2],bx=ext[0]+2*K/ms*x-mu*ms*x/3,by=ext[1]-mu*ms*y/3,bz=ext[2]-mu*ms*z/3
 for(let l of near[j]){bx+=ex*(a[l]-x);by+=ex*(a[l+1]-y);bz+=ex*(a[l+2]-z)}
 if(fast){bx+=demag[i];by+=demag[i+1];bz+=demag[i+2]}else for(let [l,u,v,w,h,q] of pairs[j]){let r=h*(a[l]*u+a[l+1]*v+a[l+2]*w);bx+=q*(u*r-a[l]);by+=q*(v*r-a[l+1]);bz+=q*(w*r-a[l+2])}
 let u=y*bz-z*by,v=z*bx-x*bz,w=x*by-y*bx
 out[i]=-gamma*(u+alpha*(y*w-z*v));out[i+1]=-gamma*(v+alpha*(z*u-x*w));out[i+2]=-gamma*(w+alpha*(x*v-y*u))
 maxStep=Math.max(maxStep,dt*gamma*Math.hypot(bx,by,bz))
 }}
 for(let r=0;r<=steps;r++){
 if(!(r%Math.ceil(steps/2000))||r===steps){let s=[0,0,0];for(let i=0;i<m.length;i++)s[i%3]+=m[i]/N;rows.push([start+r*dt*1e12,...s])}
 if(r===steps)break
 if(!(r%Math.max(1,Math.floor(steps/100))))postMessage({progress:100*r/steps})
 rhs(m,k1,r*dt)
 for(let i=0;i<m.length;i++)p[i]=m[i]+dt*k1[i]
 for(let i=0;i<m.length;i+=3)unit(p,i)
 rhs(p,k2,(r+1)*dt)
 if(maxStep>.25||12*2*A/(ms*d*d)*gamma*dt>.5)throw Error('步长过大，请减小时间步')
 for(let i=0;i<m.length;i++)m[i]+=dt*.5*(k1[i]+k2[i])
 for(let i=0;i<m.length;i+=3)unit(m,i)
 }
 postMessage({fast,start,cfg,seed,driver,rows,m:Array.from(m),maxStep,exchange:Math.sqrt(2*A/(mu*ms*ms))*1e9})
 }catch(err){postMessage({err:String(err)})}
}
function drawSpin41(){
 if(!spinResult41)return
 if(spinResult41.cfg[0]*spinResult41.cfg[1]>2048)return paint42(spinResult41);let {m,cfg:[x,y]}=spinResult41,z=+val('zSpin'),s=''
 for(let i=0;i<x*y;i++){
 let k=3*(i+z*x*y),a=m[k],b=m[k+1],c=m[k+2],l=Math.hypot(a,b)*19
 s+='<g transform="translate('+(i%x*48+24)+' '+(Math.floor(i/x)*48+24)+')"><rect x="-23" y="-23" width="46" height="46" fill="hsl('+(c>=0?14:207)+' 74% '+(16+Math.abs(c)*31)+'%)"/><g transform="rotate('+(-Math.atan2(b,a)*180/Math.PI)+')"><path stroke="white" stroke-width="2" fill="none" d="M'+(-l)+' 0H'+l+(l>3?'l-6 -4m6 4l-6 4':'')+'"/></g></g>'
 }
 el('spinMap').innerHTML='<svg style="width:100%;max-height:360px" viewBox="0 0 '+48*x+' '+48*y+'">'+s+'</svg>'
}
el('zSpin').oninput=drawSpin41
btn('runSpin',()=>start42(false));btn('resume42',()=>start42(true));async function start42(resume){
 ensure();let cfg=nums35('nxSpin nySpin nzSpin dxSpin msSpin asSpin kuSpin alphaSpin dtSpin stepsSpin')
 let last=resume?spinResult41:null;if(resume&&(!last||cfg.slice(0,4).some((v,i)=>last.cfg[i]!==v)))throw Error('请保持前次网格与格距');let a=await work(fieldSpin.toString()+';onmessage='+spinWorker41.toString(),{cfg,backend:+val('backend42'),start:last?.rows.at(-1)[0]||0,init:last?.m,driver:spinDriver(),seed:+val('seedSpin')},x=>notice('LLG '+fmt(x.progress)+'%'),1800000)
 spinResult41=a;el('zSpin').max=cfg[2]-1;el('zSpin').value=0;drawSpin41()
 chart35('spinPlot',a.rows,['mx','my','mz'],'ps')
 metric35('spinMetrics',{'算法':a.fast?'FFT':'直接','单元数':a.m.length/3,'交换长度 nm':fmt(a.exchange),'最大步进参数':fmt(a.maxStep),'末态 mx':fmt(a.rows.at(-1)[1])})
 notice(cfg[3]>a.exchange?'格距大于交换长度，请细化':'完成，请用半步长复核')
}
btn('spinSave',()=>{if(!spinResult41)throw Error('请先求解');save('LLG.json',spinResult41)})
btn('spinCsv',()=>{if(!spinResult41)throw Error('请先求解');csv('Moments',['ps','mx','my','mz'],spinResult41.rows)})


el('page25').insertAdjacentHTML('afterbegin',panel('非线性远场 · 单音连续波',fields35(['watF41','入射 W',10,.000001,1e6],['cyclesF41','周期',10,7,60,1],['orderF41','辐射阶次',1,1,5,1],button('farCW41','求解所选阶次',true),button('saveF41','保存远场 JSON'))+div('metF41')+div('pat41')+note('仅第一端口激励。按该阶功率与基频入射功率之比计算转换效率。下方脉冲与双网格模式用于线性模型。')))
el('page26').insertAdjacentHTML('afterbegin',panel('非线性双端口 · 大信号基波与谐波',fields35(['watS41','入射 W',10,.000001,1e6],['cyclesS41','周期',10,7,60,1],['maxS41','最高阶次',3,1,5,1],button('portCW41','逐端口激励',true),button('saveS41','保存时域和频谱'),button('sCsv41','谐波 CSV'))+div('metS41')+div('tabS41')+note('50 Ω，单端口独立激励，另一端匹配。给出指定功率下各阶出射波与入射基波的复数比，不能当作线性 S2P 级联。')))
let dataF41,dataS41
function clearRF41(){dataS41=dataF41=null;for(let k of ['metF41','metS41','pat41','tabS41'])el(k).replaceChildren()}
for(let k of ['watF41','cyclesF41','orderF41','watS41','cyclesS41','maxS41'])el(k).oninput=clearRF41
function cw41(k){
 let cfg=config38(),cycles=num('cycles'+k+'41'),w=num('wat'+k+'41')
 let spc=Math.ceil(299792458/(cfg.L*.001/cfg.n*cfg.f*1e9*.55))
 if(spc*cycles>5000||spc<16)throw Error('每周期至少 16 步，总步数不超过 5000')
 return {...cfg,cw:{cycles,w}}
}
btn('farCW41',async()=>{
 let s={...cw41('F'),order:num('orderF41'),angleStep:5},x=await simulate38(s,'far')
 if(s.cw.w!==num('watF41')||s.order!==num('orderF41')||s.cw.cycles!==num('cyclesF41'))throw Error('配置已改变')
 let a=x.far,p=a.feed.radiated*s.cw.w
 dataF41={s,x,radiatedW:p}
 metric35('metF41',{'GHz':fmt(s.f*s.order),'方向性 dBi':fmt(a.dbi),'本阶辐射 W':fmt(p),'转换效率 %':fmt(a.feed.radiated*100),'每波长格数':fmt(x.minPPW/s.order),'峰值极化 T':fmt(x.peakM40)})
 chart35('pat41',a.table.filter(r=>r[1]===0).map(r=>[r[0],r[2]]),['φ=0° 相对 dB'],'θ °')
 notice(x.minPPW/s.order<12?'该阶网格偏粗，仅供趋势判断':'请延长周期复核稳态')
})
function analyze41(signals,j,N){
 let ratio=(h,k,start,len)=>{
 let ar=0,ai=0,br=0,bi=0
 for(let i=start;i<start+len;i++){
 let r=signals[i],t=2*Math.PI*(i+.5)/(signals.length/4),a=r[1+2*j]+50*r[2+2*j],b=r[1+2*k]-50*r[2+2*k]
 ar+=a*Math.cos(t);ai-=a*Math.sin(t);br+=b*Math.cos(h*t);bi-=b*Math.sin(h*t)
 }
 let q=ar*ar+ai*ai;if(!(q>0))throw Error('无入射波')
 return [(ar*br+ai*bi)/q,(ar*bi-ai*br)/q]
 }
 let rows=[],l=signals.length
 for(let h=1;h<=N;h++)for(let k=0;k<2;k++){
 let [x,y]=ratio(h,k,0,l),a=ratio(h,k,0,l/2),b=ratio(h,k,l/2,l/2)
 rows.push([h,k+1,j+1,x,y,20*Math.log10(Math.max(1e-16,Math.hypot(x,y))),Math.hypot(a[0]-b[0],a[1]-b[1])])
 }
 return rows
}
btn('portCW41',async()=>{
 let s=cw41('S'),n=num('maxS41'),runs=[],rows=[]
 for(let j=0;j<2;j++){let x=await simulate38(s,'ports',j);runs.push(x);rows.push(...analyze41(x.signals,j,n))}
 if(n!==num('maxS41')||s.cw.w!==num('watS41')||s.cw.cycles!==num('cyclesS41'))throw Error('配置已改变')
 dataS41={s,runs,rows}
 metric35('metS41',{'入射 W':s.cw.w,'基波 GHz':s.f,'最高阶每波长格数':fmt(runs[0].minPPW/n),'最大半窗差':fmt(Math.max(...rows.map(a=>a[6])))})
 el('tabS41').innerHTML=table(['阶','出','入','实部','虚部','dB','半窗差'],rows.map(a=>a.map(v=>fmt(v))))
 notice('比较末四周期的前后半窗。差值接近信号时请延长时窗，检查网格与噪声底。')
})
btn('saveS41',()=>{if(!dataS41)throw Error('请先求解');save('Waves.json',dataS41)})
btn('sCsv41',()=>{if(!dataS41)throw Error('请先求解');csv('Harmonics',['order','out','in','real','imag','dB','drift'],dataS41.rows)})
btn('saveF41',()=>{if(!dataF41)throw Error('请先求解');save('HarmonicField.json',dataF41)})
