ext36(21,'三维时域电磁场 · Yee 网格',fields35(pick('geom37','场景',['空腔 TM110 校验','介质球 + 脉冲','金属屏蔽板开孔','导入 STL 金属体','导入 STL 介质体','自由空间脉冲']),pick('bc37','外边界',['理想导体 PEC','开放边界 PML']),['pad37','单侧 PML 层数',8,4,16,1],['n37','每边网格数',30,16,70,1],['size37','腔体边长 mm',120,1,1e5],['steps37','时间步',420,50,4000,1],['eps37','介电常数',4,1,100],['sigma37','电导率 S/m',0,0,1e5],['freq37','脉冲中心 GHz',3,.001,10000],pick('scaleSTL','STL 单位',['自适应 45%','mm','cm','m','英寸']),dataFile('mesh37','.stl'),button('run37','求解三维场',true),button('vtk37','导出 VTK'),button('csv37','探针 CSV'))+line(button('bench37','对照 PEC 与开放边界'),button('saveBench37','导出边界对照'))+div('bm37')+div('bp37')+div('meta37')+line(pick('axis37','切面',['XY','XZ','YZ']),pick('component37','物理量',['Ez','Ex','Ey','|E|','|H|','介质分布']),'<label>切片位置<input type=range id=x_cut37 min=0 max=100 value=50></label>')+'<div class=em37><canvas id=x_map37 width=490 height=490></canvas>'+div('text37')+'</div>'+div('plot37'),'开放边界在物理域外追加分裂场 PML。空腔校验需保留 PEC。均匀立方网格。STL 需要封闭表面，可按指定单位保持实际尺寸，默认最长边缩放到域宽 45%，置于中心。金属用阶梯边界。需要多材料、方向图和 S 参数时请进「电磁与端口」。')
function mesh37(buf){
 let d=new DataView(buf),n=buf.byteLength>=84?d.getUint32(80,true):0,tri=[]
 if(n&&84+50*n===buf.byteLength){for(let i=0;i<n;i++)tri.push(Array.from({length:9},(_,j)=>d.getFloat32(96+50*i+4*j,true)))}
 else{let pts=Array.from(new TextDecoder().decode(buf).matchAll(/vertex\s+([-+\d.e]+)\s+([-+\d.e]+)\s+([-+\d.e]+)/ig),m=>m.slice(1,4).map(Number));for(let i=0;i+2<pts.length;i+=3)tri.push(pts.slice(i,i+3).flat())}
 if(!tri.length||tri.length>80000||tri.some(t=>!t.every(Number.isFinite)))throw Error('STL 需含 1～80000 个有效三角形')
 return tri
}
function fd37(e){
 try{
 let {n,L,T,er,sigma,mode,tri,f,P=0,stlUnit=0}=e.data,inner=n,N=n+2*P+1,Z=N*N,M=Z*N,D=L*.001/n,S=.55,c=299792458,dt=S*D/c,eta=376.7303137
 n+=2*P;let vec=()=>new Float64Array(M),ex=vec(),ey=vec(),ez=vec(),hx=vec(),hy=vec(),hz=vec(),ma=vec(),mb=vec(),mat=vec(),rows=[],nz=0
 if(tri){
 let min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
 for(let a of tri)a.forEach((v,i)=>{let j=i%3;min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v)})
 let edge=Math.max(...min.map((v,i)=>max[i]-v)),ratio=stlUnit?stlUnit*inner/L:inner*.45/edge,cuts=new Map();if(edge*ratio>inner*.9)throw Error('实体太大，请增加物理域边长，预留至少 5% 空间');if(edge*ratio<2)throw Error('模型过小，请提高网格分辨率')
 if(!isFinite(ratio))throw Error('网格尺寸为零')
 for(let a of tri){
 let [x,y,z,u,v,w,g,h,l]=a.map((m,j)=>n/2+(m-(min[j%3]+max[j%3])/2)*ratio)
 let den=(v-y)*(l-z)-(w-z)*(h-y);if(Math.abs(den)<1e-12)continue
 for(let j=Math.ceil(Math.min(y,v,h));j<=Math.max(y,v,h);j++)for(let k=Math.ceil(Math.min(z,w,l));k<=Math.max(z,w,l);k++){
 let b=((j-y+1e-6)*(l-z)-(k-z+1e-7)*(h-y))/den,q=((k-z+1e-7)*(v-y)-(j-y+1e-6)*(w-z))/den
 if(b<0||q<0||q+b>1)continue
 let key=j*N+k*Z;if(!cuts.has(key))cuts.set(key,[]);cuts.get(key).push(x+b*(u-x)+q*(g-x))
 }}
 for(let [key,a] of cuts){a.sort((a,b)=>a-b);for(let j=0;j+1<a.length;j+=2)for(let i=Math.ceil(a[j]);i<a[j+1];i++)mat[key+i]=mode===3?-1:1}
 }
 let mid=Math.floor(n/2),pos=mid*(N+Z),src=pos+P+Math.round(inner*.18),probe=pos+(mode?P+Math.round(inner*.82):mid)
 for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 let a=i+j*N+k*Z
 if(mode===1&&Math.hypot(i-mid,j-mid,k-mid)<inner*.2)mat[a]=1
 if(mode===2&&i===mid&&Math.abs(j-mid)<=inner/2&&Math.abs(k-mid)<=inner/2&&Math.hypot(j-mid,k-mid)>inner*.09)mat[a]=-1
 if(mat[a])nz++
 if(mat[a]===-1)continue
 let E=mat[a]?er:1,b=mat[a]?sigma*dt/(2*8.8541878128e-12*E):0
 ma[a]=(1-b)/(1+b);mb[a]=S/E/(1+b)
 if(!mode)ez[a]=Math.sin(Math.PI*i/n)*Math.sin(Math.PI*j/n)
 }
 if(tri&&(mat[src]||mat[probe]))throw Error('模型覆盖激励或探针，请增加物理域尺寸');if(tri&&!nz)throw Error('STL 无内部体素，请检查封闭性与分辨率')

 // Berenger split components. Matched electric and magnetic damping at staggered locations.
 const split=P?Array.from({length:6},vec):null
 function coeff(shift){
 let b=new Float64Array(N),q=new Float64Array(N)
 for(let j=0;j<N;j++){
 let u=Math.max(0,P-j-shift,j+shift-(n-P))/P
 let rate=4*Math.log(1e7)*S*u**3/(2*P)
 b[j]=Math.exp(-rate);q[j]=rate?S*(-Math.expm1(-rate))/rate:S
 }
 return [b,q]
 }
 const [bh,qh]=P?coeff(.5):[],[be,qe]=P?coeff(0):[]
 function pair(out,id,a,x,y,dx,dy,b,q){
 let a1=split[id],a2=out[a]-a1[a]
 a1[a]=b[x]*a1[a]+q[x]*dx
 out[a]=a1[a]+b[y]*a2+q[y]*dy
 }
 let period=1/(f*1e9*dt),cross=[],peak=0
 for(let t=1;t<=T;t++){
 for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0,a=k*Z+j*N;i<n;i++,a++){
 if(P&&(i<P||j<P||k<P||i>=n-P||j>=n-P||k>=n-P)){
 pair(hx,0,a,k,j,ey[a+Z]-ey[a],ez[a]-ez[a+N],bh,qh)
 pair(hy,1,a,i,k,ez[a+1]-ez[a],ex[a]-ex[a+Z],bh,qh)
 pair(hz,2,a,j,i,ex[a+N]-ex[a],ey[a]-ey[a+1],bh,qh)
 continue
 }
 hx[a]+=S*(ey[a+Z]-ey[a]-ez[a+N]+ez[a])
 hy[a]+=S*(ez[a+1]-ez[a]-ex[a+Z]+ex[a])
 hz[a]+=S*(ex[a+N]-ex[a]-ey[a+1]+ey[a])
 }
 for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0,a=k*Z+j*N;i<n;i++,a++){
 if(P&&(i<P||j<P||k<P||i>n-P||j>n-P||k>n-P)){
 if(j&&k)pair(ex,3,a,j,k,hz[a]-hz[a-N],hy[a-Z]-hy[a],be,qe)
 if(i&&k)pair(ey,4,a,k,i,hx[a]-hx[a-Z],hz[a-1]-hz[a],be,qe)
 if(i&&j)pair(ez,5,a,i,j,hy[a]-hy[a-1],hx[a-N]-hx[a],be,qe)
 continue
 }
 if(j&&k)ex[a]=ma[a]*ex[a]+mb[a]*(hz[a]-hz[a-N]-hy[a]+hy[a-Z])
 if(i&&k)ey[a]=ma[a]*ey[a]+mb[a]*(hx[a]-hx[a-Z]-hz[a]+hz[a-1])
 if(i&&j)ez[a]=ma[a]*ez[a]+mb[a]*(hy[a]-hy[a-1]-hx[a]+hx[a-N])
 }
 if(mode){let q=t/period-1.4;ez[src]+=Math.exp(-4*q*q)*Math.sin(2*Math.PI*q)}
 let v=ez[probe],prev=rows.at(-1)?.[1]
 if(!isFinite(v))throw Error('数值异常')
 if(prev<0&&v>=0)cross.push(t-v/(v-prev))
 rows.push([t*dt*1e9,v,ez[src]]);peak=Math.max(peak,Math.abs(v))
 if(t%50===0)postMessage({progress:100*t/T})
 }
 for(let i=0;i<M;i++){hx[i]/=eta;hy[i]/=eta;hz[i]/=eta}
 let calc=c*Math.SQRT2/(2*L*.001)*1e-9,meas=cross.length>=2?(cross.length-1)/(cross.at(-1)-cross[0])/dt*1e-9:null
 let fields=[ex,ey,ez,hx,hy,hz,mat]
 if(P)fields=fields.map(v=>{
 let m=inner+1,r=new Float64Array(m**3)
 for(let z=0;z<m;z++)for(let y=0;y<m;y++){let i=(z+P)*Z+(y+P)*N+P;r.set(v.subarray(i,i+m),z*m*m+y*m)}
 return r
 })
 postMessage({rows,N:inner+1,D,dt,mode,nz,peak,calc,meas,P,fields})
 }catch(e){postMessage({err:e.message})}
}
let field37
function slice37(){
 if(!field37)return
 let {N,fields:a}=field37,k=Math.round(+val('cut37')*(N-1)/100),ax=+val('axis37'),op=+val('component37'),values=[],pk=1e-30
 for(let j=N-1;j>=0;j--)for(let i=0;i<N;i++){
 let id=[i+j*N+k*N*N,i+k*N+j*N*N,k+i*N+j*N*N][ax],v=op<3?a[[2,0,1][op]][id]:op===5?a[6][id]:Math.hypot(...a.slice(op===3?0:3,op===3?3:6).map(x=>x[id]))
 pk=Math.max(pk,Math.abs(v));values.push([v,a[6][id]===-1])
 }
 let ctx=el('map37').getContext('2d'),h=490/N
 values.forEach(([v,m],i)=>{let t=Math.sqrt(Math.abs(v)/pk);ctx.fillStyle=m?'#899ab2':'hsl('+(v<0?205:40)+' 95% '+(6+t*60)+'%)';ctx.fillRect(i%N*h,Math.floor(i/N)*h,h+1,h+1)})
 el('text37').innerHTML=note('末帧 · 切片 '+k+' / '+(N-1))+note('蓝色负值，黄正值，灰色金属。各切面自动缩放。')+note('本截面绝对峰值 '+fmt(pk,6)+(op===4?' A/m':op===5?'':' V/m'))+note('探针与源位于中心轴。H 比 E 早半个时间步，分量按网格索引显示，未做空间插值。')
}
for(let k of ['cut37','component37','axis37'])el(k).oninput=slice37
btn('run37',async()=>{
 ensure();let [n,L,T,er,sigma,f]=nums35('n37 size37 steps37 eps37 sigma37 freq37'),mode=+val('geom37'),tri,P=+val('bc37')?num('pad37'):0
 if(!mode&&P)throw Error('TM110 校验需封闭边界，请选自由空间脉冲或切换 PEC')
 if(mode===3||mode===4){notice('读取 STL…');let file=el('mesh37').files[0];if(!file||file.size>15000000)throw Error('请选择 15 MB 内的 STL');tri=mesh37(await file.arrayBuffer())}
 ensure();field37=null;el('meta37').replaceChildren();el('plot37').replaceChildren();el('text37').replaceChildren();for(let k of ['map37','persp37'])el(k).getContext('2d').clearRect(0,0,900,550);notice('三维场求解中')
 let a=field37=await work('onmessage='+fd37.toString(),{n,L,T,er,sigma,mode,tri,f,P,stlUnit:[0,1,10,1000,25.4][+val("scaleSTL")]},r=>notice(fmt(r.progress,3)+'%'))
 metric35('meta37',{'外边界':P?'PML × '+P:'PEC','含边界单元':(n+2*P)**3,'单元':n**3,'时间步 ps':fmt(a.dt*1e12),'材料体素':a.nz,'探针峰值 V/m':fmt(a.peak),...(!mode?{'理论 GHz':fmt(a.calc),'实算 GHz':fmt(a.meas),'误差 %':a.meas?fmt(100*Math.abs(a.meas/a.calc-1)):'请延长时间'}:{'介质每波长格数':fmt(299792458/(f*1e9*Math.sqrt(mode===1||mode===4?er:1)*a.D))})})
 render37();slice37();chart35('plot37',a.rows,['探针 Ez','激励点 Ez'],'ns / V·m⁻¹')
 let poor=mode&&(299792458/(f*1e9*Math.sqrt(mode===1||mode===4?er:1)*a.D)<12||T*a.dt*f*1e9<3)
 notice(poor?'请加密网格或延长时间，脉冲分辨率不足':'完成 · 请用更细网格对比',!!poor)
})
btn('csv37',()=>{if(!field37)throw Error('先求解');csv('FieldProbe',['ns','Ez','source'],field37.rows)})
btn('vtk37',()=>{
 if(!field37)throw Error('先求解')
 let {N,D,fields:a}=field37
 let lines=['# vtk DataFile Version 3.0','PulseLab staggered fields','ASCII','DATASET STRUCTURED_POINTS','DIMENSIONS '+[N,N,N].join(' '),'ORIGIN 0 0 0','SPACING '+[D,D,D].join(' '),'POINT_DATA '+N**3]
 for(let j of [0,3]){lines.push('VECTORS '+(j?'H':'E')+' float');for(let i=0;i<N**3;i++)lines.push([a[j][i],a[j+1][i],a[j+2][i]].join(' '))}
 lines.push('SCALARS material float 1','LOOKUP_TABLE default',a[6].join('\n'));save('Field.vtk',lines.join('\n'))
})
el('page21').insertAdjacentHTML('beforeend',panel('三维场分布 · 探针和材料边界',line('<label>方位角<input type=range id=x_angle37 min=-180 max=180 value=33></label>','<label>仰角<input type=range id=x_pitch37 min=-85 max=85 value=23></label>','<label>幅度阈值 %<input type=range id=x_limit37 min=0 max=99 value=30></label>',pick('axisField37','场量',['Ez 正负','电场幅值','磁场幅值']))+'<canvas id=x_persp37 width=900 height=550 style="width:100%;background:#071526;border-radius:12px;touch-action:none"></canvas>'+note('按住拖动旋转。蓝 / 黄表示 Ez 负 / 正，浅灰色轮廓是材料表面。按幅值阈值抽样，仅显示末帧。')))
function render37(){
 if(!field37)return
 let {fields:a,N}=field37,n=N-1,ctx=el('persp37').getContext('2d'),A=+val('angle37')*Math.PI/180,B=+val('pitch37')*Math.PI/180,d=+val('limit37')/100,type=+val('axisField37'),step=Math.ceil(n/38),all=[],peak=1e-30
 function project(x,y,z){x=x/n-.5;y=y/n-.5;z=z/n-.5;let u=x*Math.cos(A)-y*Math.sin(A),v=x*Math.sin(A)+y*Math.cos(A);return [450+300*u,270-300*(z*Math.cos(B)-v*Math.sin(B)),v*Math.cos(B)+z*Math.sin(B)]}
 ctx.clearRect(0,0,900,550)
 for(let i=0;i<8;i++)for(let j of [1,2,4])if(!(i&j)){
 let fn=o=>project(o&1?n:0,o&2?n:0,o&4?n:0);ctx.strokeStyle='#386088';ctx.beginPath();ctx.moveTo(...fn(i).slice(0,2));ctx.lineTo(...fn(i+j).slice(0,2));ctx.stroke()
 }
 for(let k=0;k<n;k+=step)for(let j=0;j<n;j+=step)for(let i=0;i<n;i+=step){
 let l=i+j*N+k*N*N,u=type===0?a[2][l]:type===1?Math.hypot(a[0][l],a[1][l],a[2][l]):Math.hypot(a[3][l],a[4][l],a[5][l]),surface=a[6][l]&&[1,N,N*N,-1,-N,-N*N].some(o=>a[6][l+o]===0)
 all.push([...project(i,j,k),u,surface]);peak=Math.max(peak,Math.abs(u))
 }
 for(let [x,y,z,u,m] of all.sort((a,b)=>b[2]-a[2])){
 let f=Math.abs(u)/peak;if(!m&&f<d)continue
 ctx.globalAlpha=m?.37:.09+.55*f;ctx.fillStyle=m?'#cbd6dd':u<0?'#50baff':'#ffc251';let b=m?4:2+f*4;ctx.fillRect(x-b/2,y-b/2,b,b)
 }
 ctx.globalAlpha=1;ctx.font='17px Consolas';ctx.fillStyle='#b7eadd';ctx.fillText('peak '+fmt(peak)+(type===2?' A/m':' V/m'),25,32)
}
for(let k of ['angle37','pitch37','axisField37','limit37'])el(k).oninput=render37
let anchor37
el('persp37').onpointerdown=e=>{anchor37=[e.clientX,e.clientY,+val('angle37'),+val('pitch37')];el('persp37').setPointerCapture(e.pointerId)}
el('persp37').onpointermove=e=>{if(anchor37){let [x,y,a,b]=anchor37;el('angle37').value=a+e.clientX-x;el('pitch37').value=b+e.clientY-y;render37()}}
el('persp37').onpointerup=el('persp37').onpointercancel=()=>anchor37=null
