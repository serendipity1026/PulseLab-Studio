let scene38=[],rf38,ports38,bench38
const nav38=()=>line(...[24,25,26,21].map(i=>button('na'+i+'_'+Math.random(),names23[i])))
render(24,panel('多材料装配 · 物理域中心为原点',fields35(pick('preset38','场景',['自由空间短偶极子','介质叠层','介质球与金属反射板','磁介质双弛豫示例']),button('setScene','加载场景'),['grid38','每边格数',44,18,64,1],['len38','物理域 mm',120,5,10000],['pml38','PML 格数',6,4,12,1],['steps38','步数',480,100,2000,1],['amplitude40','场注入倍数',1,.000001,1e10],['fc38','中心 GHz',3,.01,1000])+
line('<label>端口 1 · x,y,z mm<input type=text id=x_portA value="-16,0,0"></label><label>端口 2 · x,y,z mm<input type=text id=x_portB value="16,0,0"></label>',button('solve38','求解装配场',true),button('farJump','远场 →'),button('sJump','S 参数 →'))+
note('端口沿 Z，自动吸附到最近电场边。远场仅使用第一个激励。几何、材料和端口由三个页面共用。')+div('geom38')+line(button('sceneSave','保存场景'),dataFile('sceneFile','.json'),button('sceneLoad','读取场景'),button('sceneClear','清空实体')))+
panel('实体与材料 · 后加入的材料优先',fields35(pick('shape38','几何',['长方体','球','圆柱','STL']),pick('mat38','材料',['自定义介质','FR-4 示例','PTFE 示例','理想导体','空气挖空']),pick('vector41','磁滞模式',['三维矢量耦合','独立轴']),pick('tensor40','磁导率',['各向同性','对角各向异性']),['my40','μY∞',1,1,1000],['mz40','μZ∞',1,1,1000],['sat40','饱和极化 T',0,0,3],['hk40','特征场 A/m',150,1,1e7],['hc40','磁滞半宽 A/m',30,0,1e7],['muInf','μ∞ / μX∞',1,1,1000],['muStep','Δμ',0,0,1000],['muTime','磁弛豫 ps',50,.01,1e8],['epsStep','Δε',0,0,1000],['epsTime','电弛豫 ps',50,.01,1e8],['eps38','ε∞',4.2,1,100],['cond38','电导率 S/m',.01,0,100],['cx38','X mm',0,-5000],['cy38','Y mm',0,-5000],['cz38','Z mm',-15,-5000],['width38','宽 / 直径 mm',50,.01],['height38','长 mm',40,.01],['depth38','厚 mm',10,.01],['angle38','绕 Z °',0,-360,360],dataFile('stl38','.stl'),button('add38','添加实体',true),button('apply38','更新选中'))+note('STL 按最长边缩放到指定宽度，再旋转平移。电、磁单极 Debye 模型。静态值等于高频值加增量。模型小于网格间距时可能消失。')+div('counts38')+div('probe38')+line(button('field38','在三维页旋转与导出 VTK'),button('matCsv','导出材料体素 CSV'))))
const shape38=['box','sphere','cylinder','stl'],keys38='grid38 len38 pml38 steps38 fc38'
let edit38=-1,version38=0
function reset38(){
 if(version38){clearD39();clear40();clearRF41()};version38++;rf38=ports38=null
 for(let k of ['feed39','counts38','probe38','farInfo','dir38','polar38','spInfo','spPlot','spTable','spPhase'])el(k)?.replaceChildren()
}
function geometry38(){
 reset38();edit38=-1
 el('geom38').innerHTML=scene38.length?table(['编号','材料','几何','中心 mm','宽 / 长 / 厚','ε∞ / Δε','μ∞ / Δμ','σ S/m','编辑'],scene38.map((o,i)=>[i+1,o.name,o.shape,[o.x,o.y,o.z].join(', '),[o.width,o.height,o.depth].join(' / '),o.metal?'PEC':[o.er,o.de||0].join(' / '),[(o.axes||[o.mu||1]).join(','),o.dm||0].join(' / ')+(o.sat?' · '+o.sat+' T':''),o.metal?'—':o.sigma,''])):note('当前为空域，直接求解或添加材料。')
 el('geom38').querySelectorAll('td:last-child').forEach((td,i)=>{
 td.innerHTML=button('ed'+i,'选择')+button('del'+i,'移除')+button('up'+i,'上移')
 btn('del'+i,()=>{scene38.splice(i,1);geometry38()})
 btn('up'+i,()=>{if(i){scene38.splice(i-1,0,scene38.splice(i,1)[0]);geometry38()}})
 btn('ed'+i,()=>{let o=scene38[i];edit38=i;for(let [k,v] of Object.entries({vector41:o.vector?0:1,tensor40:o.axes?1:0,my40:o.axes?.[1]??1,mz40:o.axes?.[2]??1,sat40:o.sat??0,hk40:o.hk??150,hc40:o.hc??30,muInf:o.mu??1,epsStep:o.de??0,muStep:o.dm??0,epsTime:o.te??50,muTime:o.tm??50,shape38:shape38.indexOf(o.shape),mat38:o.metal?3:0,eps38:o.er,cond38:o.sigma,cx38:o.x,cy38:o.y,cz38:o.z,width38:o.width,height38:o.height,depth38:o.depth,angle38:o.angle}))el(k).value=v;notice('选中实体 '+(i+1))})
 })
}
function object38(name,shape,x,y,z,width,height,depth,er,sigma,angle=0,metal=false){return {name,shape,x,y,z,width,height,depth,er,sigma,angle,metal}}
btn('setScene',()=>{
 let i=+val('preset38');scene38=i===3?[{...object38('磁介质','box',0,0,-12,44,44,13,2,0),mu:1.3,de:.5,dm:.8,te:45,tm:80}]:i===1?[object38('基板','box',0,0,-13,50,48,10,4.2,.01),object38('上层','box',0,0,-5,45,42,5,2.1,0)]:i===2?[object38('介质球','sphere',0,0,0,20,20,20,3,0),object38('金属板','box',0,-26,0,52,7,52,1,0,0,true)]:[]
 el('portA').value=i?'-20,0,4':'0,0,0';el('portB').value='20,0,4';geometry38()
})
el('mat38').onchange=()=>{let m=+val('mat38');if(m){el('sat40').value=0;el('tensor40').value=0;el('muInf').value=1;el('epsStep').value=el('muStep').value=0;el('eps38').value=[1,4.2,2.1,1,1][m];el('cond38').value=m===1?.01:0}}
async function put38(i){
 if(i<0)throw Error('请先选择实体')
 let m=+val('mat38'),a=object38(el('mat38').selectedOptions[0].textContent,shape38[+val('shape38')],...nums35('cx38 cy38 cz38 width38 height38 depth38 eps38 cond38 angle38'),m===3)
 if(m>=3){a.er=1;a.sigma=0}
 if(a.shape==='stl'){let f=el('stl38').files[0];if(f&&f.size>10000000)throw Error('请选择 10 MB 内的 STL');a.tri=f?mesh37(await f.arrayBuffer()):scene38[i]?.tri;if(!a.tri)throw Error('请选择 STL 文件');el('stl38').value=''}
 Object.assign(a,m>=3?{mu:1,de:0,dm:0,te:50,tm:50}:{mu:num('muInf'),de:num('epsStep'),dm:num('muStep'),te:num('epsTime'),tm:num('muTime')});if(m<3)Object.assign(a,law40());if(i>=24)throw Error('最多 24 个实体')
 scene38[i]=a;geometry38()
}
btn('add38',()=>put38(scene38.length));btn('apply38',()=>put38(edit38));btn('sceneClear',()=>{scene38=[];geometry38()})
function config38(){
 let [n,L,P,T,f]=nums35(keys38),ports=['portA','portB'].map(k=>val(k).trim().split(/[,，\s]+/).map(Number))
 if(ports.some(a=>a.length!==3||!a.every(Number.isFinite)))throw Error('每个端口需要三个坐标')
 if(T*.55*L*1e6/n/299792458*f<3)throw Error('时间窗太短，请增加步数')
 return {amplitude:num('amplitude40'),n,L,P,T,f,ports,objects:structuredClone(scene38),er:1,sigma:0,mode:5}
}
btn('sceneSave',()=>save('Scene38.json',config38()))
btn('sceneLoad',async()=>{
 let s=JSON.parse(await fileText('sceneFile'))
 if(!Array.isArray(s.objects)||s.objects.length>24||s.objects.some(o=>!valid40(o)||!valid39mat(o)||typeof o.name!=='string'||!shape38.includes(o.shape)||!['x','y','z','width','height','depth','angle','er','sigma'].every(k=>Number.isFinite(o[k]))||o.er<1||o.er>100||o.sigma<0||o.sigma>100||Math.min(o.width,o.height,o.depth)<=0||typeof o.metal!=='boolean'||o.shape==='stl'&&(!Array.isArray(o.tri)||o.tri.length>80000||o.tri.some(a=>a.length!==9||!a.every(Number.isFinite))))||!Array.isArray(s.ports)||s.ports.length!==2||s.ports.some(a=>a.length!==3||!a.every(Number.isFinite)))throw Error('场景文件格式无效')
 let v=[s.n,s.L,s.P,s.T,s.f];if(v.some((x,i)=>{let a=el(keys38.split(' ')[i]);return !Number.isFinite(x)||x<+a.min||x>+a.max||a.step==='1'&&!Number.isInteger(x)}))throw Error('网格参数越界')
 keys38.split(' ').forEach((k,i)=>el(k).value=v[i]);el('portA').value=s.ports[0].join(',');el('portB').value=s.ports[1].join(',');el('amplitude40').value=Number.isFinite(s.amplitude)?s.amplitude:1;scene38=s.objects;geometry38()
})
for(let k of [...keys38.split(' '),'portA','portB'])el(k).oninput=reset38
async function simulate38(cfg,job,active=0,z0=50){
 if(!cfg.cw&&job!=='field'&&cfg.objects.some(o=>o.sat))throw Error('请使用本页上方的非线性单音求解，宽带脉冲仅适合线性模型');ensure();let rev=version38
 notice('三维计算中…')
 let x=await work('onmessage='+fd38.toString(),{...cfg,job,active,z0},a=>notice((job==='ports'?'激励端口 '+(active+1):'三维场')+' · '+fmt(a.progress,3)+'%'),300000)
 if(rev!==version38)throw Error('参数已变化，请重新计算')
 return x
}
let assembled38
btn('solve38',async()=>{
 let s=config38(),r=await simulate38(s,'field');assembled38={r,version38}
 metric35('counts38',{'实体网格数':r.counts.join(' / ')||'空域','最短波长格数':fmt(r.minPPW),'时间步 ps':fmt(r.dt*1e12),'峰值 V/m':fmt(r.peak),'峰值磁极化 T':fmt(r.peakM40)})
 chart35('probe38',r.rows,['探针','源'],'ns / Ez');notice(r.minPPW<12?'网格偏粗，请加密':'场计算完成，可切换至三维视图',r.minPPW<12)
})
function assembled(){if(!assembled38||assembled38.version38!==version38)throw Error('请先求解当前装配场');return assembled38.r}
btn('field38',()=>{field37=assembled();show(21);el('meta37').textContent='多材料装配结果 · 此处重新求解会换成基础场景';render37();slice37();chart35('plot37',field37.rows,['探针','源'],'ns / Ez')})
btn('matCsv',()=>{let {fields,N}=assembled(),r=[];fields[7].forEach((v,i)=>{if(v)r.push([i%N,Math.floor(i/N)%N,Math.floor(i/N/N),v])});csv('Voxel',['i','j','k','material'],r)})
btn('farJump',()=>show(25));btn('sJump',()=>show(26))
geometry38()


