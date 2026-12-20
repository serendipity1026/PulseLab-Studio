// Dedicated passive-port benchmark. No arbitrary netlist is accepted by this certificate.
function bridge51(p){
 const {m,phase,kp,ki,leak,R,Cgd,ms}=p
 if(![0,1,2].includes(m)||![[phase,0,1.4],[kp,0,20],[ki,1,1e5],[leak,1,1e5],[R,.25,100],[Cgd,1,2000],[ms,.01,3]].every(([x,l,h])=>Number.isFinite(x)&&x>=l&&x<=h))throw Error('参数不在可证明范围')
 const a=['PulseLab 51 passive port '+['DAB','LLC','CLLC'][m],
 'Vbus src 0 48','Rin src bus 0.1','Cin bus 0 22u','Co out 0 100u','Rload out 0 '+R,
 'Cz z 0 1u','Bz 0 z I=1e-6*('+ki+'*(12-v(out))-'+leak+'*v(z))',
 'Bport 0 out I='+kp+'*(12-v(out))+v(z)',
 'Lr pa av 12u','Rr av '+(m?'ct':'ma')+' 0.12','Lm ma ai 90u','Rm ai pb 0.08','Ex ma pb sx ret 3','Fx sx ret Ex -3']
 if(m)a.push('Cr ct ma 211n','Rcr ct ma 1meg')
 if(m===2)a.push('L2 sx s1 1.33333333333u','R2 s1 s2 0.025','C2 s2 ac 1899n','Rc2 s2 ac 1meg')
 else a.push('Rx sx ac 0.025')
 for(const [j,x] of ['pa','pb','ac','ret'].entries())for(const hi of [true,false]){
  const id=x+(hi?'h':'l'),d=hi?(j<2?'bus':'out'):x,s=hi?x:'0',g='g'+id,sign=hi===(j%2===0)?1:-1
  const v='v('+d+','+s+')',u='(v('+g+','+s+')-3)'
  a.push('Bgate'+id+' '+g+' '+s+' V=5*(1+tanh(12*('+sign+'*sin(628318.5307179586*time-'+(j<2?0:phase)+')-0.05)))',
   'Cgs'+id+' '+g+' '+s+' 700p','Cds'+id+' '+d+' '+s+' 200p','Cgd'+id+' '+g+' '+d+' '+Cgd+'p',
   'Goff'+id+' '+d+' '+s+' '+d+' '+s+' 10u',
   'Bmos'+id+' '+d+' '+s+' I=2*(max(0,'+u+')^2-max(0,'+u+'-'+v+')^2)+40*min(0,'+v+'+0.65)')
 }
 a.push('.options method=gear reltol=0.0001 bypass=0 itl4=250','.save v(bus) v(out) v(z) i(Lr) i(Lm) v(pa) v(pb) v(ac) v(ret)'+(m?' v(ct,ma)':'')+(m===2?' i(L2) v(s2,ac)':''),'.tran 10n '+ms+'m 0 5n uic','.end','')
 const rates={'输入电容':20/22e-6,'输出与负载':2*(1/R+kp)/1e-4,'积分器':2*leak,'八组漏源电容':2e-5/((200+Cgd)*1e-12),'原边电感':.24/12e-6,'励磁支路':.16/90e-6}
 if(m)rates['原边谐振电容']=2e-6/211e-9
 if(m===2){rates['副边电感']=.05/1.33333333333e-6;rates['副边谐振电容']=2e-6/1899e-9}
 return {schema:'PulseLab-passive-port-51',p,rates,beta:1,deck:a.join('\n'),scope:'Incremental energy of the prescribed-gate square-law benchmark only. No vendor or phase-PI certification.'}
}
function proof51(host){
 host.innerHTML=panel('全局收敛 · 八管开关基准',note('三种固定移相、主动双桥模型。理想栅压驱动，平方律沟道、分段体二极管和线性三端电容。输出接可供能的理想受控电流源，使用泄漏 PI。它会参与供电，不能用本例估算效率。')+
 fields35(pick('m51','拓扑',['DAB','LLC','CLLC']),['phase51','固定移相 rad',.18,0,1.4],['kp51','Kp A/V',.3,0,20],['ki51','Ki A/(V·s)',1200,1,1e5],['leak51','泄漏 /s',1000,1,1e5],['load51','负载 Ω',3,.25,100],['cgd51','Cgd pF',40,1,2000],['ms51','时窗 ms',.12,.01,3])+
 line(button('cert51','生成证书',true),button('cirp51','导出同模型 CIR'),button('json51','保存证书'),button('sim51','两初态瞬态复核'))+div('law51')+div('traj51')+div('wave51')+
 '<details><summary>查看证明与适用范围</summary>'+note('同一时钟的两条解具有相同栅源电压。漏源差分电容为 Cds + Cgd，固定驱动引起的位移电流在相减时消去。平方律沟道对漏压单调，体二极管单调，每管还有 10 μS 并联电导。')+
 note('取 EΔ 为所有物理电容与电感的差分储能之和，另加 Δz²/(2Ki)。输出注入电流的交叉项 +ΔvΔz 与控制器的 −ΔzΔv 抵消。理想变压器不贡献净功率。逐项比较耗散与储能，得到 EΔ′ ≤ −β EΔ。')+
 note('在线性约束的相容状态空间上，正电容和串联电阻给出正常的有限维状态方程。时间周期为 10 μs。负耗散与有界的周期激励排除有限时逃逸，单周期映射在能量范数下严格收缩，存在唯一周期解。只适用于此生成器。完整 TI BSIM、原移相 PI、非线性电容与控制饱和不在范围内。')+'</details>')+
 panel('保留原控制器',note('要分析常规移相 PI，请在器件模型中展开「非平均八管电路」。未通过充分条件时只能保留已证的储能界。')+line(button('old51','移相 PI 分析'),button('real51','厂商管闭环联仿')))
 const input=()=>{
  const [phase,kp,ki,leak,R,Cgd,ms]=nums35('phase51 kp51 ki51 leak51 load51 cgd51 ms51')
  return bridge51({m:+val('m51'),phase,kp,ki,leak,R,Cgd,ms})
 }
 function cert(){
  const r=input()
  el('law51').innerHTML=note('仅此模型已证全局指数趋近唯一同周期响应。统一能量衰减下界为 1 /s，保守界不代表实际调节速度。')+table(['差分储能项','耗散系数 / 储能系数 (1/s)'],Object.entries(r.rates).map(([k,v])=>[k,fmt(v)]))
  return r
 }
 stress51(host)
 el("m51").closest("section").oninput=()=>{for(const k of ['law51','traj51','wave51'])el(k).replaceChildren()}
 btn('cert51',cert);btn('cirp51',()=>save('Passive-port.cir',cert().deck));btn('json51',()=>save('Certificate51.json',cert()))
 btn('old51',()=>{open(20);el('energy44').open=true;el('energy44').scrollIntoView()})
 btn('real51',()=>{open(20);el('vendor43').open=true;el('vendor43').scrollIntoView()})
 btn('sim51',async()=>{
  ensure();const r=cert(),runs=[]
  el('wave51').replaceChildren();el('traj51').textContent='正在验证两组初始状态…'
  try{
   for(const v of [0,18]){
    const d=await singleNg(r.deck.replace('Co out 0 100u','Co out 0 100u ic='+v))
    const t=d.data[0].values,y=d.data.find(x=>x.name==='v(out)').values
    if(Math.abs(t.at(-1)-r.p.ms*.001)>1e-10||!y.every(Number.isFinite))throw Error('波形未完成')
    runs.push({name:'初值 '+v+' V',points:Array.from(t,(s,i)=>[s*1000,y[i]])})
   }
   if(input().deck!==r.deck)throw Error('参数已更改')
   draw('wave51',runs,'ms / V')
   el('traj51').textContent='末端输出差 '+fmt(Math.abs(runs[0].points.at(-1)[1]-runs[1].points.at(-1)[1]))+' V。两条轨迹只作数值检查。'
  }catch(e){el('traj51').textContent=String(e)}
 })
}

