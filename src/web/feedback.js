el('page20').insertAdjacentHTML('afterbegin',panel('开关电源闭环 · ngspice 联立瞬态',fields35(pick('amp40','误差放大器',['通用 BJT 差分级','已解析厂商子电路']),pick('top40','功率级',['Buck','Boost']),['vin40','输入 V',12,1,80],['vo40','目标 V',5,.5,120],['l40','电感 μH',47,1,5000],['c40','电容 μF',100,1,5000],['freq40','开关 kHz',100,10,500],['rl40','初始负载 Ω',10,.5,500],['end40','后段负载 Ω',5,.5,500],['rc40','补偿 kΩ',.65,.01,100],['cc40','补偿 nF',68,.1,5000],['stop40','时长 ms',2,.1,10])+
line('<label>按子电路声明顺序填写网络<input id=x_order40 type=text value="ref fb vp vn comp"></label>',button('presetBuck40','Buck 算例'),button('presetBoost40','Boost 算例'),button('ti40','从本机加载 LM741'),button('loop40','运行闭环',true),button('double40','半步复核'),button('deck40','导出 CIR'),button('log40','保存波形与网表'),button('csvLoop40','全向量 CSV'))+
note('厂商模式先在下方解析库并选中入口。ref 同相，fb 反相，vp / vn 为 ±15 V，comp 为输出。支持额外引脚接 0 或已有网络。半程改变负载。温度取下方设置。')+div('summary40')+div('out40')+div('scope40')+div('internal40')))
let lastLoop40
function deck40(half=false){
 let [v,target,l,c,f,r,end,rc,cc,ms]=nums35('vin40 vo40 l40 c40 freq40 rl40 end40 rc40 cc40 stop40'),boost=+val('top40'),amp=+val('amp40'),period=1000/f
 if(boost?target<=v:target>=v)throw Error('请核对升降压目标')
 if(ms*f>800)throw Error('请将时长缩短到 800 个周期以内')
 let model='Q1 a fb tail p40\nQ2 b ref tail p40\nQ3 a a vn n40\nQ4 b a vn n40\nIt vp tail 200u\nQ5 comp b vn n40\nIc vp comp 1m\nRout comp 0 100k\nCm comp b 180p\n.model p40 PNP(Bf=200 Vaf=100)\n.model n40 NPN(Bf=200 Vaf=100)'
 if(amp){
 let o=current38(),order=val('order40').trim().toLowerCase().split(/[,\s]+/)
 if(o.type!=='X'||order.length!==o.pins.length||order.some(k=>! /^(ref|fb|vp|vn|comp|0|in|out|sw|gate|ramp)$/.test(k))||!['ref','fb','comp'].every(k=>order.includes(k)))throw Error('请核实子电路入口和映射')
 model='Xctrl '+order.join(' ')+' '+o.name+'\n'+source38.replace(/^EOS\s+7 1 POLY\(1\) 16 49 1E-3 1\s*$/im,'Beos 7 1 V=0.001+v(16,49)').replace(/^F6\s+50 99 POLY\(1\) V6 450U 1\s*$/im,'Bf6 50 99 I=450u+i(V6)')
 }
 let low=boost?'0':'sw'
 return ['PulseLab closed loop','Vbus in 0 '+v,'Vpos vp 0 15','Vneg vn 0 -15','Vref ref 0 PWL(0 0 '+ms*.35+'m '+target/2+')','Dmin 0 comp clamp40','Dmax comp maxp clamp40','Vmax maxp 0 4.5','.model clamp40 D(Is=1e-9 Rs=1)','Rtop out fb 10k','Rbot fb 0 10k','Rcomp comp z '+rc+'k','Ccomp z fb '+cc+'n','Cf comp fb 330p',model,
 'Vramp ramp 0 pulse(0 5 0 '+(period-.04)+'u 20n 20n '+period+'u)',
 'Bdrive drv '+low+' V=5+5*tanh(8*(v(comp)-v(ramp)))','Rg drv gate 10','Cg gate '+low+' 500p',
 'Mpower '+(boost?'sw':'in')+' gate '+low+' '+low+' pm40 W=1m L=1u','.model pm40 nmos(level=1 vto=2 kp=.01 lambda=.001 rd=.015 rs=.015)',
 ...(boost?['Cds sw 0 250p','Rsn sw ns 10','Csn ns 0 1n']:[]),'Dfree '+(boost?'sw out':'0 sw')+' df40','.model df40 D(Is=1n Rs=.02 N=1.1 Cjo=50p)',
 'Lmain '+(boost?'in':'sw')+' lx '+l+'u','Rl lx '+(boost?'sw':'out')+' .06','Resr out co .12','Cmain co 0 '+c+'u','Vload ld 0 pwl(0 '+1/r+' '+ms*.5+'m '+1/r+' '+(ms*.5+.001)+'m '+1/end+')','Bload out 0 I=v(out)*v(ld)',
 boost?'.options method=gear reltol=.0003 bypass=0 itl4=200':'.options method=gear reltol=.0003','.temp '+num('temp38'),'.save v(out) v(comp) v(gate) v(sw) i(Lmain) v(fb) v(ref) v(ramp) '+(amp&&current38().name.toUpperCase()==='LM741'?'v(xctrl.5) v(xctrl.6)':amp?'':'v(a) v(b)'),
 '.tran '+period/(half?100:50)+'u '+ms+'m 0 '+period/(half?100:50)+'u','.end',''].join('\n')
}
async function solveLoop40(half){
 ensure();let src=deck40(),target=num('vo40'),runs=[];lastLoop40=null
 for(let d of half?[src,deck40(true)]:[src]){
 notice('联立求解中…');let {data,log}=await singleNg(d)
 let t=data[0].values,v=data.find(x=>/^(v\()?out\)?$/i.test(x.name))?.values
 if(!v)throw Error(data.map(a=>a.name).join(' '))
 let end=t.at(-1),sum=0,dur=0,min=Infinity,max=-Infinity
 for(let i=1;i<t.length;i++)if(t[i]>.9*end){let dt=t[i]-t[i-1];sum+=dt*(v[i]+v[i-1])/2;dur+=dt;min=Math.min(min,v[i]);max=Math.max(max,v[i])}
 runs.push({data,avg:sum/dur,ripple:max-min,log})
 }
 if(src!==deck40())throw Error('参数已修改')
 let {data,avg,ripple}=runs.at(-1),t=data[0].values
 let plot=(id,re)=>{let traces=data.slice(1).filter(a=>re.test(a.name)).map(a=>({name:a.name,points:t.map((v,i)=>[v*1e3,a.values[i]])}));if(traces.length)draw(id,traces,'ms');else el(id).replaceChildren()}
 plot('out40',/out|ref|fb/i);plot('scope40',/comp|ramp|lmain/i);plot('internal40',/xctrl|^v\([ab]\)$/i)
 metric35('summary40',{'末段均值 V':fmt(avg),'目标偏差 %':fmt((avg/target-1)*100),'末段峰峰 V':fmt(ripple),'半步差 V':half?fmt(Math.abs(avg-runs[0].avg)):'未复核','采样点':t.length})
 lastLoop40={src,runs};notice(Math.abs(avg/target-1)>.05?'跟踪偏差较大，请调整补偿与时长':'求解完成，仍需检查瞬态与纹波')
}
btn('loop40',()=>solveLoop40(false));btn('double40',()=>solveLoop40(true));btn('deck40',()=>save('Loop.cir',deck40()));btn('log40',()=>{if(!lastLoop40)throw Error('请先求解');save('Loop.json',lastLoop40)})