render(25,panel('近场转远场 · 六面积分',line(button('goSceneF','编辑共享装配'),field('incW39','入射 W · 50 Ω',1,.000001,1e6),pick('angle40','积分角步长',['5°','10°']),button('refine40','双网格复核'),button('export40','导出收敛记录'),button('far38','求解方向图',true),pick('slice38','切面',['XZ','YZ','XY']),button('farCsv','导出复场 CSV'),button('absolute39','各方向增益与功率 CSV'),button('farJson','保存场景和结果'))+div('conv40')+div('farInfo')+div('feed39')+div('polar38')+div('dir38')+note('在中心频率对包围源与实体的六个面进行傅里叶累积，使用等效电、磁表面电流计算远区归一化方向图。方向性单位 dBi，功率按中心频率等效连续波计算，端口参考阻抗 50 Ω。积分 5° 或 10°，切面图 10°，θ 自 +Z，φ 自 +X 向 +Y。')))
function polar38(){
 if(!rf38)return
 let a=rf38.far.table.filter(x=>x[0]%10===0&&x[1]%10===0),k=+val('slice38'),pts=[],html=''
 for(let i=0;i<=360;i+=10){
 let j=i%360,t=k===2?90:Math.min(j,360-j),p=k===2?j:90*k+(j>180?180:0),v=a[t/10*36+p/10][2],r=150*Math.max(0,1+v/40)
 pts.push([i,v,230+r*Math.sin(i*Math.PI/180),185-r*Math.cos(i*Math.PI/180)])
 }
 for(let i=1;i<=4;i++)html+='<circle cx="230" cy="185" r="'+37.5*i+'" fill="none" stroke="#35546a"/><text x="'+(234+37.5*i)+'" y="180">'+(i*10-40)+'</text>'
 el('polar38').innerHTML='<svg viewBox="0 0 460 375">'+html+'<path d="M230 35V335M80 185H380" stroke="#5b798b"/><polyline fill="#43d8c52d" stroke="#62e7be" stroke-width="3" points="'+pts.map(x=>x.slice(2).join(',')).join(' ')+'"/><text x="218" y="23">'+(k===2?'+X':'+Z')+'</text><text x="393" y="190">'+(k===0?'+X':'+Y')+'</text><text x="8" y="362">−40 … 0 dB</text></svg>'
 draw('dir38',[{name:'相对峰值 dB',points:pts.map(x=>x.slice(0,2))}],'角度 °')
}
btn('goSceneF',()=>show(24));el('slice38').onchange=polar38
btn('far38',async()=>{
 let s={...config38(),angleStep:+val('angle40')?10:5},x=await simulate38(s,'far')
 rf38={s,...x};power39();metric35('farInfo',{'中心 GHz':s.f,'峰值方向性 dBi':fmt(x.far.dbi),'最短波长格数':fmt(x.minPPW),'采样方向':x.far.table.length})
 polar38();notice(x.minPPW<12?'网格较粗，需加密':'已完成 · 请核对能量与时窗收敛',x.minPPW<12)
})
btn('farCsv',()=>{if(!rf38)throw Error('请先求解');csv('FarField',['theta','phi','dB','dBi','Et_re','Et_im','Ep_re','Ep_im'],rf38.far.table)})
btn('farJson',()=>{if(!rf38)throw Error('请先求解');save('FarField.json',rf38)})
render(26,panel('双端口提取 · 双向独立激励',fields35(['z38','参考阻抗 Ω',50,1,1000],['bw38','半带宽 %',40,1,85],['points38','频率点数',51,5,301,1],button('goSceneS','编辑共享装配'),button('ports38','求解 S 矩阵',true),button('touch38','导出 .s2p'),button('portsCsv','复数 CSV'),button('raw38','场景与时域记录'))+div('spInfo')+div('spPlot')+div('spPhase')+div('spTable')+note('两个单网格 Z 向集总端口，端口平面在激励边。逐端口接入带内阻脉冲源，另一端匹配终接。半步电压与电流同步后按 V ± Z₀I 分解。结果包含端口自身响应，不是去嵌后的器件参数。')))
btn('goSceneS',()=>show(24))
const labelsS38=['S11','S21','S12','S22']
function spectrum38(s,r,z,bw,N){
 let {dt}=r[0],rows=[],strong=0,rec=0,passive=0
 for(let i=0;i<N;i++){
 let f=s.f*1e9*(1+bw*(2*i/(N-1)-1)),line=[f],power=Infinity
 for(let j=0;j<2;j++){
 let A=0,B=0,u=[0,0],v=[0,0]
 for(let a of r[j].signals){
 let p=2*Math.PI*f*a[0],x=Math.cos(p),y=-Math.sin(p),inc=a[1+2*j]+z*a[2+2*j]
 A+=inc*x;B+=inc*y
 for(let k=0;k<2;k++){let out=a[1+2*k]-z*a[2+2*k];u[k]+=x*out;v[k]+=y*out}
 }
 let d=A*A+B*B;strong=Math.max(strong,d);power=Math.min(power,d)
 if(!(d>1e-22))throw Error('激励频谱过弱，请调整频段')
 for(let k=0;k<2;k++)line.push((u[k]*A+v[k]*B)/d,(v[k]*A-u[k]*B)/d)
 }
 rows.push([...line,power])
 }
 if(rows.some(x=>x[9]<strong*1e-6))throw Error('带边激励过弱，请缩窄频段')
 for(let a of rows){
 a.pop();rec=Math.max(rec,Math.hypot(a[3]-a[5],a[4]-a[6]))
 let p=a[1]**2+a[2]**2+a[3]**2+a[4]**2,q=a[5]**2+a[6]**2+a[7]**2+a[8]**2
 let c=a[1]*a[5]+a[2]*a[6]+a[3]*a[7]+a[4]*a[8],d=a[1]*a[6]-a[2]*a[5]+a[3]*a[8]-a[4]*a[7]
 passive=Math.max(passive,(p+q+Math.hypot(p-q,2*c,2*d))/2)
 }
 return {rows,rec,passive,resolution:1e-9/(dt*s.T)}
}
for(let k of ['z38','bw38','points38'])el(k).oninput=()=>{ports38=null;for(let id of ['spInfo','spPlot','spPhase','spTable'])el(id).replaceChildren()}
btn('ports38',async()=>{
 clearD39();let s=config38(),[z,bw,n]=nums35('z38 bw38 points38'),r=[],rev=version38
 for(let j=0;j<2;j++)r.push(await simulate38(s,'ports',j,z))
 if(rev!==version38||z!==num('z38')||bw!==num('bw38')||n!==num('points38'))throw Error('配置已变化，请重新计算')
 let a=spectrum38(s,r,z,bw/100,n)
 ports38={s,z,r,...a}
 let db=(v,i)=>20*Math.log10(Math.max(1e-12,Math.hypot(v[1+2*i],v[2+2*i]))),lines=fn=>labelsS38.map((name,i)=>({name,points:a.rows.map(v=>[v[0]/1e9,fn(v,i)])}))
 metric35('spInfo',{'频率分辨率 GHz':fmt(a.resolution),'最大 |S21−S12|':fmt(a.rec),'最大功率比':fmt(a.passive),'最高频每波长格数':fmt(r[0].minPPW/(1+bw/100))})
 draw('spPlot',lines(db),'GHz / dB');draw('spPhase',lines((v,i)=>Math.atan2(v[2+2*i],v[1+2*i])*180/Math.PI),'GHz / 相位 °')
 el('spTable').innerHTML=table(['GHz',...labelsS38.map(x=>x+' dB')],a.rows.map(v=>[fmt(v[0]/1e9),...labelsS38.map((_,i)=>fmt(db(v,i)))]))
 let warn=a.passive>1.001||a.rec>.01||r[0].minPPW/(1+bw/100)<10
 notice(warn?'请检查网格、时窗或端口，存在精度风险':'已提取四项 S 参数。频点加密不提高时窗分辨率。',warn)
})
function portResult38(){if(!ports38)throw Error('请先提取 S 参数');return ports38}
btn('touch38',()=>{let {z,rows}=portResult38();save('PulseLab.s2p','! PulseLab 38 | lumped z edges | S11 S21 S12 S22\n# Hz S RI R '+z+'\n'+rows.map(a=>a.map(v=>v.toExponential(11)).join(' ')).join('\n')+'\n')})
btn('raw38',()=>save('Ports.json',portResult38()))
btn('portsCsv',()=>csv('Network',['Hz',...labelsS38.flatMap(x=>[x+'_re',x+'_im'])],portResult38().rows))
btn('bench37',async()=>{
 ensure();let [n,L,T,f,P]=nums35('n37 size37 steps37 freq37 pad37'),s={n,L,T,er:1,sigma:0,f,mode:5},t0=3/f+L*1e6/299792458
 if(T*.55*L*1e6/n/299792458<1.3*t0)throw Error('请延长时间窗')
 let rows=[];bench38=null
 for(let pad of [0,P]){let a=await work('onmessage='+fd37.toString(),{...s,P:pad},r=>notice((pad?'PML ':'PEC ')+fmt(r.progress)+'%'));if(!pad)rows=a.rows.map(x=>x.slice(0,2));else a.rows.forEach((x,i)=>rows[i].push(x[1]))}
 let tail=rows.filter(x=>x[0]>=t0),rms=k=>Math.sqrt(tail.reduce((a,x)=>a+x[k]**2,0)/tail.length),db=20*Math.log10(rms(2)/rms(1))
 if(!Number.isFinite(db))throw Error('尾波不可分辨')
 bench38={s,P,rows,t0,db};metric35('bm37',{'尾窗起点 ns':fmt(t0),'PEC RMS':fmt(rms(1)),'PML RMS':fmt(rms(2)),'尾波比 dB':fmt(db)})
 chart35('bp37',rows,['PEC','PML'],'ns / Ez');notice('独立自由空间算例，尾波比不是反射系数。')
})
btn('saveBench37',()=>{if(!bench38)throw Error('请先对照');save('Boundary.json',bench38)})