function stress51(host){
 host.insertAdjacentHTML('beforeend',panel('厂商管闭环 · 多初态搜索',
 note('取器件模型页的八管网表，改变输出电容初压与积分器初值。每组都做半步复核。异常、超限与轨迹分离可用于反驳假设，全部通过也不构成全局证明。')+
 line(pick('bridge51','TI 预设',['DAB','LLC','CLLC']),button('load51','填入 TI 八管短测'),button('search51','运行当前桥路',true),button('history51','保存实验记录'))+div('job51')+div('run51')+div('graph51')))
 let history
 btn('load51',()=>{
  el('iso41').value=val('bridge51')
  if(!model38.some(x=>x.name.toUpperCase()==='CSD19536KCS'))throw Error('请先在「器件精度」读取本机 TI 库')
  el('ti44').click();el('ms41').value=.08;notice('已载入 80 μs 启动短测，使用示例阻尼。')
  el('job51').textContent='已设置 '+['DAB','LLC','CLLC'][+val('bridge51')]+' · 80 μs · 示例高频阻尼和浮动电容归一化。未验证高侧器件准确度。'
 })
 btn('history51',()=>{if(!history)throw Error('先运行');save('Bridge-starts.json',history)})
 btn('search51',async()=>{
  ensure()
  if(+val('side43')!==1||+val('iso41')>2)throw Error('需要 DAB、LLC 或 CLLC 且替换全部桥臂')
  const src=isoDeck41().replace(/^\.save .*$/m,'.save v(plout) v(plcmd) i(lr)'),T=num('ms41')*.001,V=num('goal41'),tag=revision
  if(!/Cout plout 0 \S+ ic=0/.test(src)||!src.includes('Cint plint 0 1u ic=0'))throw Error('初态节点不匹配')
  const record=history={model:current38().name,hash:hash38,mode:val('vMode43'),bridge:val('iso41'),T,V,additionalLoss:val('loss44'),temperature:num('temp38'),stepCapNs:num('dtV43'),shuntOhm:num('hf44'),pcbPf:num('pcb44'),fixture:src.split(/^\.temp/m)[0],cases:[]}
  el('run51').replaceChildren();el('graph51').replaceChildren()
  const controls=[el('search51'),el('load51'),el('bridge51')]
  controls.forEach(x=>x.disabled=true)
  try{
   for(const [v,z] of [[0,0],[V,0],[V*1.2,.4]]){
    if(tag!==revision)break
    const deck=src.replace(/(Cout plout 0 \S+ ic=)0/,(_,prefix)=>prefix+v).replace('Cint plint 0 1u ic=0','Cint plint 0 1u ic='+z)
    const a={v,z,runs:[]};record.cases.push(a)
    try{
     for(const net of [deck,halve(deck)]){
      el('job51').textContent='初始输出 '+v+' V · '+(a.runs.length?'半步':'基准')+' · 计算中'
      const d=await singleNg(net),s=Object.fromEntries(d.data.map(x=>[x.name.toLowerCase(),x.values])),t=d.data[0].values,y=s['v(plout)'],i=s['i(lr)']
      if(Math.abs(t.at(-1)-T)>1e-7*T||!y.every(Number.isFinite)||!i.every(Number.isFinite))throw Error('计算未完成')
      const w=Array.from(t,(x,j)=>[x,y[j],0,0,0])
      const avg=u=>Array.from({length:401},(_,j)=>sample51(w,T*(u+j/4000))[1]).reduce((x,y)=>x+y,0)/401
      const mean=avg(.9)
      a.runs.push({mean,drift:Math.abs(mean-avg(.8)),peak:i.reduce((m,x)=>Math.max(m,Math.abs(x)),0),max:y.reduce((m,x)=>Math.max(m,x),0),trace:Array.from({length:401},(_,j)=>[T*j*2500,sample51(w,T*j/400)[1]])})
     }
     const [coarse,fine]=a.runs
     a.delta=Math.abs(coarse.mean-fine.mean)
     a.status=a.delta>V*.01?'步长敏感':fine.max>V*1.2+1e-6?'输出越界':fine.drift>V*.01?'仍在漂移':Math.abs(fine.mean-V)>V*.05?'偏离参考':'未发现阈值越界'
    }catch(err){a.status=err.message}
    el('run51').innerHTML=table(['初压 V','积分初值','均值 V','两窗差 V','半步差 V','峰值 A','诊断'],record.cases.map(x=>[fmt(x.v),x.z,fmt(x.runs[1]?.mean),fmt(x.runs[1]?.drift),fmt(x.delta),fmt(x.runs[1]?.peak),x.runs.length===2?x.status:'中断 · 见导出日志']))
    draw('graph51',record.cases.filter(x=>x.runs.length===2).map(x=>({name:fmt(x.v)+' V',points:x.runs[1].trace})),'μs / V')
   }
   el('job51').textContent=(tag===revision?'结束':'已停止')+' · '+record.model+' · '+['DAB','LLC','CLLC'][+record.bridge]+' · '+fmt(T*1e6)+' μs · '+(record.additionalLoss==='1'?'有附加阻尼':'无附加阻尼')+' · 时窗内检查，非稳态结论'
  }finally{controls.forEach(x=>x.disabled=false)}
 })
}
