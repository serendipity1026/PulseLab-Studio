function createDeviceManager({$,native,send,visible,profile,note,disconnect,download,pause}){
 const codec=DeviceCodec,fields=DT.fields,firmware=__BOARD_TEMPLATES__
 const labels={csv:'CSV',json:'JSON',kv:'键值对',rtu:'Modbus RTU',scpi:'SCPI / 数值',can:'SLCAN',test:'通信自检'}
 let ports=null,session=null,timer,attempt=0,previous='',streak=0,locked=false,start=0,latest=null,rows=[],frozen=false,total=0,parsed=0,rejected=0,request=0,config=null,kind='',lastFrame=0,lastSeq=null
 const text=(key,value)=>$(key).textContent=value
 function scan(){
  if(native&&visible()&&$('ports').open)send('scan')
 }
 setInterval(scan,2000)
 function list(info){
  if(!visible())return
  const names=info.ports.filter(n=>/^COM\d+$/.test(n)),old=$('portlist').value
  const added=ports?names.filter(n=>!ports.includes(n)):[],removed=ports?ports.filter(n=>!names.includes(n)):[]
  const changed=!ports||added.length||removed.length
  if(changed){
   $('portlist').replaceChildren(...(names.length?names.map(x=>new Option(x,x)):[new Option('未找到串口','')]))
   if(session&&names.includes(session.port))$('portlist').value=session.port
   else if(added.length===1)$('portlist').value=added[0]
   else if(names.includes(old))$('portlist').value=old
   text('scanState',[names.length+' 个串口',added.length?'新增 '+added.join(' / '):'',removed.length?'已移除 '+removed.join(' / '):''].filter(Boolean).join(' · '))
   ports=names
   if(session&&!names.includes(session.port))disconnect('设备已拔出，采集已停止。')
  }
  const descriptions=info.devices.map(d=>(d.com||'未分配串口')+'　'+codec.kind(d)+'　'+d.name+(d.vid?'　'+d.vid+':'+d.pid:''))
  text('devices',descriptions.join('\n')||(names.length?'系统串口已枚举，请核对所接设备。':'没有发现串口。检查 USB 数据线、驱动和板载串口功能。'))
 }
 if(!native){
  text('scanState','浏览器需手动选择串口，自动发现和试速请用桌面版')
  $('baud').querySelector('[value="auto"]').disabled=true
 }
 $('protocol').onchange=()=>{$('parity').hidden=$('protocol').value!=='rtu'}
 $('firmware').onclick=()=>{
  const key=$('board').value
  download('_'+({stm:'stm32f103_hal.c',esp:'esp32.ino',ti:'c2000.c'})[key],firmware[key])
 }
 const inputs=fields.map((name,i)=>{
  const row=document.createElement('div'),label=document.createElement('span')
  label.textContent=name;row.append(label)
  const nodes=[i+1,1,0].map((v,k)=>{
   const el=document.createElement('input')
   el.value=String(v);el.maxLength=40
   el.placeholder=['来源','比例','偏置'][k];el.setAttribute('aria-label',name+' '+el.placeholder)
   if(k)el.inputMode='decimal'
   row.append(el);return el
  })
  $('mapRows').append(row);$('channel').add(new Option(name,String(i)))
  return nodes
 })
 function readConfig(){
  const map=inputs.map(([key,gain,bias])=>({key:key.value.trim(),gain:gain.value.trim(),bias:bias.value.trim()}))
  for(const f of map){
   if(f.key&&!/^(?:[1-9]\d{0,2}|[a-zA-Z]\w*|=[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/i.test(f.key))throw Error('来源只允许列号、字段名、time 或 =数值')
   if(!f.gain||!f.bias||!Number.isFinite(+f.gain)||!Number.isFinite(+f.bias)||+f.gain===0)throw Error('检查比例与偏置，比例不能为 0')
  }
  const filter=$('filter').value.trim().toUpperCase()
  if(filter&&!/^[0-9A-F]{1,8}$/.test(filter))throw Error('筛选值应为 CAN 十六进制 ID 或 RTU 十进制站号')
  return {filter,map,word:$('word').value,signed:$('signed').checked,m:profile().m}
 }
 function format(frame,cfg,seconds){
  if(frame.type==='test')return null
  if(!cfg){
   if(frame.type==='csv'&&frame.values.length>=9)return frame.values.join(',')
   if(frame.named&&fields.slice(0,9).every(f=>Object.hasOwn(frame.named,f)))return fields.map(f=>frame.named[f]??'').join(',')
   return null
  }
  if(cfg.m!==profile().m)throw Error('拓扑已切换，请重新确认映射')
  if(cfg.filter&&cfg.filter!==frame.id)return null
  if(frame.type==='can'||frame.type==='rtu'){
   if(!cfg.filter)throw Error('请填写帧 ID 或站号再启用映射')
   let a=frame.values,bits=frame.type==='can'?8:16
   if(frame.type==='can'&&cfg.word!=='raw'){
    if(a.length%2)throw Error('16 位解码要求偶数字节')
    bits=16
    a=Array.from({length:a.length/2},(_,i)=>cfg.word==='be'?a[2*i]*256+a[2*i+1]:a[2*i+1]*256+a[2*i])
   }
   if(cfg.signed)a=a.map(x=>x>=2**(bits-1)?x-2**bits:x)
   frame={...frame,values:a}
  }
  return codec.mapped(frame,cfg.map,seconds)
 }
 function action(id,fn){$(id).onclick=()=>{try{fn()}catch(e){text('mapResult',e.message)}}}
 action('fit',()=>{
  const v=codec.fit(...['a0','a1','y0','y1'].map(x=>$(x).value)),i=+$('channel').value
  inputs[i][1].value=String(v.gain);inputs[i][2].value=String(v.bias)
  text('mapResult',fields[i]+' 标定结果已填入草稿。预览后点击「启用映射」。')
 })
 action('mapTest',()=>{
  if(!latest)throw Error('请先接收一帧数据')
  const line=format(latest,readConfig(),1)
  if(!line)throw Error('自检帧或筛选条件不匹配')
  text('mapResult','预览 · '+DT.parseLine(line,profile()).join(', '))
 })
 action('mapApply',()=>{
  if(kind||session)throw Error('请先断开采集再启用映射')
  config=readConfig()
  text('mapState',DT.types[config.m]+' · 自定义映射已启用')
  text('mapResult','本次窗口内有效，重新连接后使用。请用独立仪表复核。')
 })
 action('mapReset',()=>{
  if(kind||session)throw Error('请先断开采集')
  config=null
  inputs.forEach((row,i)=>row.forEach((el,j)=>el.value=String([i+1,1,0][j])))
  $('filter').value='';$('word').value='raw';$('signed').checked=false
  text('mapState','当前使用标准格式');text('mapResult','已恢复默认值。')
 })
 function render(){
  request=0
  if(!frozen){text('rawLog',rows.join('\n'));$('rawLog').scrollTop=$('rawLog').scrollHeight}
  text('counts','解析 '+parsed+' / '+total+'　异常 '+rejected)
 }
 function reset(){
  rows=[];latest=null;lastSeq=null;lastFrame=total=parsed=rejected=0;frozen=false;previous='';streak=0
  text('freeze','暂停滚动');text('preview','等待首帧');text('frameKind','尚未识别协议');render()
 }
 $('freeze').onclick=()=>{frozen=!frozen;text('freeze',frozen?'继续滚动':'暂停滚动');render()}
 $('clear').onclick=()=>{rows=[];text('rawLog','')}
 $('logfile').onclick=()=>download('_raw.txt',rows.join('\r\n'))
 function status(s){text('statusHW',s)}
 function updateLock(f){
  if(!session?.auto||locked)return
  const id=f.type+'_'+(f.id||'')+'_'+f.values.length
  if(f.type==='scpi'&&$('protocol').value==='auto'&&f.values.length<2||f.type==='csv'&&f.values.length<2)return
  streak=previous===id?streak+1:1;previous=id
  if(streak>=2){
   clearTimeout(timer);locked=true;$('baud').value=String(session.rate)
   note('已匹配 '+session.rate+' baud · '+labels[f.type]+'。请核对设备。')
  }
 }
 function consume(s,demo=false){
  rows.push(s.slice(0,1024));if(rows.length>100)rows.shift()
  if(!request)request=requestAnimationFrame(render)
  total++
  try{
   const f=codec.decode(s,demo?'auto':$('protocol').value)
   latest=f;parsed++;lastFrame=performance.now()
   const stamp=demo?'演练 · ':session?session.port+' · '+session.rate+' · ':''
   text('frameKind',labels[f.type]+(f.id?' · '+f.id:'')+(f.fn?' / FC0'+f.fn:''))
   text('preview',(f.type==='test'?f.name+' · 仅通信自检\n序号 '+f.values[0]+'　运行 '+f.values[1]+' ms':Object.entries(f.named||f.values).map(([k,v])=>(f.named?k:Number(k)+1)+'   '+v).join('\n')))
   if(f.type==='test'){
    const continuous=lastSeq!==null&&f.values[0]===lastSeq+1
    if(!continuous)streak=0
    lastSeq=f.values[0]
    status(stamp+(continuous?'自检帧连续':'收到自检帧，等待连续序号')+' · 未写入模型')
    if(!demo)note('正在接收板端通信自检数据。自检帧不参与孪生辨识。')
   }
   if(!demo)updateLock(f)
   if(f.type==='test')return null
   const line=format(f,config,(performance.now()-start)/1000)
   status(stamp+(line?'已解码 · 查看上方有效帧数':'仅预览 · 请核对通道映射'))
   return line
  }catch(e){
   rejected++;streak=0;status('解析异常 · '+e.message.slice(0,85));throw e
  }
 }
 $('dryrun').onclick=()=>{
  if(kind||session)return status('请先断开采集')
  pause();reset()
  for(let i=0;i<5;i++)consume('PLTEST,STM32F103C8T6,'+i+','+100*i,true)
  note('软件演练通过 · 5 帧合成自检数据，未访问硬件，未写入模型。')
  render()
 }
 function setBusy(on){
  for(const k of ['protocol','parity','portlist','baud','serial','socket','dryrun','url'])$(k).disabled=on
 }
 function end(){
  if(!kind&&!session)return
  if(session&&!kind)send('stop')
  clearTimeout(timer);session=null;kind='';locked=false;setBusy(false);status('已断开 · 保留最近数据')
 }
 function tryOpen(){
  const rate=session.rates[attempt++]
  if(!rate){disconnect('七档均未匹配。核对固件、采样周期和协议，或手动选择波特率。');return}
  session.rate=rate
  status((session.auto?'试速中 '+attempt+'/7 · ':'正在连接 · ')+session.port+' · '+rate)
  send('open:'+session.port+':'+rate+($('protocol').value==='rtu'?':'+$('parity').value:''))
 }
 function open(){
  const rate=$('baud').value
  session={port:$('portlist').value,auto:rate==='auto',rates:rate==='auto'?[115200,9600,57600,38400,19200,230400,460800]:[+rate]}
  attempt=0;locked=false;setBusy(true);tryOpen()
 }
 function opened(type){
  reset();kind=type;start=performance.now();setBusy(true)
  status((session?session.port+' · '+session.rate+' · ':'')+'已连接，等待数据')
  if(session?.auto&&!locked)timer=setTimeout(()=>{if(session&&!locked){send('stop');tryOpen()}},2600)
 }
 setInterval(()=>{
  if(kind&&lastFrame&&performance.now()-lastFrame>3500)status('超过 3.5 秒未收到可解析数据 · 请核对发送周期')
 },1000)
 return {scan,list,consume,open,opened,end,pending:()=>!!session,invalid:()=>status('帧未进入模型，请检查字段、量程、匝比和时间顺序')}
}