el('page22').insertAdjacentHTML('afterbegin',panel('多引脚贴片 · 板级器件',fields35(pick('family38','封装',['QFP','QFN + EP','SOIC / TSSOP','BGA 方焊盘','KiCad 矩形贴片']),['pinN38','外围脚数 / BGA 总数',32,4,256,1],['pitch38','脚距 mm',.8,.4,3],['span38','对边焊盘中心距 mm',9,2,65],['padW38','焊盘宽 mm',.4,.15,3],['padL38','焊盘长 mm',1.3,.15,5],['ep38','EP 边长 mm',4,.2,30],dataFile('icFile38','.kicad_mod'),button('insert38','添加芯片',true))+
note('没有板图时自动建板。QFN 裸焊盘另计，BGA 用平方数和焊盘宽度。尺寸是示例，请按数据手册修改。只建立板级连接。')+
'<details id=x_io38><summary>引脚分配与坐标表</summary><p>选择芯片后每行填写 脚号,网络号。NC 将分配独立网络。应用会清除走线。</p><textarea id=x_net38 rows=7></textarea>'+line(button('assignIC38','应用网络'),button('out38','全部引脚 CSV'),button('dropIC38','移除选中芯片'))+'</details>'))
function ic38(){let p=pcb39?.parts.find(a=>a.id===sel39);if(p?.t!=='IC')throw Error('请先选择外接芯片');return p}
function guard38(){if(pcb39?.parts.find(a=>a.id===sel39)?.t==='IC')throw Error('芯片请使用贴片编辑器')}
function sync38(p){el('net38').value=p?.t==='IC'?p.pins.map((n,i)=>p.smd.pads[i][0]+', '+n).join('\n'):''}
function assign38(a){
 let used=new Set([...(pcb39?.parts||[]).flatMap(p=>p.pins),...a]),j=9999
 return a.map(n=>{if(n!==null)return n;while(used.has(j))j--;if(j<0)throw Error('网络号已用尽');return j--})
}
btn('insert38',async()=>{
 let [n,d,s,w,l,e]=nums35('pinN38 pitch38 span38 padW38 padL38 ep38'),k=+val('family38'),pads=[],name=['QFP','QFN_EP','SO','BGA_SQ','Imported'][k],rounded=false
 if(k===4){let x=padsMod37(await fileText('icFile38'));pads=x.rows;rounded=x.rounded}
 else if(k===3){
 let m=Math.sqrt(n);if(!Number.isInteger(m))throw Error('请输入平方数，如 64 或 256')
 for(let i=0;i<n;i++)pads.push(['ABCDEFGHJKLMNPRT'[Math.floor(i/m)]+(i%m+1),(i%m-(m-1)/2)*d,(Math.floor(i/m)-(m-1)/2)*d,w,w])
 }else{
 let m=n/(k===2?2:4);if(!Number.isInteger(m))throw Error('各边脚数须相同')
 for(let i=0;i<n;i++){
 let x=-s/2,y=(i%m-(m-1)/2)*d,a=l,b=w
 for(let j=0;j<Math.floor(i/m)*(k===2?2:1);j++){[x,y]=[y,-x];[a,b]=[b,a]}
 pads.push([i+1,x,y,a,b])
 }
 if(k===1)pads.push(['EP',0,0,e,e])
 }
 let smd={name:name+'_'+pads.length,side:0,pads}
 if(!validSmd(smd,pads.length))throw Error('请核对尺寸和脚号')
 for(let [i,a] of pads.entries())for(let b of pads.slice(i+1))if([1,2].every(j=>Math.abs(a[j]-b[j])<(a[j+2]+b[j+2])/2-1e-8))throw Error('焊盘 '+a[0]+' 与 '+b[0]+' 重叠，请调整中心距或尺寸')
 let {X,Y}=cfg39(),pins=assign38(pads.map(()=>null))
 if(pcb39?.parts.length>=400)throw Error('板图器件已满')
 if(pcb39)memo39();else pcb39={format:'PulseLabPCB1',parts:[],routes:[],vias:[]}
 let i=1;while(pcb39.parts.some(p=>p.id==='IC'+i))i++
 sel39='IC'+i;pcb39.parts.push({id:sel39,t:'IC',x:Math.round(X/2),y:Math.round(Y/2),r:0,pins,smd})
 invalidate39();paint39();check39();notice(rounded?'圆角已按外接矩形处理':'已放在板中心，可拖动定位并展开引脚分配',rounded)
})
btn('assignIC38',()=>{
 let p=ic38(),m=new Map
 for(let row of val('net38').trim().split('\n')){
 let a=row.trim().split(/[,，\s]+/),[id,n]=a
 if(a.length!==2||m.has(id)||! /^(NC|N?\d{1,4})$/i.test(n))throw Error('请检查 '+row)
 m.set(id,n.toUpperCase()==='NC'?null:+n.replace(/^N/i,''))
 }
 let v=p.smd.pads.map(a=>m.get(String(a[0])))
 if(v.includes(undefined)||v.length!==m.size)throw Error('脚号缺失或多余')
 let pins=assign38(v);memo39();p.pins=pins;invalidate39();paint39();check39()
})
btn('dropIC38',()=>{let p=ic38();memo39();pcb39.parts.splice(pcb39.parts.indexOf(p),1);invalidate39();sel39=pcb39.parts[0]?.id||'';if(sel39)paint39();else{pcb39=null;for(let k of ['board39','sel39','pin39','status39'])el(k).replaceChildren();sync38()}})
btn('out38',()=>{require39();csv('Pins',['part','pin','net','x_mm','y_down_mm','side'],pcb39.parts.flatMap(p=>pins39(p).map(([k],i)=>[p.id,k,'N'+p.pins[i],...point39(p,i).map(mm39),p.smd?face39[p.smd.side]:'THT'])))})





