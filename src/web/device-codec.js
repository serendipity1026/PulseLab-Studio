// Hardware input stays data. Field mappings contain indices, names or explicit constants.
const DeviceCodec=(()=>{
 const decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
 function num(x){
  if(typeof x!=='number'&&typeof x!=='string'||!decimal.test(String(x).trim())||!Number.isFinite(+x))throw Error('缺少有效数字')
  return +x
 }
 function kind(d){
  const id=d.vid+':'+d.pid
  if(id==='0483:DF11')return 'STM32 DFU · 下载模式'
  if(/^0483:374[8BDEF]$/.test(id)||/ST-?LINK/i.test(d.name))return 'ST-LINK · 调试接口'
  if(id==='0483:5740')return 'ST 虚拟串口'
  if(d.vid==='303A')return 'Espressif USB'
  return ({'1A86:7523':'CH340 / CH341','1A86:5523':'CH341','1A86:55D4':'CH9102','10C4:EA60':'CP210x','0403:6001':'FT232','067B:2303':'PL2303'})[id]||'系统设备'
 }
 function crc(a){
  let c=65535
  for(const b of a){
   c^=b
   for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xa001:c>>>1
  }
  return c
 }
 function rtu(hex){
  if(!/^(?:[0-9a-f]{2}){5,255}$/i.test(hex))throw Error('RTU 十六进制长度错误')
  const b=hex.match(/../g).map(s=>parseInt(s,16))
  if(crc(b.slice(0,-2))!==(b.at(-2)|(b.at(-1)<<8)))throw Error('RTU CRC 错误')
  if(b[0]<1||b[0]>247)throw Error('从站地址无效')
  if([131,132].includes(b[1]))throw Error('Modbus 异常码 '+b[2])
  if(![3,4].includes(b[1])||b[2]+5!==b.length||!b[2]||b[2]%2)throw Error('需 03/04 寄存器响应')
  return {type:'rtu',id:String(b[0]),fn:b[1],values:Array.from({length:b[2]/2},(_,i)=>b[i*2+3]*256+b[i*2+4])}
 }
 function can(s){
  const n=s[0]==='t'?3:8,id=s.slice(1,n+1),len=Number(s[n+1]),data=s.slice(n+2)
  if(!/^[tT][0-9a-fA-F]+$/.test(s)||!/^[0-8]$/.test(s[n+1])||parseInt(id,16)>(n===3?2047:0x1fffffff)||![len*2,len*2+4].includes(data.length))throw Error('SLCAN 标识符或长度错误')
  return {type:'can',id:id.toUpperCase(),values:Array.from({length:len},(_,i)=>parseInt(data.slice(i*2,i*2+2),16))}
 }
 function decode(s,mode='auto'){
  s=s.trim()
  if(!s||s.length>8192)throw Error('帧长度异常')
  if(s.startsWith('PLTEST,')){
   const a=s.split(',')
   if(a.length!==4||!/^[A-Za-z0-9_-]{1,30}$/.test(a[1])||!/^\d+$/.test(a[2])||!/^\d+$/.test(a[3]))throw Error('自检帧格式错误')
   return {type:'test',name:a[1],values:[num(a[2]),num(a[3])]}
  }
  let type=mode
  if(mode==='auto')type=s.startsWith('RTU:')?'rtu':/^[tT][0-9a-fA-F]+$/.test(s)?'can':s[0]==='{'?'json':s.includes('=')?'kv':s.split(',').length>=9?'csv':'scpi'
  if(type==='rtu')return rtu(s.replace(/^RTU:/,'').replace(/\s/g,''))
  if(type==='can')return can(s)
  if(type==='json'||type==='kv'){
   const o=Object.create(null)
   const pairs=type==='json'?Object.entries(JSON.parse(s)):s.split(/[,;\s]+/).map(x=>x.split('='))
   for(const pair of pairs){
    const [k,v]=pair
    if(pair.length!==2||!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)||Object.hasOwn(o,k))throw Error('字段名或格式错误')
    o[k]=num(v)
   }
   if(!pairs.length)throw Error('空记录')
   return {type,values:Object.values(o),named:o}
  }
  if(type==='scpi'){
   const values=s.split(/[,;]/).map(v=>num(v.trim().replace(/\s*(V|A|W|OHM|HZ|C)$/i,'')))
   return {type,values}
  }
  if(type!=='csv')throw Error('未知协议')
  const values=s.split(',').map(x=>x.trim()===''?'':num(x))
  if(!values.some(x=>x!==''))throw Error('空记录')
  return {type,values}
 }
 function resolve(frame,field,seconds){
  const key=field.trim()
  if(key==='time')return seconds
  if(key.startsWith('='))return num(key.slice(1))
  if(/^[1-9]\d{0,2}$/.test(key))return num(frame.values[Number(key)-1])
  if(frame.named&&Object.hasOwn(frame.named,key))return num(frame.named[key])
  throw Error('找不到字段 '+key)
 }
 function mapped(frame,map,seconds){
  if(frame.type==='test')throw Error('自检数据不能用于辨识')
  return map.map(({key,gain,bias})=>!key.trim()?'':num(resolve(frame,key,seconds)*num(gain)+num(bias))).join(',')
 }
 function fit(a,b,x,y){
  const span=num(b)-num(a)
  if(!span)throw Error('两个原始点必须不同')
  const gain=(num(y)-num(x))/span
  if(!gain)throw Error('两个参考点必须不同')
  return {gain:num(gain),bias:num(x)-gain*num(a)}
 }
 return {kind,decode,resolve,mapped,fit,crc}
})()