btn('ti40',()=>{
 const file=document.createElement('input')
 file.type='file';file.accept='.lib,.mod,.cir,.txt'
 file.onchange=async()=>{
  try{
   const f=file.files[0];if(!f)return
   const text=await f.text()
   if(!/^\s*\.subckt\s+lm741\s/im.test(text))throw Error('需要含 LM741 子电路的明文模型')
   await load38([[f.name,text]])
   const i=model38.findIndex(x=>x.name.toUpperCase()==='LM741');if(i<0)throw Error('未找到 LM741')
   el('model38').value=i;defaults38();el('amp40').value=1;el('order40').value='ref fb vp vn comp'
   notice('已选中 LM741，请根据本机库核对五个引脚的次序。')
  }catch(err){notice(String(err))}
 };file.click()
})
btn('csvLoop40',()=>{if(!lastLoop40)throw Error('请先仿真');let d=lastLoop40.runs.at(-1).data;csv('Loop',d.map(a=>a.name),d[0].values.map((_,i)=>d.map(a=>a.values[i])))})


for(let boost of [0,1])btn(boost?'presetBoost40':'presetBuck40',()=>{
 for(let [k,v] of Object.entries({top40:boost,vin40:boost?5:12,vo40:boost?9:5,l40:47,c40:100,freq40:100,rl40:boost?30:10,end40:boost?20:5,rc40:.65,cc40:68,stop40:boost?6:2}))el(k).value=v
 notice('已填入功率级与补偿参数，保留当前放大器')
})