function play40(h,w,o){return Math.max(h-o.hc,Math.min(w,h+o.hc))}
function pol40(h,w,o){return o.sat*Math.tanh((.25*h+.75*play40(h,w,o))/o.hk)}

function law40(){
 let [mu,y,z,sat,hk,hc]=nums35('muInf my40 mz40 sat40 hk40 hc40')
 return {vector:!+val('vector41'),axes:+val('tensor40')?[mu,y,z]:undefined,sat,hk,hc}
}
function valid40(o){return (o.axes===undefined||Array.isArray(o.axes)&&o.axes.length===3&&o.axes.every(x=>Number.isFinite(x)&&x>=1&&x<=1000))&&(o.sat===undefined||Number.isFinite(o.sat)&&o.sat>=0&&o.sat<=3&&Number.isFinite(o.hk)&&o.hk>=1&&Number.isFinite(o.hc)&&o.hc>=0)}
el('page24').insertAdjacentHTML('beforeend',panel('准静态 B–H 磁滞 · 使用当前编辑框',fields35(['hmax40','峰值 A/m',1200,1,1e7],pick('axis40','方向',['X','Y','Z']),button('demo40','填写非线性示例'),button('bh40','计算回线',true),button('bhCsv40','回线 CSV'))+div('bhInfo40')+div('bhPlot40')+note('示例只填参数。点击添加实体后求解装配场。下方回线为单轴截面。三维场可选矢量耦合或独立轴的有记忆 play 算子和 tanh 饱和项，25% 可逆分量。极化设零关闭非线性，半宽设零关闭磁滞。各向异性沿全局轴，线性 Debye 增量各向相同。')))
function bh40(){
 let o=law40(),m=(o.axes?.[+val('axis40')]??num('muInf'))+num('muStep'),max=num('hmax40'),w=0,rows=[],loss=0
 for(let i=0;i<=2400;i++){
 let h=max*Math.sin(i*Math.PI/400),p=pol40(h,w,o),b=1.2566370614359173e-6*m*h+p
 w=play40(h,w,o)
 if(i>=1600){if(rows.length)loss+=(rows.at(-1)[0]+h)*.5*(b-rows.at(-1)[1]);rows.push([h,b,p])}
 }
 return {loss,rows}
}
btn('demo40',()=>{for(let [k,v] of Object.entries({mat38:0,vector41:0,tensor40:1,muInf:1.1,my40:1.3,mz40:1.5,sat40:.001,hk40:300,hc40:30,muStep:0,epsStep:0,eps38:1.2,cond38:0,amplitude40:1e7,width38:24,height38:24,depth38:12,cx38:0,cy38:0,cz38:-14,shape38:0}))el(k).value=v;reset38();el('bh40').click()})
btn('bh40',()=>{
 let {rows,loss}=bh40(),b=Math.max(...rows.map(r=>Math.abs(r[1]))),path=rows.map(([x,y])=>(300+260*x/num('hmax40'))+','+(160-135*y/b)).join(' ')
 metric35('bhInfo40',{'峰值 B T':fmt(b),'回线面积 J/m³':fmt(loss),'剩磁幅值 T':fmt(Math.abs(rows[400][1]))})
 el('bhPlot40').innerHTML='<svg style="max-height:340px;width:100%;background:#10283f" viewBox="0 0 600 320"><path stroke="#789" d="M300 0V320M0 160H600"/><polyline points="'+path+'" fill="none" stroke="#4ce5cc" stroke-width="3"/><g fill="white"><text x="310" y="20">B / T</text><text x="522" y="183">H / A·m⁻¹</text></g></svg>'
})
btn('bhCsv40',()=>csv('BH',['H_A_m','B_T','J_T'],bh40().rows))
let refined40
function clear40(){refined40=null;el('conv40').replaceChildren()}
el('amplitude40').oninput=reset38
el('angle40').onchange=reset38
btn('refine40',async()=>{
 let s=config38(),n=Math.min(64,Math.ceil(s.n*.7)*2)
 if(n===s.n)throw Error('初始网格请小于 64')
 clear40()
 let result=[],rev=version38
 for(let grid of [s.n,n]){
 let cfg={...s,n:grid,T:Math.ceil(s.T*grid/s.n),angleStep:5,P:Math.min(12,Math.ceil(s.P*grid/s.n))}
 if(cfg.T>2000)throw Error('请缩短初始时窗')
 let {far,dt,minPPW}=await simulate38(cfg,'far')
 if(rev!==version38)throw Error('装配已改变')
 result.push({cfg,dt,minPPW,dbi:far.dbi,eff:far.feed.eff,RperM2:far.feed.radiationR/(s.L*.001/grid)**2,feed:far.feed})
 }
 let [a,b]=result
 let extra={},limit={};if(!s.objects.length){for(let k of ['dbi','eff','RperM2'])limit[k]=b[k]+(b[k]-a[k])/((n/s.n)**2-1);extra={'空域二阶外推 dBi':fmt(limit.dbi),'外推效率 %':fmt(100*limit.eff),'外推能量误差 %':fmt(100*Math.abs(limit.eff-1))}}refined40={result,limit}
 metric35('conv40',{'复核网格':s.n+' → '+n,'方向性变化 dB':fmt(b.dbi-a.dbi),'单位电流矩功率变化 %':fmt(100*(b.RperM2/a.RperM2-1)),'细网格效率 %':fmt(b.eff*100),...extra})
 notice('双网格保持时窗近似相同，比较归一化电流矩。端口长度与吸附位置会变化。常规结果单独求解。')
})
btn('export40',()=>{if(!refined40)throw Error('请先复核');save('Convergence.json',refined40)})




