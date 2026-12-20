el('page20').insertAdjacentHTML('afterbegin',panel('厂商功率管 · 双桥与开关试验','<details id=x_vendor43><summary>模型映射、附加寄生与收敛检查</summary>'+note('在本页下方厂商模型区读取明文库并选择子电路。按声明顺序填写 D G S，可增加 Kelvin K。附加量只用于模型外部互连，已包含在模型内的量请勿重复叠加。')+
fields35(pick('side43','八管替换',['保持通用管','全部桥臂','仅原边','仅副边']),'<label>引脚顺序<input type=text id=x_dgs43 value="D G S"></label>', pick('vMode43','TI 电容参考',['浮动支路适配','原电压参考','TI 长时 · 归一化电容表','TI 长时 · 等电荷电容','TI · 源极局部参考']),['dtV43','八管最大步长 ns',25,.2,25],['ith43','同步整流阈值 A',.65,.01,15],['ld43','漏极 nH',1,0,200],['ls43','共源 nH',.5,0,200],['lg43','栅极 nH',1,0,200],['rw43','互连 mΩ',3,.01,1000],['cc43','外加 Cgd pF',0,0,5000],['bus43','夹具 V',24,1,600],['load43','夹具 Ω',8,.1,10000],['step43','最大步长 ns',.5,.02,5],button('presetDevice43','填入 TI 启动参数'),button('test43','开关与半步复核',true),button('net43','导出夹具'),button('proof43','保存波形和日志'))+div('model43')+div('bench43')+div('traces43')+note('夹具为电阻负载单脉冲。驱动电压、栅阻、温度沿用本页设置。控制器与快速初筛保持原模型，厂商替换在八管模式下生效。')+'</details>'))
let benchRecord43
function part43(){
 let old=current38().name,k=el('model38').value,kind=val('dut38'),pin=val('map38');parse38();el('model38').value=k;el('dut38').value=kind;el('map38').value=pin;if(current38().name!==old)throw Error('模型已变化，请重新选择');let o=current38(),pins=val('dgs43').trim().toUpperCase().split(/[ ,，]+/)
 if(o.type!=='X'||pins.length!==o.pins.length||!['DGS','DGKS'].includes([...pins].sort().join('')))throw Error('需要明文 D/G/S 或 D/G/S/K 子电路并核对顺序')
 let [ld,ls,lg,r,c]=nums35('ld43 ls43 lg43 rw43 cc43')
 let src=source38,ti=/^CSD19536KCS$/i.test(o.name)
 if(ti){
 src=src.replace(/DBD\s*\{/g,"DBD area={").replace(/(\.MODEL\s+NMOS\s+NMOS\s*\([^)]*\))/ig,s=>s.replace(/\n/g," ")).replace(/^(R\S*\s+\S+\s+\S+)\s+RTEMP\s+([\d.e+-]+)/gim,"$1 $2 RTEMP").replace(/^\s*\.PARAM\s+(\w+)\s+([^=\s][^\n]*)/gim,'.param $1=$2')
 .replace(/LEVEL\s*=\s*7\s+VERSION\s*=\s*3\.2/i,'LEVEL=8 VERSION=3.2')
 .replace(/^e2\s+6\s+0\s+table\s*\{v\(5,0\)\}\s*=\s*(.+)$/gim,(_,rows)=>{
 let xy=Array.from(rows.matchAll(/\(\s*([+\dEe.-]+)\s+([+\dEe.-]+)\s*\)/g),m=>[+m[1],+m[2]])
 if(xy.length<2)throw Error('非线性表格式异常')
 return 'B2 6 0 V=pwl(max('+xy[0][0]+',min('+xy.at(-1)[0]+',v(5))),'+xy.flat().join(',')+')'
 })
 }
 const local=ti&&+val('vMode43')===4
 if(local)src=returnPort51(src)
 else if(ti&&+val('vMode43')!==1)src=src.replace(/^c1\s+3\s+7\s+1e-15.*$/gim,'Esense43 9 0 1 2 1\nC1 9 7 1e-12').replace(/-1e15\*v\(6,0\)\*v\(8,0\)/gi,'1e12*v(6,0)*v(8,0)')
 if(ti&&[2,3].includes(+val('vMode43')))src=stiffen44(src,+val('vMode43'))
 let desc=o.name+' · '+o.pins.join(' ')+' → '+pins.join(' ')+' · '+hash38.slice(0,12)+(ti?' · PSpice BSIM3 和表函数适配，原文件注释料号与子电路名不一致。当前电容参考见上方选择，浮动模式改用各支路电压求导。':'')
 el('model43').textContent=desc
 function device(id,d,g,s){
 let nodes={D:'d43'+id,G:'g43'+id,S:'s43'+id,K:s},parts=[]
 for(let [k,v,l] of [['D',d,ld],['G',g,lg],['S',s,ls]]){
 let h=l?'wire43'+id+k:v
 if(l)parts.push('L43'+id+k+' '+v+' '+h+' '+l+'n')
 parts.push('R43'+id+k+' '+h+' '+nodes[k]+' '+r+'m')
 }
 if(c)parts.push('C43'+id+' '+nodes.D+' '+nodes.G+' '+c+'p')
 parts.push('X43'+id+' '+pins.map(k=>nodes[k]).join(' ')+(local?' '+s:'')+' '+o.name)
 return parts.join('\n')
 }
 return {device,desc,src:'.temp '+num('temp38')+'\n'+src}
}
function isoDeck41(){
 let deck=original43(),sel=+val('side43')
 if(!sel||+val('iso41')>2)return deck
 if(+val('level42'))throw Error('厂商替换需要选择八管 MOSFET')
 let p=part43(),i=0,out=deck.split('\n').flatMap(line=>{
 let m=line.match(/^(M|Cgs|Cds)(pa|pb|ac|ret)(h|l)\s+(.+)$/)
 if(!m||sel===2&&m[2][0]!=='p'||sel===3&&m[2][0]==='p')return [line]
 if(m[1]!=='M')return []
 i++;return [p.device(m[2]+m[3],...m[4].split(' ').slice(0,3))]
 }).join('\n')
 if(i!==(sel===1?8:4))throw Error('管位匹配失败')
 out=out.replace(/(\.tran[^\n]+ 0 )([\d.e+-]+)n uic/i,(_,prefix,ns)=>prefix+Math.min(+ns,num('dtV43'))+'n uic')
 if(+val("iso41"))out=out.replaceAll('v(gq)-(.25)','v(gq)-('+num('ith43')+')');return damping44(out.replace(/^\.end$/m,()=>p.src+'\n.end'))
}
function testDeck43(){
 let p=part43(),[v,r,step,gate,rg]=nums35('bus43 load43 step43 vg42 rg42')
 return ['PulseLab switching test','Vdc bus 0 '+v,'Rload bus d '+r,'Vgate cmd 0 pulse(0 '+gate+' 100n 10n 10n 500n 2u)','Rg cmd gate '+rg,p.device('test','d','gate','0'),p.src,'.save v(d) v(gate) v(g43test) v(s43test) i(Vdc) i(Vgate)','.options reltol=0.0001 method=gear bypass=0 itl4=250','.tran '+step+'n 1u 0 '+step+'n','.end',''].join('\n')
}
btn('net43',()=>save('switch.cir',testDeck43()))
btn('test43',async()=>{
 ensure();benchRecord43=null;el('bench43').replaceChildren();el('traces43').replaceChildren()
 let src=testDeck43(),runs=[]
 for(let deck of [src,halve(src)]){
 let r=await singleNg(deck),t=r.data[0].values,v=Object.fromEntries(r.data.map(a=>[a.name.toLowerCase(),a.values])),d=v['v(d)'],i=v['i(vdc)'],g=v['i(vgate)'],peak=0,on=0,n=0,q=0,off=0,j=0
 if(t.at(-1)<.999e-6)throw Error('仿真提前结束')
 for(let k=1;k<t.length;k++){
 peak=Math.max(peak,d[k]);let dt=t[k]-t[k-1]
 if(t[k]>450e-9&&t[k]<580e-9){on-=dt*i[k];n+=dt}
 if(t[k]>850e-9){off-=dt*i[k];j+=dt}
 if(t[k]<=600e-9)q-=dt*(g[k]+g[k-1])/2
 }
 runs.push({...r,deck,peak,on:on/n,off:off/j,q})
 }
 if(testDeck43()!==src)throw Error('设置变化，请重跑')
 let [a,b]=runs;benchRecord43={hash:hash38,model:part43().desc,runs}
 metric35('bench43',{'导通 A':fmt(b.on),'关断 A':fmt(b.off),'漏极峰值 V':fmt(b.peak),'栅极净电荷 nC':fmt(b.q*1e9),'半步峰值差 V':fmt(Math.abs(b.peak-a.peak))})
 let v=Object.fromEntries(b.data.map(a=>[a.name.toLowerCase(),a.values]))
 chart35('traces43',b.data[0].values.map((t,i)=>[t*1e9,v['v(d)'][i],v['v(g43test)'][i]-v['v(s43test)'][i]]),['漏极','模型 Vgs'],'ns')
 notice(Math.abs(b.peak-a.peak)>.02*b.peak||b.on<1e-4||Math.abs(b.off)>.01*b.on?'波形或步长有疑问，请检查映射和时窗':'已完成，请核对原始模型和日志')
})
btn('proof43',()=>{if(!benchRecord43)throw Error('请先复核');save('SwitchTest.json',benchRecord43)})