el('page20').insertAdjacentHTML('afterbegin',panel('隔离电源与通用闭环 · ngspice',fields35(pick('iso41','拓扑',['DAB 移相','LLC 调频','CLLC 调频','画布 / 通用 PWM','自定义闭环网表']),button('preset41','填入算例'),['bus41','输入 V',48,1,1000],['goal41','目标 V',12,.1,1000],['ratio41','原副匝比',3,.1,100],['freq41','基频 kHz',100,1,2000],['lr41','原边串联 μH',12,.1,5000],['cr41','原边谐振 nF',211,1,1e5],['lm41','励磁 μH',90,.1,1e5],['co41','输出 μF',100,1,1e5],['ra41','初载 Ω',6,.1,1e4],['rb41','后载 Ω',3,.1,1e4],['kp41','Kp',.14,0,100],['ki41','Ki /s',1700,0,1e6],['ms41','时长 ms',4,.05,50])+
line(button('run41','运行闭环',true),button('half41','半步复核'),button('cir41','导出 CIR'),button('csv41','波形 CSV'),button('edit41','送 SPICE 编辑'))+
note('开关函数桥，功率级与 PI 同步积分。DAB 调节副边相位，LLC / CLLC 在谐振点以上调频。CLLC 副边 L 和 C 按匝比平方折算。半程切换负载。')+
'<details id=x_general41><summary>通用闭环接口</summary><button id=x_senseBoard41>读取探头和驱动</button><p id=x_boardInfo41></p><p>画布模式用输出节点差反馈，选择一路或多路脉冲源，负号表示互补。自定义模式使用下方 SPICE 页的完整瞬态网表，保存 v(out) 并包含反馈回路。</p><label>输出正负节点<input id=x_sense41 value="4 0"></label><label>受控器件<input id=x_gate41 value="W1"></label></details>'+div('m41')+div('gates42')+div('v41')+div('i41')))
function base42(){
 let k=+val('iso41'),[v,y,n,f,l,c,m,co,r,b,p,g,t]=nums35('bus41 goal41 ratio41 freq41 lr41 cr41 lm41 co41 ra41 rb41 kp41 ki41 ms41')
 if(k===4)return netlist()
 if(t*f>1200)throw Error('单次最多 1200 个基频周期')
 let header=['PulseLab feedback','Vtarget plref 0 PWL(0 0 '+t*.22+'m '+y+')','Ebuf plbuf 0 plout 0 1','Rflt plbuf plfiltered 1k','Cflt plfiltered 0 10n','Berr plerr 0 V=(v(plref)-v(plfiltered))/'+y,
 'Cint plint 0 1u ic=0','Rint plint 0 1G','Bint 0 plint I='+g*1e-6+'*(v(plerr)+2*(v(plcmd)-v(plraw)))','Braw plraw 0 V=v(plint)+'+p+'*v(plerr)','Bcmd plcmd 0 V=max(0,min(1,v(plraw)))',
 'Bosc 0 plang I='+f*.001+'*'+(k===1||k===2?'(2.8-1.8*v(plcmd))':'1'),'Cosc plang 0 1u ic=0','Rosc plang 0 1G']
 let step=1000/f/65,tail=['.options method=gear reltol=.0005 itl4=100','.tran '+step+'u '+t+'m 0 '+step+'u uic','.end']
 if(k===3){
 let nodes=val('sense41').trim().split(/\s+/),gates=val('gate41').trim().toUpperCase().split(/[ ,]+/),used=new Set
 if(nodes.length!==2||nodes.some(x=>!/^\d+$/.test(x))||nodes[0]===nodes[1])throw Error('请填写两个不同的 SPICE 节点')

 let original=convert(board.doc).split('\n').slice(1).filter(x=>!/^\.options|^\.tran|^\.end$/i.test(x))
 for(let x of original){
 let a=x.match(/^V(\w+) (\S+) (\S+) PULSE\((\S+) (\S+)/i),id=a?.[1].toUpperCase()
 if(a&&(gates.includes(id)||gates.includes('-'+id))){
 let inv=gates.includes('-'+id);used.add(id)
 x='Bctl'+id+' '+a[2]+' '+a[3]+' V='+a[4]+'+('+a[5]+'-('+a[4]+'))*(.5+'+(inv?'-.5':'.5')+'*tanh(50*(v(plcmd)-acos(cos(6.28318530718*v(plang)))/3.14159265359)))'
 }
 header.push(x)
 }
 if(used.size!==gates.length)throw Error('未找到全部 PWM 源，请核对画布器件编号')
 header[5]='Berr plerr 0 V=(v(plref)-v(plfiltered)-1.8*(v(plfiltered)-v(plslow)))/'+y;header.push('Eslow pltemp 0 plfiltered 0 1','Rslow pltemp plslow 1k','Cslow plslow 0 47n');return [...header,'Efb plout 0 '+nodes.join(' ')+' 1','.save v(plout) v(plcmd) v(plref)',...tail].join('\n')+'\n'
 }
 let a=[...header,'Vbus bus 0 '+v,'Bpri pri 0 V=v(bus)*tanh(25*sin(6.28318530718*v(plang)))','Lr pri tank '+l+'u','Rser tank rs .12','Lm '+(k?'mag':'pri')+' 0 '+m+'u','Rmag mag 0 1meg',
 'Cout plout 0 '+co+'u ic=0','Vload ld 0 pwl(0 '+1/r+' '+t*.5+'m '+1/r+' '+(t*.5+.002)+'m '+1/b+')','Bload plout 0 I=v(plout)*v(ld)']
 if(!k)a.push('Vdet rs mag 0','Bsec mag 0 V='+n+'*v(plout)*v(pol)','Bpol pol 0 V=tanh(25*sin(6.28318530718*v(plang)-1.5*v(plcmd)))','Brec 0 plout I='+n+'*i(Bsec)*v(pol)')
 else{
 a.push('Cr rs mag '+c+'n','Ex mag 0 sec ret '+n,'Fx sec ret Ex '+(-n),'Rref ret 0 100meg')
 if(k===2)a.push('Lsec sec ls '+l/n/n+'u','Csec ls cs '+c*n*n+'n','Rsec cs ac .025')
 else a.push('Rsec sec ac .025')
 a.push('D1 ac plout d41','D2 ret plout d41','D3 0 ac d41','D4 0 ret d41','.model d41 D(Is=1u Rs=.025 N=1.1 Cjo=25p)','Cpar ac ret 200p')
 }
 return [...a,'.save v(plout) v(plcmd) v(plref) v(pri) i(Lr)',...tail].join('\n')+'\n'
}
let isoData41
async function isoRun41(double){
 ensure();isoData41=null;for(let id of ['m41','v41','i41','gates42'])el(id).replaceChildren()
 let src=isoDeck41(),goal=num('goal41'),runs=[]
 for(let deck of double?[src,halve(src)]:[src]){
 let {data}=await singleNg(deck),time=data[0].values,output=data.find(a=>/^v\((plout|out)\)$/i.test(a.name))?.values
 if(!output)throw Error('需要输出向量 v(out)')
 let end=time.at(-1),min=Infinity,max=-Infinity,area=0,d=0
 for(let i=1;i<time.length;i++)if(time[i]>.9*end){let dt=time[i]-time[i-1];d+=dt;area+=dt*(output[i]+output[i-1])/2;min=Math.min(min,output[i]);max=Math.max(max,output[i])}
 runs.push({data,time,avg:area/d,pp:max-min})
 }
 if(src!==isoDeck41())throw Error('参数已修改')
 let {data,time,avg,pp}=runs.at(-1)
 isoData41=data;if(+val('iso41')<3&&!+val('level42'))gateReview42(data)
 metric35('m41',{'末段均值 V':fmt(avg),'目标误差 %':fmt(100*(avg/goal-1)),'末段峰峰 V':fmt(pp),'半步差 V':double?fmt(Math.abs(avg-runs[0].avg)):'未复核'})
 for(let k of [0,1]){
 let series=data.slice(1).filter(x=>+(!/out|ref/i.test(x.name))===k&&(!k||+val('iso41')>2||['v(pri)','v(secview)','i(lr)','i(vbus)','v(plcmd)'].includes(x.name.toLowerCase()))).slice(0,5).map(x=>({name:x.name,points:isoPlot42(time,x.values)}))
 if(series.length)draw(k?'i41':'v41',series,'ms')
 }
 notice(Math.abs(avg/goal-1)>.05?'跟踪偏差大，请检查工作范围和补偿':'完成，请复核负载突变和纹波')
}
btn('preset41',()=>{let k=+val('iso41');if(k===3){el('senseBoard41').click();el('kp41').value=.35;el('ki41').value=850;el('ms41').value=4;return}if(k===4)throw Error('自定义网表请在 SPICE 页编辑');let values=[48,12,3,100,12,211,90,100,6,3,k?.55:.14,k?8500:1700,4];'bus goal ratio freq lr cr lm co ra rb kp ki ms'.split(' ').forEach((x,i)=>el(x+'41').value=values[i])})
btn('run41',()=>isoRun41(false));btn('half41',()=>isoRun41(true));btn('cir41',()=>save('Closed.cir',isoDeck41()))
btn('edit41',()=>{let src=isoDeck41();if((val('models').trim()||val('net')!==rc)&&!confirm('覆盖 SPICE 编辑区？'))return;el("models").value="";modelList();setNet(src,null);show(0)})
btn('csv41',()=>{let d=isoData41;if(!d)throw Error('请先运行');csv('Closed',d.map(x=>x.name),d[0].values.map((_,i)=>d.map(x=>x.values[i])))})





btn('senseBoard41',()=>{
 let d=board.doc,{nodes}=boardCore().network(d),ids=d.parts.filter(a=>['P','W','S'].includes(a.t)).map(a=>a.id),probe=d.probes.find(p=>p.mode==='V')
 if(!ids.length)throw Error('画布中无 PWM、驱动或受控开关')
 el('gate41').value=ids[0]
 if(probe)el('sense41').value=[nodes[probe.at]+1,probe.ref?nodes[probe.ref]+1:0].join(' ')
 el('boardInfo41').textContent='可选 '+ids.join(' / ')+(probe?'，已读取首个电压探头':'，请手填输出节点')+'。执行前请检查极性。'
})
el('iso41').onchange=()=>{
 let k=+val('iso41')
 el('general41').open=k>=3
 for(let x of ['bus','ratio','lr','lm','co','cr','ra','rb','kp','ki','ms','freq'])el(x+'41').disabled=k===4||k===3&&!['kp','ki','ms','freq'].includes(x)||k===0&&x==='cr'
}
el('iso41').onchange()