function vector41(H,w,o,J,W){
 let a=H[0]-w[0],b=H[1]-w[1],c=H[2]-w[2],r=Math.sqrt(a*a+b*b+c*c),q=r>o.hc?1-o.hc/r:0,u=0
 for(let i=0;i<3;i++){W[i]=w[i]+q*(H[i]-w[i]);J[i]=.25*H[i]+.75*W[i];u+=J[i]*J[i]}
 u=Math.sqrt(u);let f=u?o.sat*Math.tanh(u/o.hk)/u:o.sat/o.hk
 for(let i=0;i<3;i++)J[i]*=f
}

function valid39mat(o){return ['mu','de','dm','te','tm'].every((k,i)=>o[k]===undefined||Number.isFinite(o[k])&&o[k]>=[1,0,0,.01,.01][i]&&o[k]<=(i>2?1e8:1000))}
function power39(){
 if(!rf38)return
 let w=num('incW39'),{feed:a,dbi}=rf38.far,ok=a.eff>0&&a.eff<=1&&a.accepted<=1
 let ideal=rf38.s.objects.length===0&&Math.abs(a.eff-1)<.03;rf38.cw={ideal,incidentW:w,acceptedW:w*a.accepted,radiatedW:w*a.radiated,gain:ideal?dbi:ok?dbi+10*Math.log10(a.eff):null,realized:dbi+10*Math.log10(a.radiated),valid:ok}
 metric35('feed39',{'接受 W':fmt(w*a.accepted),'辐射 W':fmt(w*a.radiated),'效率 %':a.eff?fmt(100*a.eff)+(ok?'':' 超限'):'能量异常','增益 dBi':ideal?fmt(dbi)+' 空域理论效率':ok?fmt(rf38.cw.gain):'请加密','实现增益 dBi':fmt(rf38.cw.realized),'辐射电阻 Ω':fmt(a.radiationR)})
}
el('incW39').onchange=power39
btn('absolute39',()=>{if(!rf38)throw Error('请先计算');power39();let a=rf38.cw;csv('Gain',['theta','phi','W_per_sr','gain_dBi','realized_dBi'],rf38.far.table.map(([t,p,d,v])=>[t,p,a.radiatedW*10**(v/10)/(4*Math.PI),a.gain==null?'':d+a.gain,d+a.realized]))})

