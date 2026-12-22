const research=(()=>{
const $=s=>document.getElementById('r'+s),format=x=>typeof x==='number'?String(+x.toPrecision(5)):x
const colors=['#60e6c4','#ffbd75','#92aaff','#df95ff']
const explain=[
'可读入八种拓扑的孪生记录。请先在数字孪生页采集或导入数据，再选“当前孪生记录”。进入研究台时实时连接会断开。JSON 包含训练权重、缩放参数与验证分界。此实验不改变在线模型。',
'结果对热点温度、ESR、负载和额定寿命敏感。请用电容厂商对应系列的实测参数替换默认值。默认初始损伤仅用于演示。参考 Nichicon 铝电解电容应用指南。',
'支持单一异常模式的合成分类。实际故障可能重叠，功率计误差也可能被判断为损耗上升。训练集与测试集来自同一模拟器，无法代表真实诊断准确率。',
'负载为恒流阶跃，导通损耗、限流、测量误差和 PWM 延迟未建模。Q 学习只调节已有反馈律的增益。表中饱和次数只统计占空比达到 0 或 1 的采样点。',
'电荷筛查参考 Everts 等的 DAB 电荷换流分析。实际需要非线性 Qoss、换流寄生网络和死区波形复核。接近零电流与电荷足够是两个不同条件。',
'功率不可达会提示。频率升高通常减少所需伏秒积，但开关损耗和 EMI 未被计入。非支配解表可单独导出。优化完成后可将选中推荐点带回 DAB 复算。',
'热阻单位 K/W，热容单位 J/K。温度系数分别取铜 0.00393 和导通路径 0.004 每摄氏度。铁损为幂律近似，方波励磁和实际磁材须重新标定。温度为集总节点估计。',
'程序在本机运行固定步长 Buck 模拟对象。桌面联调采用独立线程测量调度误差。外部控制器通过 127.0.0.1:18766 或 115200 8N1 串口接收 SIM,k,t_s,V,I,load,bus,ref,Z，回复 D,k,duty 加换行，duty 范围 0 至 1。缺帧保持上次值，连续 5 次丢失停止。Windows 调度不是硬实时。'
]
let idx=0,res,params,plotIdx=0,position=null,source='',busy=false,samples=[],locked=false
const native=window.studioDesktop&&window.chrome?.webview
function send(cmd){if(native)native.postMessage(cmd)}
let settings=ResearchDefs.map(d=>Object.fromEntries(Object.entries(d[3]).map(([k,s])=>[k,s.value])))
function show(i=idx){
 if(busy)return
 idx=i
 let d=ResearchDefs[i]
 $('nav').innerHTML=ResearchDefs.map(([n,tip],j)=>'<button data-i="'+j+'" class="'+(j===idx?'active':'')+'"><b>0'+(j+1)+'</b><strong>'+n+'</strong><small>'+tip+'</small></button>').join('')
 $('params').innerHTML=Object.entries(d[3]).map(([k,a])=>'<label>'+a.name+(a.unit?' / '+a.unit:'')+(a.list?'<select data-k="'+k+'">'+a.list.map((v,j)=>'<option value="'+j+'" '+(settings[i][k]===j?'selected':'')+'>'+v+'</option>').join('')+'</select>':'<input data-k="'+k+'" type=number min="'+a.lo+'" max="'+a.hi+'" step="'+(a.integer?'1':'any')+'" required value="'+settings[i][k]+'" title="'+a.lo+' ～ '+a.hi+'">')+'</label>').join('')
 $('pull').hidden=i<4||i>6;$('link').hidden=i!==7;$('limit').textContent=explain[i]
 $('begin').disabled=!native;$('refresh').disabled=!native;$('stop').disabled=true
 if(i===7){$('status').textContent=native?'等待启动':'联调接口请使用桌面版。';if(native)send('dt:list')}
 run()
}
function read(){
 let v={}
 for(let el of $('params').querySelectorAll('[data-k]')){
 let k=el.dataset.k,a=ResearchDefs[idx][3][k]
 if(!el.checkValidity()||!el.value)throw Error(a.name+' 范围 '+a.lo+' ～ '+a.hi)
 v[k]=+el.value
 }
 return v
}
function enable(ok){for(let k of ['data','json','pass','attach'])$(k).disabled=!ok}
function run(){
 try{
 params=read();settings[idx]={...params}
 let [n,tip,k]=ResearchDefs[idx],input
 source='内置示例'
 if(params.source){
 let d=station.run
 if(!d)throw Error('请先在数字孪生页载入数据。')
 source=station.profile.name+' · '+document.getElementById('dsource').textContent
 if(idx===2){
 if(station.profile.m!==0||d.rows.length<24)throw Error('需要至少 24 帧 DAB 数据。')
 input={rows:d.rows,profile:station.profile}
 }else input=d.rows
 }
 let r=Lab[k](params,input)
 if(r.rows.some(v=>!v.every(Number.isFinite)))throw Error('超出数值范围，请调整参数。')
 $('error').textContent='';render(r)
 }catch(e){$('error').textContent=e.message;enable(false);$('main').style.opacity='.35'}
}
function render(r){
 res=r;$('attach').hidden=!(idx===0&&params.source===1);plotIdx=0;position=null;$('main').style.opacity='1';enable(true)
 $('pass').hidden=!(r.candidate||idx===4||idx===6)
 $('metrics').innerHTML=r.metrics.map(([n,v,u])=>'<div class=rpanel><small>'+n+'</small><div class=big>'+format(v)+' <span>'+u+'</span></div></div>').join('')
 $('desc').textContent=(idx===0||idx===2?source+' · ':'')+r.detail
 $('table').innerHTML=r.table?'<table>'+r.table.map((row,i)=>'<tr>'+row.map(x=>i?'<td>'+format(x)+'</td>':'<th>'+x+'</th>').join('')+'</tr>').join('')+'</table>':''
 $('plots').innerHTML=r.plots.map((a,i)=>'<button data-j="'+i+'">'+(idx===3?['输出电压','电感电流','占空比'][i]:r.head[a[0]])+'</button>').join('')+(r.table?'<button id=rtableCsv>导出表格</button>':'')
 draw()
}
function draw(){
 if(!res||!$('plot').clientWidth)return
 let c=$('plot'),w=c.clientWidth,h=c.clientHeight,g=c.getContext('2d')
 c.width=w*2;c.height=h*2;g.scale(2,2)
 let a=res.rows,cols=res.plots[plotIdx],values=a.flatMap(r=>cols.map(i=>r[i])),lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.09||.1
 lo-=pad;hi+=pad
 let xmin=a[0][0],xmax=a.at(-1)[0],X=x=>72+(w-100)*(x-xmin)/(xmax-xmin||1),Y=v=>14+(h-61)*(hi-v)/(hi-lo)
 function line(x,y,u,v,col){g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 g.font='12px Consolas,"Microsoft YaHei"';g.fillStyle='#9daec1'
 for(let i=0;i<=4;i++){let v=lo+(hi-lo)*i/4,t=xmin+(xmax-xmin)*i/4
 line(72,Y(v),w-28,Y(v),'#263442');line(X(t),14,X(t),h-47,'#263442')
 g.textAlign='right';g.fillText(format(v),66,Y(v)+4,62);g.textAlign='center';g.fillText(format(t),X(t),h-28,Math.min(65,(w-105)/4))}
 g.fillText(res.head[0],w/2,h-8)
 if(hi>0&&lo<0)line(72,Y(0),w-28,Y(0),'#658090')
 if(res.cut){let x=X(a[res.cut][0]);g.fillStyle='#57e5c016';g.fillRect(x,14,w-28-x,h-61);g.fillStyle='#57e5c0';g.fillText('验证段',(x+w-28)/2,28)}
 cols.forEach((k,j)=>{g.strokeStyle=colors[j];g.lineWidth=1.7;g.beginPath();for(let r of a)g.lineTo(X(r[0]),Y(r[k]));g.stroke()})
 let px=position??w*.54,p=a.reduce((u,v)=>Math.abs(X(u[0])-px)<Math.abs(X(v[0])-px)?u:v)
 line(X(p[0]),14,X(p[0]),h-47,'#cedfe680')
 $('legend').innerHTML=cols.map((k,j)=>'<span style="color:'+colors[j]+'">━ '+res.head[k]+'</span>').join('')
 $('read').textContent=[0,...cols].map(k=>res.head[k]+' '+format(p[k])).join('　')
 for(let b of $('plots').querySelectorAll('[data-j]'))b.classList.toggle('active',+b.dataset.j===plotIdx)
}
function file(ext,content){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));a.download=ResearchDefs[idx][2]+'_'+Date.now()+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function csv(rows){file('.csv','\uFEFF'+rows.map(row=>csvRow51(row)).join('\r\n'))}
$('attach').onclick=()=>{choose(4);station.attach(res.model);document.getElementById('dnote').textContent='已加载当前档案的神经补偿，只供对照。历史段含训练样本，继续运行可观察新数据。刷新后清除。'};
$('data').onclick=()=>csv([res.head,...res.rows])
$('json').onclick=()=>file('.json',JSON.stringify({version:6,experiment:ResearchDefs[idx][2],params,source,results:res},null,2))
$('nav').onclick=e=>{let b=e.target.closest('button');if(b)show(+b.dataset.i)}
$('plots').onclick=e=>{if(e.target.id==='rtableCsv')csv(res.table);else if(e.target.dataset.j!=null){plotIdx=+e.target.dataset.j;draw()}}
$('plot').onpointermove=e=>{position=e.offsetX;draw()}
$('plot').onpointerleave=()=>{position=null;draw()}
window.addEventListener('resize',draw)
$('params').oninput=()=>{enable(false);$('error').textContent='参数已更改，重新运行后更新。';$('main').style.opacity='.5'}
$('reset').onclick=()=>{settings[idx]=Object.fromEntries(Object.entries(ResearchDefs[idx][3]).map(([k,a])=>[k,a.value]));show()}
$('run').onclick=run
$('pass').onclick=()=>{
 let a=res.candidate||params
 saved[0]=Object.fromEntries(['vin','vout','n','L','f','phi'].map(k=>[k,a[k]]));choose(0);window.scrollTo(0,0)
}
$('pull').onclick=()=>{for(let k of Object.keys(settings[idx]))if(k in saved[0])settings[idx][k]=saved[0][k];show()}
function lock(v){
 busy=v;for(let el of document.querySelectorAll('#rnav button,#rparams input,#rrun,#rreset,#rbegin,#rport,#rms,#rn,#rrefresh'))el.disabled=v
 $('stop').disabled=!v
}
$('stop').onclick=()=>send('bench:stop')
$('refresh').onclick=()=>send('dt:list')
$('begin').onclick=()=>{
 run();if($('error').textContent)return
 let mode=$('port').value
 if(!$('ms').checkValidity()||!$('n').checkValidity()||!+$('ms').value||!+$('n').value){$('status').textContent='墙钟周期为 5–100 ms，运行 50–2000 拍。';return}
 if(mode.startsWith('COM')&&!confirm('仅连接用于仿真的独立控制器。将向 '+mode+' 发送模拟电压、电流等文本，确认该接口未连接实际功率级？'))return
 lock(true);samples=[];$('status').textContent='等待首批采样…';enable(false)
 params={...params,mode,period:+$('ms').value,count:+$('n').value}
 send(['bench','start',mode,params.bus,params.ref,params.ind,params.cap,params.load,params.fs,params.period,params.count].join(':'))
}
if(native)native.addEventListener('message',event=>{
 let m=event.data
 if(typeof m!=='string')return
 if(m.startsWith('dt:ports:')){
 let opts=m.slice(9).split(',').filter(Boolean).map(v=>new Option(v,v))
 $('port').replaceChildren(new Option('内部控制器','internal'),new Option('本机 TCP 控制器','local'),...opts)
 }
 if(!busy||!m.startsWith('bench:'))return
 if(m.startsWith('bench:data:')){samples.push(...m.slice(11).trim().split(/\r?\n/).map(l=>l.split(',').map(Number)));$('status').textContent='已接收 '+samples.length+' 拍';return}
 lock(false)
 $('status').textContent=m==='bench:done'?'联调结束':m==='bench:stopped'?'已停止':m.slice(12)
 if(!samples.length){$('main').style.opacity='.4';return}
 let sum=k=>samples.reduce((s,r)=>s+r[k],0)
 if(idx!==7)return;source=params.mode
 render({metrics:[['采样数',samples.length,'拍'],['最大起拍延迟',Math.max(...samples.map(r=>r[5])),'ms'],['无效响应',sum(7),'次'],['超期',sum(8),'拍']],head:['仿真 μs','输出 V','电感 A','占空比','负载 A','起拍延迟 ms','计算和等待 ms','无效帧','超期'],rows:samples,plots:[[1],[2,4],[3],[5,6],[7,8]],detail:'固定仿真步长 '+format(1e6/params.fs)+' μs，墙钟周期 '+params.period+' ms。超期统计包含起拍误差，按 Windows 时钟实测。'+$('status').textContent})
})
return {show,hide(){if(busy)send('bench:stop')},get result(){return res},get running(){return busy}}
})()

;
