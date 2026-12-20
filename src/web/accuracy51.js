// Each sample contains seconds, external drain V, model Vgs, supply A and gate A.
function sample51(rows,t){
 let lo=0,hi=rows.length-1
 if(t<=rows[lo][0])return rows[lo]
 if(t>=rows[hi][0])return rows[hi]
 while(hi-lo>1){let mid=(lo+hi)>>1;if(rows[mid][0]<=t)lo=mid;else hi=mid}
 const a=rows[lo],b=rows[hi]
 return a.map((x,i)=>x+(b[i]-x)*(t-a[0])/(b[0]-a[0]))
}
function stats51(rows,v){
 if(rows.length<10||rows[0][0]>1e-9||Math.abs(rows.at(-1)[0]-1e-6)>1e-12||
 rows.some((x,i)=>x.length!==5||!x.every(Number.isFinite)||i&&x[0]<rows[i-1][0]))throw Error('波形无效或未算到 1 μs')
 function integral(j,l,h){
  const a=[sample51(rows,l),...rows.filter(x=>x[0]>l&&x[0]<h),sample51(rows,h)]
  return a.slice(1).reduce((s,x,i)=>s+(x[j]+a[i][j])*(x[0]-a[i][0])/2,0)
 }
 function crossing(level,rising){
  const vl=v*level
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i]
   if(b[0]<(rising?610:100)*1e-9||b[0]>(rising?990:590)*1e-9)continue
   if(rising?a[1]<vl&&b[1]>=vl:a[1]>vl&&b[1]<=vl)return 1e9*(a[0]+(b[0]-a[0])*(vl-a[1])/(b[1]-a[1]))
  }
  return null
 }
 const on=crossing(.5,false),off=crossing(.5,true)
 if(on==null||off==null)throw Error('漏压未完成 50% 双向越阈，请复核 D/G/S 及驱动')
 const trace=Array.from({length:1001},(_,i)=>sample51(rows,i*1e-9).slice(1,3).map(x=>+x.toFixed(7)))
 return {count:rows.length,on,off,amps:integral(3,450e-9,580e-9)/130e-9,charge:integral(4,0,600e-9)*1e9,peak:rows.reduce((a,r)=>Math.max(a,r[1]),0),trace}
}
function compare51(a,b,v){
 const rms=i=>Math.sqrt(a.trace.reduce((s,r,k)=>s+(r[i]-b.trace[k][i])**2,0)/a.trace.length)
 const pct=k=>100*Math.abs(a[k]-b[k])/Math.max(1e-9,Math.abs(b[k]))
 const drain=rms(0)/v*100,gate=rms(1),timing=Math.max(Math.abs(a.on-b.on),Math.abs(a.off-b.off))
 const ratio=Math.max(drain/3,gate/.5,timing/5,pct('charge')/5,pct('amps')/2,pct('peak')/3)
 return {drain,gate,timing,charge:pct('charge'),amps:pct('amps'),peak:pct('peak'),ratio,pass:ratio<=1}
}
function readLT51(s){
 const a=s.replaceAll('\r','').split('Values:')
 if(a.length!==2||!a[0].includes('Variables:'))throw Error('需要 LTspice ASCII RAW')
 const names=a[0].split('Variables:').at(-1).trim().split('\n').map(x=>x.trim().split(/\s+/)[1].toLowerCase())
 const ids=['time','v(d)','v(g43test)','v(s43test)','i(vdc)','i(vgate)'].map(k=>names.indexOf(k))
 if(ids.includes(-1))throw Error('RAW 缺少夹具节点')
 const data=a[1].trim().split(/\s+/).map(Number),n=names.length+1,rows=[]
 for(let i=0;i<data.length;i+=n){
  const [t,d,g,s,i0,ig]=ids.map(j=>data[i+1+j])
  rows.push([t,d,g-s,-i0,-ig])
 }
 return rows
}
function lift51(deck,sharp=false){
 const k=deck.indexOf('.temp')
 if(k<0)throw Error('未识别夹具')
 const head=deck.slice(0,k).split('\n').map(line=>{
  if(/^V(dc|gate) /i.test(line))return line.replace(' 0 ',' cm51 ')
  if(/^[LR]43testS /i.test(line))return line.replace(' 0 ',' cm51 ')
  if(/^X43test /i.test(line))return line.replace(/ 0 /g,' cm51 ')
  return line
 }).join('\n')
 return head+(sharp?'Vcm51 cm51 0 pulse(0 20 220n 20n 20n 230n 2u)':'Bcm51 cm51 0 V=10*(tanh((time-230n)/10n)-tanh((time-480n)/10n))')+'\n'+deck.slice(k).replace('.save ','.save v(cm51) ')
}
function vendor51(host){
 const ref=JSON.parse(__TI_REFERENCE51__)
 host.innerHTML=panel('功率管 · 跨求解器精度检查',
 note('先导入 D/G/S 或带 Kelvin 的明文子电路。内置对照仅适用于指纹匹配的 TI 文件和固定夹具。载入 TI 后选用原电压参考仅作低侧对照，桥路请另设浮动模型。其他器件可以导入自己的 LTspice ASCII RAW。')+
 line(dataFile('lib51','.lib,.txt,.mod,.cir'),button('parse51','读取本机库'),button('port51','检查端子和寄生'))+div('entry51')+
 line(pick('scan51','范围',['当前夹具','九点扫描 · 12 / 24 / 36 V × 25 / 85 / 125 ℃','共模平移 · 平滑边沿','共模平移 · 线性边沿']),pick('path51','电容适配',['当前设定','比较 TI 四种适配','仅 TI 源极局部参考']),dataFile('raw51','.raw,.txt'))+
 line(button('audit51','双步长验证',true),button('deck51','导出 LTspice 参考夹具'),button('save51','保存对比记录'))+
 note('验收线为漏压 RMSE / 母线 ≤ 3%，Vgs RMSE ≤ 0.5 V，开关时刻差 ≤ 5 ns，净栅电荷差 ≤ 5%，导通电流差 ≤ 2%，漏压峰值差 ≤ 3%。均为软件筛查限值。')+
 div('progress51')+div('results51')+'<select id=x_sel51></select>'+div('details51')+div('plot51'))
 evidence51(host)
 let report
 function clear(){report=null;for(const k of ['entry51','results51','details51','progress51','plot51','sel51'])el(k).replaceChildren()}
 btn('port51',()=>{open(20);el('vendor43').open=true;el('vendor43').scrollIntoView()})
 btn('parse51',async()=>{
  clear()
  const f=el('lib51').files[0];if(!f||f.size>2800000)throw Error('请选择小于 2.8 MB 的明文模型')
  await load38([[f.name,await f.text()]])
  const idx=model38.findIndex(x=>x.name.toUpperCase()==='CSD19536KCS')
  if(idx>=0){el('iso41').value='0';el('presetDevice43').click();el('bus43').value=24;el('load43').value=8;el('step43').value=.25;el('vMode43').value=1}
  else {const j=model38.findIndex(x=>x.type==='X'&&x.pins.length>=3);if(j<0)throw Error('未找到功率管子电路');el('model38').value=j;defaults38()}
  notice('器件精度夹具已就绪，请核对测试条件。');el('entry51').textContent=current38().name+' · '+hash38.slice(0,16)+(idx>=0?' · 注意，原库头注释 CSD19535KCS 与子电路名不同。':' · 请在器件模型页核对端口和工况。')
 })
 function fixture(){
  const deck=testDeck43(),name=current38().name
  const prefix=deck.slice(0,deck.indexOf('.temp')).trim().replace(/ 0 CSD19536KCS$/i,' CSD19536KCS')
  const temperature=num('temp38'),bus=num('bus43'),step=num('step43')
  return {deck,name,prefix,temperature,bus,step}
 }
 btn('deck51',()=>{
  const f=fixture()
  save('Reference.cir',f.prefix+'\n.temp '+f.temperature+'\n.include vendor.lib\n.save V(d) V(gate) V(g43test) V(s43test) I(Vdc) I(Vgate)\n.options reltol=0.0001 method=gear plotwinsize=0\n.tran 0.125n 1u 0 0.125n\n.end\n')
 })
 btn('save51',()=>{if(!report)throw Error('请先运行');save('Device-audit.json',report)})
 function plot(){
  const x=report?.runs[+val('sel51')];if(!x?.fine){el('plot51').replaceChildren();el('details51').textContent=x?.error||'';return}
  const rows=x.fine.trace.map((a,i)=>[i,a[0],x.reference?.trace[i][0]??x.coarse.trace[i][0]])
  chart35('plot51',rows,['细步漏压',x.reference?'参考漏压':'粗步漏压'],'ns')
  el('details51').innerHTML=table(['数据','点数','导通 A','净栅电荷 nC','漏压峰值 V','开通 ns','关断 ns'],[['粗步',x.coarse],['细步',x.fine],['参考',x.reference]].filter(a=>a[1]).map(([k,y])=>[k,y.count,...['amps','charge','peak','on','off'].map(t=>fmt(y[t],6))]))
 }
 el('sel51').onchange=plot
 function refresh(){
  const a=report.runs
  el('results51').innerHTML=table(['工况 / 适配','步长检查','参考对照','漏压 %','Vgs V','时刻 ns','电荷 %','导通 %','峰值 %'],a.map(x=>[x.key,x.error?'求解失败': (x.delta.pass?(x.retry?'回退后通过':'通过'):'复查'),x.match?(x.match.pass?'通过':'超限'):'无参考',...['drain','gate','timing','charge','amps','peak'].map(k=>fmt(x.match?.[k]))]))
  el('sel51').replaceChildren(...a.map((x,i)=>new Option(x.key,i)));plot()
 }
 btn('audit51',async()=>{
  ensure();const start=fixture(),tag=revision,orig=val('vMode43'),scan=+val('scan51'),custom=el('raw51').files[0]
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(libs38.map(x=>x[1].replace(/\r/g,'')).join('\n')))),x=>x.toString(16).padStart(2,'0')).join('')
  if(custom&&scan)throw Error('单份对照请使用当前夹具')
  if(custom&&custom.size>12000000)throw Error('RAW 超过 12 MB')
  const external=custom?stats51(readLT51(await custom.text()),start.bus):null
  if(+val('path51')&&start.name.toUpperCase()!=='CSD19536KCS')throw Error('多适配比较只适用于 TI CSD19536KCS')
  const decks=[]
  try{
   for(const mode of [[+orig],[0,1,2,4],[4]][+val('path51')]){
    el('vMode43').value=mode
    const f=fixture()
    for(const v of scan===1?[12,24,36]:[f.bus])for(const temp of scan===1?[25,85,125]:[f.temperature]){
     const source=f.deck.replace(/^Vdc bus 0 .*$/m,'Vdc bus 0 '+v).replace(/^\.temp .*$/m,'.temp '+temp)
     const matched=hash===ref.hash&&f.prefix.replace(/^Vdc bus 0 .*$/m,'Vdc bus 0 24')===ref.prefix
     if(scan>=2){
      const lifted=lift51(source,scan===3)
      decks.push({key:'共模 · '+el('vMode43').selectedOptions[0].textContent,source:lifted,v,baseline:source,reference:null});continue
     }
     decks.push({key:v+' V · '+temp+' ℃ · '+el('vMode43').selectedOptions[0].textContent,source,v,reference:external||(matched?ref.stats[temp+'-'+v]:null)})
    }
   }
  }finally{el('vMode43').value=orig}
  report={hash,solver:'Gear, reltol 1e-4',fallback:'maxord=1 abstol=1e-9 vntol=1e-5 chgtol=1e-13',scan,model:start.name,fixture:start.prefix,stepNs:start.step,reference:scan>=2?'共模脉冲 20 V，参考为未平移细步轨迹，非高侧实测':custom?'用户文件，需自行核对测试条件':'LTspice 24.0.12 · 原文库或无匹配',runs:[]}
  el('plot51').replaceChildren();el('details51').replaceChildren()
  const controls=[...host.querySelectorAll('button,input,select')]
  controls.forEach(k=>k.disabled=true)
  try{
   for(const item of decks){
    const {key,source,v,baseline}=item;let reference=item.reference
    if(tag!==revision)break
    el('progress51').textContent=(report.runs.length+1)+' / '+decks.length+' · '+key
    let retry=''
    try{
     let values=[];try{
     for(const deck of (baseline?[source,halve(source),halve(baseline)]:[source,halve(source)])){
      const {data}=await singleNg(deck),q=Object.fromEntries(data.map(a=>[a.name.toLowerCase(),a.values]))
      const rows=Array.from(data[0].values,(t,i)=>[t,q['v(d)'][i]-(q['v(cm51)']?.[i]||0),q['v(g43test)'][i]-q['v(s43test)'][i],-q['i(vdc)'][i],-q['i(vgate)'][i]])
      values.push(stats51(rows,v))
     }
     }catch(first){
      if(tag!==revision||!/timestep too small/i.test(first.message))throw first
      retry=first.message;values=[]
      for(const net of (baseline?[source,halve(source),halve(baseline)]:[source,halve(source)])){
       const deck=net.replace('method=gear','method=gear maxord=1 abstol=1e-9 vntol=1e-5 chgtol=1e-13')
       const {data}=await singleNg(deck),q=Object.fromEntries(data.map(a=>[a.name.toLowerCase(),a.values]))
       values.push(stats51(Array.from(data[0].values,(t,i)=>[t,q['v(d)'][i]-(q['v(cm51)']?.[i]||0),q['v(g43test)'][i]-q['v(s43test)'][i],-q['i(vdc)'][i],-q['i(vgate)'][i]]),v))
      }
     }
     const [coarse,fine]=values;if(baseline)reference=values[2]
     report.runs.push({key,retry,coarse,fine,reference,delta:compare51(coarse,fine,v),match:reference?compare51(fine,reference,v):null})
    }catch(e){report.runs.push({key,retry,error:e.message})}
    refresh()
   }
   el('progress51').textContent=(revision===tag?'已完成':'已停止')+' · '+report.model+' · '+report.hash.slice(0,16)+' · '+report.reference+' · 步长和对照同时通过 '+report.runs.filter(x=>x.delta?.pass&&x.match?.pass).length+' / '+report.runs.length+' · 仅核对数值一致性。'
  }finally{controls.forEach(k=>k.disabled=false)}
 })
}