el('page26').insertAdjacentHTML('afterbegin',panel('参考面去嵌 · 保留原始数据',fields35(pick('srcD39','数据',['当前仿真','导入 S2P']),dataFile('measD39','.s2p'),pick('modeD39','夹具',['匹配线延时与损耗','左右夹具 S2P']),['leftPs','左 ps',0,0,1e6],['rightPs','右 ps',0,0,1e6],['leftDb','左 dB',0,0,60],['rightDb','右 dB',0,0,60])+line('左夹具',dataFile('leftD39','.s2p'),'右夹具',dataFile('rightD39','.s2p'),button('de39','计算去嵌',true),button('saveD39','保存去嵌 S2P'))+note('夹具均按从左到右的端口顺序，阻抗与频点须一致。支持 Touchstone 1.x RI / MA / DB。匹配线填写单程量。')+div('infoD39')+div('plotD39')))
function parseD39(text){
 let data=text.toUpperCase().replace(/!.*/g,'').trim(),head=data.match(/^#\s*(HZ|KHZ|MHZ|GHZ)\s+S\s+(RI|MA|DB)\s+R\s+([\d.E+-]+)[ \t]*\r?$/m)
 if(!head||!(+head[3]>0))throw Error('需要标准 S2P 选项行与参考阻抗')
 let x=data.replace(head[0],'').trim().split(/\s+/).map(Number),rows=[]
 if(x.length%9||!x.every(Number.isFinite))throw Error('S2P 数据格式错误')
 for(let i=0;i<x.length;i+=9){
 let a=[x[i]*({HZ:1,KHZ:1e3,MHZ:1e6,GHZ:1e9})[head[1]]]
 if(a[0]<0||a[0]<=rows.at(-1)?.[0])throw Error('频率须递增')
 for(let j=1;j<9;j+=2){let u=x[i+j],v=x[i+j+1],m=head[2]==='DB'?10**(u/20):u,t=v*Math.PI/180
 a.push(...(head[2]==='RI'?[u,v]:[m*Math.cos(t),m*Math.sin(t)]))}
 rows.push(a)
 }return {z:+head[3],rows}
}
function unfixture39(row,l,r){
 const pair=a=>[1,3,5,7].map(i=>a.slice(i,i+2)),mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],sub=([a,b],[c,d])=>[a-c,b-d],div=(a,[x,y])=>{let m=x*x+y*y;if(!(m>1e-20))throw Error('夹具或逆矩阵接近奇异');return mul(a,[x/m,-y/m])}
 let [a,b,c,d]=pair(row),[e,f,g,h]=pair(l),[i,j,k,m]=pair(r)
 let A=div(sub(a,e),g),B=div(c,g),C=div(b,j),D=div(sub(d,m),j)
 let neg=([x,y])=>[-x,-y],U=sub(f,mul(neg(h),A)),V=mul(neg(h),B),W=mul(neg(i),C),X=sub(k,mul(neg(i),D)),det=sub(mul(U,X),mul(V,W))
 let result=[row[0],...[ [A,X,B,W],[C,X,D,W],[A,V,B,U],[C,V,D,U] ].flatMap(([p,q,s,t])=>div(sub(mul(p,q),mul([-s[0],-s[1]],t)),det))]
 if(!result.every(Number.isFinite))throw Error('去嵌数值异常')
 return result
}
let deData39
function clearD39(){deData39=null;el('infoD39').replaceChildren();el('plotD39').replaceChildren()}
el('page26').addEventListener('input',clearD39)
btn('de39',async()=>{
 clearD39()
 let src=+val('srcD39')?parseD39(await fileText('measD39')):portResult38(),{z,rows}=src,fixtures=+val('modeD39')?await Promise.all(['leftD39','rightD39'].map(async k=>parseD39(await fileText(k)))):null
 let [lp,rp,ld,rd]=nums35('leftPs rightPs leftDb rightDb')
 if(fixtures?.some(a=>a.z!==z||a.rows.length!==rows.length))throw Error('夹具阻抗或频点数不匹配')
 let out=rows.map((row,i)=>{
 let f=row[0],line=(ps,db)=>{let a=-2*Math.PI*f*ps*1e-12,m=10**(-db/20),x=m*Math.cos(a),y=m*Math.sin(a);return [f,0,0,x,y,x,y,0,0]}
 if(fixtures?.some(a=>Math.abs(a.rows[i][0]-f)>1e-9*Math.max(1,f)))throw Error('夹具频率不匹配')
 return unfixture39(row,...(fixtures?fixtures.map(a=>a.rows[i]):[line(lp,ld),line(rp,rd)]))
 })
 let db=a=>20*Math.log10(Math.max(1e-15,Math.hypot(a[3],a[4])))
 draw('plotD39',[rows,out].map((arr,i)=>({name:i?'去嵌 S21':'原始 S21',points:arr.map(a=>[a[0]/1e9,db(a)])})),'GHz / dB')
 metric35('infoD39',{'频点':out.length,'参考 Ω':z,'首点 S21 dB':fmt(db(out[0])),'首点相位 °':fmt(Math.atan2(out[0][4],out[0][3])*180/Math.PI)})
 deData39={z,rows:out}
})
btn('saveD39',()=>{if(!deData39)throw Error('请先去嵌');save('DUT.s2p','# Hz S RI R '+deData39.z+'\n'+deData39.rows.map(r=>r.join(' ')).join('\n')+'\n')})