el('model43').insertAdjacentHTML('beforebegin',line(button('lite43','八管精简观测'),button('liteFile43','导出精简记录'))+div('liteView43')+note('精简模式只保留闭环输出、目标和控制指令，便于延长观察。厂商模型时长取下方闭环设置。较长任务请先试 0.1 ms，再逐步增加。长时收敛需单独核实。'))
let liteRecord43
btn('lite43',async()=>{
 ensure()
 if(!+val('side43')||+val('iso41')>2)throw Error('先选择桥臂和隔离拓扑')
 let src=isoDeck41().replace(/^\.save .*$/m,'.save v(plout) v(plref) v(plcmd)'),target=num('goal41')
 liteRecord43=null;el('liteView43').replaceChildren();notice('厂商管联立求解中…')
 let r=await singleNg(src),stats=score42(r.data,target,num('tol42'),num('ripple42')),time=r.data[0].values
 let traces=r.data.slice(1).map(v=>({name:v.name,points:isoPlot42(time,v.values)}))
 liteRecord43={target,src,hash:hash38,stats,log:r.log,traces,samples:time.length,seconds:time.at(-1)}
 draw('liteView43',traces,'ms')
 notice('末段 '+fmt(stats.avg)+' V，峰峰 '+fmt(stats.ripple)+'%，共 '+time.length+' 点。请检查全向量应力。')
})
btn('liteFile43',()=>{if(!liteRecord43)throw Error('先运行精简观测');save('Transient.json',liteRecord43)})



