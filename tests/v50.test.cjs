const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const test=require('node:test')
const read=name=>fs.readFileSync('src/web/'+name+'.js','utf8')
const tools=vm.runInNewContext(read('studio50')+'\n;({parallel50,order50,assess50,steps50})',{structuredClone})
test('LTspice RC reference has increasing timestamps and stays within 1 mV',()=>{
 const a=require('../examples/rc50.json')
 assert.equal(a.length,518)
 assert(Math.abs(a.at(-1)[0]-.005)<1e-12)
 a.forEach(([t,v],i)=>{
  assert(!i||t>a[i-1][0])
  assert(Math.abs(v-5*(1-Math.exp(-1000*t)))<.001)
 })
})
test('parallel thermal and electrical scaling leaves baseline intact',()=>{
 const cfg={sink:2,contact:.5,part:{rjc:1,ron:65,ciss:760,coss:66}}
 const q=tools.parallel50(cfg,4,.3)
 assert.equal(q.contact,.125);assert.equal(q.part.ron,16.25);assert.equal(q.part.ciss,3040)
 assert.equal(q.part.coss,264);assert.equal(cfg.part.ron,65)
})
test('unresolved, drifting or missing tests cannot produce a passing result',()=>{
 const z={rows:[{input:{},heat:{issues:[]},issues:[],dev:0,drift:.1,peak:2}],thermal:{bad:0},risk:.4,bad:0,dynamic:{total:1,runs:[{issues:[]}],bad:0}}
 assert(tools.assess50(z).ok)
 for(const risk of [null,NaN,Infinity,1.1])assert(!tools.assess50({...z,risk}).ok)
 z.dynamic.runs=[];assert(!tools.assess50(z).ok)
 z.dynamic.runs=[{issues:[]}];z.rows[0].input=null;assert(!tools.assess50(z).ok)
})
test('checked scenarios sort ahead of cheaper failed alternatives',()=>{
 assert(tools.order50({ok:true,cost:2},{ok:false,cost:1})<0)
})
const converters=read('converters').split('const $=s=>')[0]
const dt=vm.runInNewContext(converters+'\n'+read('twin').split('const station=')[0]+'\nDT')
test('twin detects gaps and refuses duplicate timestamps',()=>{
 const p=dt.profile(0),sim=dt.simulator(p),e=dt.engine(p)
 e.ingest(sim(0));e.ingest(sim(5))
 assert(e.stats().gapCount>0)
 assert.throws(()=>e.ingest(sim(5)))
})
test('training and held-out replay do not leak updates',()=>{
 const p=dt.profile(0),sim=dt.simulator(p),e=dt.engine(p)
 for(let i=0;i<300;i++) e.ingest(sim(i,p.cmd,i>=60,i>=150,i===130),i<210)
 assert.equal(e.rows[209].estimate,e.rows[299].estimate)
 assert.equal(e.rows[209].res,e.rows[299].res)
 assert.equal(e.stats().skipped,1)
 assert(e.stats(90).online<e.stats(90).fixed)
})
test('CSV parser rejects invalid telemetry',()=>{
 assert.throws(()=>dt.parseLine('0,400,96,4,100,30,NaN,20,1,0,10,25',dt.profile(0)))
})
test('two-step audit checks the actual editable canvas',()=>{
 let response
 const fn=vm.runInNewContext(read('network').split('function physical(')[0]+'\n'+tools.steps50.toString()+'\nsteps50',{postMessage:x=>response=x})
 const d=require('../examples/canvas/routed.json')
 fn({data:{...d,steps:6000}})
 assert(!response.err,response.err)
 assert.equal(response.data[1][0],12000)
 assert(Number.isFinite(response.diff))
})

test('Twin CSV round trip keeps model and frozen frames for DAB, LLC and CLLC',()=>{
 for(const m of [0,6,7]){
  const p=dt.profile(m),sim=dt.simulator(p)
  const body=Array.from({length:10},(_,i)=>sim(i,p.cmd).join(',')+','+m+','+(i%2))
  const csv='\ufeff'+dt.fields.join(',')+',model,learn\r\n'+body.join('\r\n')
  const rows=dt.parseCSV(csv,p,10)
  assert.equal(rows.length,10)
  assert.equal(rows[0].learn,false)
  assert.equal(rows[1].learn,true)
  assert.equal(rows[1].raw.join(','),body[1].split(',').slice(0,12).join(','))
  assert.throws(()=>dt.parseCSV(csv,dt.profile(m===0?6:0)),/拓扑/)
 }
})
test('Twin CSV rejects misordered fields, inconsistent metadata and repeated timestamps',()=>{
 const p=dt.profile(0),r=dt.simulator(p)(0,p.cmd).join(','),header=dt.fields.join(',')
 assert.throws(()=>dt.parseCSV(header.replace('pin_W,pout_W','pout_W,pin_W')+'\n'+r,p),/列顺序/)
 assert.throws(()=>dt.parseCSV(header+',model\n'+r+',',p),/拓扑/)
 assert.throws(()=>dt.parseCSV(header+',learn\n'+r+',yes',p),/learn/)
 assert.throws(()=>dt.parseCSV(header+'\n'+r+'\n'+r,p),/第 3 行.*时间戳/)
 assert.throws(()=>dt.parseCSV(header+'\n'+r,p,10),/10/)
 assert.equal(dt.parseCSV(r,p,1,true)[0].raw.join(','),r)
 assert.equal(dt.parseCSV(header+'\n'+r.split(',').slice(0,11).join(','),p)[0].raw[11],null)
})

test('Held-out twin validation respects frozen frames in DAB, LLC and CLLC',()=>{
 for(const m of [0,6,7]){
  const p=dt.profile(m),sim=dt.simulator(p)
  const rows=Array.from({length:100},(_,i)=>({raw:sim(i,p.cmd,true,false),learn:false}))
  const frozen=dt.validateSplit(p,rows)
  assert.equal(frozen.allowed,0)
  assert.equal(frozen.updates,0)
  assert.equal(frozen.online,frozen.fixed)
  for(let i=70;i<100;i++)rows[i].learn=true
  assert.equal(dt.validateSplit(p,rows).online,frozen.online)
  rows[2].learn=true
  const mixed=dt.validateSplit(p,rows)
  assert.equal(mixed.allowed,1)
  assert.equal(mixed.split,70)
  assert.throws(()=>dt.validateSplit(p,rows.slice(0,19)),/20/)
 }
})
const parse50=vm.runInNewContext(read('studio50')+'\n'+read('canvas').split('function parseBrief(original,defaults){')[1].split('\n;(function(){')[0].replace(/^/,'function parseBrief(original,defaults){')+'\n;s=>specification50(parseBrief(s,()=>({light:25,limit:45,range:10,fmin:50,fmax:150})))')
test('Lab cannot silently replace bidirectional CLLC with DAB',()=>{
 assert.throws(()=>parse50('400 V 转 48 V，1 kW，双向 CLLC'),/反向/)
 assert.equal(parse50('400 V 转 48 V，1 kW，双向 DAB').mode50,1)
 assert.equal(parse50('400 V 转 48 V，1 kW，单侧谐振').mode50,3)
 assert.equal(parse50('400 V 转 48 V，1 kW，CLLC').mode50,4)
})
test('Lab keeps explicit current and transistor choices',()=>{
 const o=parse50('400 V 转 48 V，3 kW，DAB，IGBT，原边电流 30 A')
 assert.equal(o.limit50,30)
 assert.equal(o.tech50,2)
 assert.equal(o.mode50,2)
 assert.throws(()=>parse50('400 V 转 48 V，1 kW，Buck'),/一键实验室/)
})