el('page22').insertAdjacentHTML('afterbegin',panel('芯片内部行为 · 独立时域试验','<details id=x_icLab39><summary>展开控制器、驱动和保护试验</summary>'+fields35(pick('chipMode39','架构',['电压环 PWM 控制器','峰值电流模式控制器','半桥栅极驱动器']),['vddIC','VDD V',12,0,40],['uvIC','欠压开启 V',8,1,40],['refIC','基准 V',1,0.01,5],['freqIC','频率 kHz',200,10,2000],['deadIC','死区 ns',80,0,5000],['delayIC','传播 ns',30,0,5000],['limIC','限流 V',.8,.01,5],['rgIC','驱动 Ω',4,.1,500],['cgIC','栅电容 nF',3,.01,1000],['dutyIC','指令 %',45,1,99],['tempIC','温度 °C',25,-50,250],['ssIC','软启动 μs',10,0,1000],['gainIC','误差增益',3,.01,100],['blankIC','消隐 ns',60,0,2000])+
line(button('linkIC','绑定选中芯片'),button('runIC','运行内部行为',true),button('saveIC','时域 CSV'),button('modelIC','保存模型'),dataFile('modelFileIC','.json'),button('readIC','载入模型'))+
note('默认使用内部激励，可独立运行。绑定时按下列顺序填写物理脚号。绑定只记录 PCB 网络映射。外部波形逐行输入 t(μs),VDD,EN,FB,CS,IN,温度，按前值保持，EN 和 IN 用 0 或 1，时间从零递增。')+
'<label>VDD / GND / EN / FB / CS / IN / HO / LO<input id=x_icPins39 type=text value="1,2,3,4,5,6,7,8"></label><div id=x_linkInfo39></div><textarea id=x_waveIC rows=4 style="width:100%" placeholder="留空使用启动、过流和恢复测试"></textarea>'+div('icMetrics39')+div('icPlot39')+div('icLogic39')+note('通用功能模型，欠压回差 0.5 V，150 °C 关断、130 °C 恢复。HO、LO 为相对各自源极的栅压。无晶体管级寄生、功率级反馈或厂商专用逻辑。')+'</details>'))
const icKeys39='vddIC uvIC refIC freqIC deadIC delayIC limIC rgIC cgIC dutyIC tempIC ssIC gainIC blankIC'
let traceIC39,boundIC39
function link39(p){
 let ids=val('icPins39').split(/[,，\s]+/),map=ids.map(id=>p.pins[p.smd.pads.findIndex(a=>String(a[0])===id)])
 if(ids.length!==8||new Set(ids).size!==8||map.includes(undefined))throw Error('需要 8 个不同的有效脚号')
 if(map[0]===map[1]||map[6]===map[7])throw Error('电源或输出短接')
 el('linkInfo39').textContent=p.id+'  '+map.map((n,i)=>'VDD GND EN FB CS IN HO LO'.split(' ')[i]+' → N'+n).join('   ')
 return {id:p.id,ids,map}
}
btn('linkIC',()=>{boundIC39=link39(ic38())})
function configIC39(){return {mode:+val('chipMode39'),values:nums35(icKeys39),pins:val('icPins39'),wave:val('waveIC'),binding:boundIC39}}
function runChip39({mode,values,wave}){
 let [supply,uv,ref,f,dead,delay,lim,rg,cg,duty,temp,ss,gain,blank]=values,period=1e6/f
 let data=wave.trim()?wave.trim().split('\n').map(s=>s.trim().split(/[,，\s]+/).map(Number)):[]
 if(data.some((a,i)=>a.length!==7||!a.every(Number.isFinite)||(i?a[0]<=data[i-1][0]:a[0]!==0)||a[1]<0||a[1]>60||![0,1].includes(a[2])||![0,1].includes(a[5])))throw Error('请检查外部波形格式')
 let n=Math.max(400,Math.ceil(period/2)),dt=period/n,steps=16*n
 if(dead+delay>=period||blank>=period)throw Error('请减小死区、传播延时或消隐时间')
 let rows=[],q=[],ix=0,uvok=false,hot=false,prev=false,started=0,latch=false,trip=0,h=0,l=0,cmd=0,last=0,wait=0,overlap=0,alpha=-Math.expm1(-dt/(rg*cg))
 for(let i=0;i<steps;i++){
 let t=i*dt,cycle=Math.floor(i/n),ph=i%n/n
 while(ix+1<data.length&&data[ix+1][0]*1000<=t)ix++
 let [_,v,en,fb,cs,input,Tc]=data[ix]||[0,supply,cycle>0,ref*.82,lim*(cycle===10?3:.85)*ph,ph<duty/100,temp]
 uvok=v>=(uvok?uv-.5:uv);hot=Tc>=(hot?130:150)
 let on=uvok&&en&&!hot
 if(!prev&&on)started=t
 if(!on||!prev||i%n===0)latch=false
 prev=on
 let soft=ss?Math.min(1,(t-started)/(ss*1000)):1,control=Math.max(0,Math.min(.95,(ref-fb)*gain,soft)),high=mode===2?input:mode===1?ph<.95:ph<control
 if(on&&!latch&&ph*period>=blank&&cs>=(mode===1?lim*control:lim)){latch=true;if(mode!==1)trip++}
 if(mode===1&&on&&ph*period>=blank&&cs>=lim&&latch!==2){if(latch===true)trip++;latch=2}let req=!on?0:latch?(mode===1&&latch!==2?-1:0):high?1:-1
 if(!on){q=[];cmd=0;last=0}
 else{
 if(req!==last){q.push([t+delay,req]);last=req}
 while(q.length&&q[0][0]<=t){cmd=q.shift()[1];wait=t+dead}
 }
 let H=cmd===1&&t>=wait,L=cmd===-1&&t>=wait
 h+=((H?v:0)-h)*alpha;l+=((L?v:0)-l)*alpha
 if(h>2&&l>2)overlap+=dt
 rows.push([t/1000,h,l,+H,+L,+!!on,+!!latch,fb,cs,v,+hot,+uvok])
 }
 return {rows,trip,overlap,dt}
}
el('icLab39').oninput=e=>{traceIC39=null;if(e.target===el('icPins39')){boundIC39=null;el('linkInfo39').replaceChildren()}for(let k of ['icMetrics39','icPlot39','icLogic39'])el(k).replaceChildren()}
btn('runIC',()=>{
 if(boundIC39){let p=pcb39?.parts.find(p=>p.id===boundIC39.id);if(!p)throw Error('请重新绑定芯片');boundIC39=link39(p)}
 let {rows,trip,overlap,dt}=runChip39(configIC39());traceIC39=rows
 metric35('icMetrics39',{'步长 ns':fmt(dt),'限流次数':trip,'双栅超过 2V 时长 ns':fmt(overlap),'使能占比 %':fmt(rows.reduce((a,r)=>a+r[5],0)*100/rows.length)})
 let thin=rows.filter((_,i)=>!(i%Math.max(1,Math.floor(rows.length/9000))))
 chart35('icPlot39',thin.map(a=>a.slice(0,3)),['HO','LO'],'μs / V')
 chart35('icLogic39',thin.map(a=>[a[0],a[5],a[6],a[10]]),['使能','限流','热关断'],'μs')
})
btn('saveIC',()=>{if(!traceIC39)throw Error('请先运行');csv('Gate',['us','HO','LO','H','L','enable','trip','FB','CS','VDD','hot','uvok'],traceIC39)})
btn('modelIC',()=>save('IC39.json',configIC39()))
btn('readIC',async()=>{
 let a=JSON.parse(await fileText('modelFileIC')),keys=icKeys39.split(' ')
 if(![0,1,2].includes(a.mode)||!Array.isArray(a.values)||a.values.length!==keys.length||keys.some((k,i)=>!Number.isFinite(a.values[i])||a.values[i]<+el(k).min||a.values[i]>+el(k).max)||typeof a.wave!=='string'||typeof a.pins!=='string')throw Error('模型无效')
 el('chipMode39').value=a.mode;keys.forEach((k,i)=>el(k).value=a.values[i]);el('waveIC').value=a.wave;el('icPins39').value=a.pins;el('icPins39').dispatchEvent(new Event('input',{bubbles:true}));notice('参数已载入，如需板图映射请重新绑定')
})