btn('presetDevice43',()=>{
 let index=model38.findIndex(x=>x.name.toUpperCase()==='CSD19536KCS')
 if(index<0)throw Error('请先在厂商模型区读取 CSD19536KCS.lib')
 if(+val('iso41')>2)throw Error('请先选 DAB、LLC 或 CLLC')
 el('preset41').click();el('model38').value=index;defaults38()
 for(let [id,v] of Object.entries({side43:1,level42:0,loss44:0,vMode43:0,dead42:130,rg42:2,vg42:10,temp38:25,dtV43:25,ith43:.65,ld43:1,ls43:.5,lg43:1,rw43:3,cc43:0,ms41:.1,dgs43:'D G S'}))el(id).value=v
 notice('已设八管启动工况 0.1 ms，请运行半步复核。仅测试启动，不能视为稳态。')
})

// Keep all three PSpice displacement-current probes, but measure relative to
// the external source return before the added interconnect, not global ground.
function returnPort51(src){
 const hits=[0,0,0,0]
 const result=src.replace(/^(\.subckt\s+csd19536kcs\s+1\s+2\s+3)[ \t]*$/gim,(_,head)=>{hits[0]++;return head+' ref51'})
 .replace(/^(\.subckt\s+c(?:gs|gd|ds)\s+1\s+2\s+3\s+4)[ \t]*$/gim,(_,head)=>{hits[1]++;return head+' ref51'})
 .replace(/^(xc(?:gs|gd|ds)\s+\d+\s+\d+\s+1\s+3)\s+(c(?:gs|gd|ds))[ \t]*$/gim,(_,head,tail)=>{hits[2]++;return head+' ref51 '+tail})
 .replace(/^v1\s+7\s+0\s+DC\s+0\.0V[ \t]*$/gim,()=>{hits[3]++;return 'V1 7 ref51 DC 0'})
 if(hits.join()!=='1,3,3,3')throw Error('TI 库结构不匹配，拒绝修改参考节点')
 return result
}