function evidence51(host){
 const data=JSON.parse(__EVIDENCE51__)
 const modes=['浮动支路','原电压参考','归一化电容表','源极局部参考']
 const good=x=>x.step?.pass&&x.vs?.pass
 const rows=modes.map((mode,i)=>{
  const group=data.accuracy[0].slice(9*i,9*i+9)
  const cm=data.accuracy.slice(1).map(a=>a[i])
  return [mode,group.filter(good).length+' / 9',cm.filter(good).length+' / 2',group.filter(x=>x.failed).length,fmt(group[3].vs?.charge),fmt(group[3].vs?.timing)]
 })
 const bridges=data.closedLoop.map(b=>[['DAB','LLC','CLLC'][b.m],b.mode==='4'?modes[3]:modes[2],...b.cases.map(x=>x.failed?'中断':fmt(x.mean,4)+' V · '+x.reason)])
 host.insertAdjacentHTML('afterbegin',panel('随附基准 · TI CSD19536KCS',note('本机仿真归档。低侧对照 LTspice 原文库，共模检查 20 V 平移前后的变化。电荷与时刻差列取 24 V、25 ℃。')+
 table(['电容适配','低侧通过','共模通过','低侧中断','电荷差 %','边沿差 ns'],rows)+
 note('源极局部参考通过全部单管检查，但八管短测未收敛。归一化模式能跑完下列短测，但单管精度未通过。两者不可互相代用。')+
 '<details><summary>查看 80 μs 八管复核记录和使用条件</summary>'+note('附加 5 Ω 高频阻尼与 100 pF 对地电容。三列给出初始输出、积分状态和末窗均值。判据仅用于发现问题。')+
 table(['拓扑','模式','0 V / 0','12 V / 0','14.4 V / 0.4'],bridges)+note('原文库指纹 SHA-256（统一换行） '+data.hash)+button('archive51','导出随附基准')+'</details>'))
 btn('archive51',()=>save('Evidence51.json',data))
}