el('page24').insertAdjacentHTML('beforeend',panel('材料频率响应 · 当前编辑框',line(button('disp39','计算复介电常数与磁导率'),button('dispCsv39','频谱 CSV'))+div('epsPlot39')+div('muPlot39')+note('频率范围为中心频率的 0.1 至 3 倍。损耗采用正值，ε 含电导项。电、磁各一个 Debye 极点。理想导体无此曲线。')))
function dispersion39(){
 if(+val('mat38')===3)throw Error('请选择介质')
 let [e,m,de,dm,te,tm,s,f]=nums35('eps38 muInf epsStep muStep epsTime muTime cond38 fc38')
 if(+val('mat38')===4){e=m=1;de=dm=s=0}
 return Array.from({length:117},(_,i)=>{
 let g=f*(.1+i*.025),w=2*Math.PI*g*1e9,x=w*te*1e-12,y=w*tm*1e-12
 return [g,e+de/(1+x*x),de*x/(1+x*x)+s/(8.8541878128e-12*w),m+dm/(1+y*y),dm*y/(1+y*y)]
 })
}
btn('disp39',()=>{let rows=dispersion39();chart35('epsPlot39',rows.map(r=>r.slice(0,3)),['ε 实部','ε 损耗'],'GHz');chart35('muPlot39',rows.map(r=>[r[0],r[3],r[4]]),['μ 实部','μ 损耗'],'GHz')})
btn('dispCsv39',()=>csv('Debye',['GHz','eps_real','eps_loss','mu_real','mu_loss'],dispersion39()))
