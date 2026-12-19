function stiffen44(src,mode){
 let tables=0
 let out=src.replace(/\.subckt\s+(cgs|cgd|cds)\s+1\s+2\s+3\s+4[\s\S]*?\.ends[ \t]+\1/gi,(block,name)=>{
 let t=block.match(/B2 6 0 V=pwl\(.*?\)\)\),(.+)\)/i)
 if(!t)throw Error('未能解析厂商电容表')
 let nums=t[1].split(',').map(Number),v=[],f=[]
 for(let j=0;j<nums.length;j+=2){
 if(!Number.isFinite(nums[j])||!(nums[j+1]>0)||nums[j]<=v.at(-1))throw Error('电容表非法')
 v.push(nums[j]);f.push(nums[j+1]*1e9)
 }
 tables++
 if(mode===3){
 let bus=num('bus41'),area=0,last=0,prev=f[0]
 for(let j=0;j<v.length&&last<bus;j++){
 let hi=Math.min(bus,v[j]),end=prev+(f[j]-prev)*(hi-last)/(v[j]-last)
 area+=(end+prev)*.5*(hi-last);prev=f[j];last=hi
 }
 area+=prev*(bus-last)
 return '.subckt '+name+' 1 2 3 4\nCeq 1 2 '+(area/bus)+'n\n.ends '+name
 }
 return ['.subckt '+name+' 1 2 3 4','Esen obs 0 1 2 1','Csen obs det 1n','Vsen det 0 0',
 'Bcv cv 0 V=pwl(max('+v[0]+',min('+v.at(-1)+',abs(v(3,4)))),'+v.flatMap((x,i)=>[x,+f[i].toPrecision(11)]).join(',')+')',
 'Gcap 1 2 value={v(cv)*i(Vsen)}','.ends '+name].join('\n')
 })
 if(tables!==3)throw Error('需要完整 Cgs/Cgd/Cds 三张表')
 return out
}

el('model43').insertAdjacentHTML('beforebegin',panel('长时联仿 · 可选高频阻尼',fields35(pick('loss44','附加网络',['不加','互连和封装损耗 + 对地电容']),['hf44','电感并联 Ω',5,.05,1e6],['pcb44','节点对地 pF',100,0,1e5],button('ti44','载入长时工况'),button('check44','长时双步复核',true),button('dump44','保存诊断记录'))+note('长时工况会启用示例阻尼。它改变高频电路，请按实物参数替换。开关模型保留 BSIM 和原电容表，归一化模式重新缩放浮动电容的内部检测量。等电荷模式按母线电压积分后使用常数，仅供对照。')+div('checks44')))
function damping44(net){
 if(!+val('loss44'))return net
 if(!/^CSD19536KCS$/i.test(current38().name))throw Error('附加损耗网络目前只对 TI CSD19536KCS 适配')
 let R=num('hf44'),C=num('pcb44')
 let out=net.replace(/^(L\w*)[ \t]+(\S+)[ \t]+(\S+)[ \t]+(\S+)[ \t]*$/gmi,(s,id,u,v,l)=>/^L43/i.test(id)||/^(L|LDD|LGG)$/i.test(id)?s+'\nRdam'+id+' '+u+' '+v+' '+R:s)
 if(C)out=out.replace('.save ',['pa','pb','ac','ret','bus','plout'].map(x=>'Cpcb'+x+' '+x+' 0 '+C+'p').join('\n')+'\n.save ')
 return out
}
btn('ti44',()=>{
 if(!model38.some(a=>a.name.toUpperCase()==='CSD19536KCS')||+val('iso41')>2)throw Error('请先解析 TI CSD19536KCS.lib 并选隔离拓扑')
 el('presetDevice43').click()
 for(let [k,x] of Object.entries({vMode43:2,loss44:1,hf44:5,pcb44:100,ms41:1.2}))el(k).value=x
 notice('1.2 ms · 示例互连阻尼已启用，建议双步复核')
})
let runlog44
function analyzeTI44(e){
 ;(async()=>{
 try{
 let sim=new Simulation()
 await sim.start();sim.setNetList(e.data)
 let a=await sim.runSim(),d=a.data,t=d[0].values,log=[sim.getInitInfo(),sim.getInfo(),sim.getError()]
 let v=d.find(x=>x.name==='v(plout)').values,T=t.at(-1),sum=0,den=0,min=Infinity,max=-Infinity,trace=[],check=0,prev=0,n=0
 let stride=Math.ceil(t.length/5000)
 for(let i=1;i<t.length;i++){
 let dt=t[i]-t[i-1],m=.5*(v[i]+v[i-1])
 if(!(i%stride)||i===t.length-1)trace.push(d.map(x=>x.values[i]))
 if(t[i]>.9*T){sum+=dt*m;den+=dt;min=Math.min(min,v[i]);max=Math.max(max,v[i])}
 else if(t[i]>.8*T){prev+=dt*m;n+=dt}
 }
 postMessage({T,avg:sum/den,previous:prev/n,pp:max-min,samples:t.length,signals:d.map(x=>x.name),log,trace})
 }catch(e){postMessage({err:String(e)})}
 })()
}
btn('check44',async()=>{
 ensure()
 if(!+val('side43')||+val('iso41')>2)throw Error('请选八管替换与隔离拓扑')
 let src=isoDeck41().replace(/^\.save .*$/m,'.save v(plout) v(plcmd) v(pa) i(lr)'),expected=num('ms41')*.001
 let code=window.engine23.replaceAll('import.meta.url','self.location.href')+'\nonmessage='+analyzeTI44.toString()
 runlog44={src,expected,hash:hash38,runs:[],status:'未完成'}
 for(let net of [src,halve(src)]){
 el('checks44').textContent=runlog44.runs.length?'正在进行最大步长减半复核…':'正在运行长时网表…'
 let data
 try{data=await work(code,net,null,3600000)}catch(err){runlog44.status=String(err);el('checks44').textContent=String(err);throw err}
 runlog44.runs.push(data)
 if(!Number.isFinite(data.avg)||Math.abs(data.T-expected)>1e-6*expected||/simulation interrupted|timestep too small|run simulation.*aborted|fatal error/i.test(JSON.stringify(data.log))){
 runlog44.status='未走完，停止于 '+fmt(data.T*1000)+' ms，不能作为稳态。请导出日志。';el('checks44').textContent=runlog44.status;return}
 }
 let [a,b]=runlog44.runs
 runlog44.status='两次均完成'
 metric35('checks44',{'末段 V':fmt(b.avg),'峰峰 V':fmt(b.pp),'半步均值差 V':fmt(Math.abs(a.avg-b.avg)),'相邻窗口差 V':fmt(Math.abs(b.previous-b.avg))})
 notice('完成到指定终点。请检查末两窗漂移、栅极和应力，完成不等于稳态。')
})
btn('dump44',()=>{if(!runlog44)throw Error('请先运行');save('TI-diagnostics.json',runlog44)})
