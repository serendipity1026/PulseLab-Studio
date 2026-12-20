const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const read=f=>fs.readFileSync('src/web/'+f+'.js','utf8')
const {stats51,readLT51,compare51,lift51,bridge51}=vm.runInNewContext(read('accuracy51')+'\n'+read('proof51')+'\n;({stats51,readLT51,compare51,lift51,bridge51})')
const ref=require('../examples/ti-reference.json')
test('nine LTspice baselines include both switching edges and finite samples',()=>{
 assert.equal(Object.keys(ref.stats).length,9)
 for(const t of [25,85,125])for(const v of [12,24,36]){
  const x=ref.stats[t+'-'+v]
  assert.equal(x.trace.length,1001)
  assert(x.on>100&&x.off>610&&x.on<x.off)
  assert(x.charge>0&&x.amps>0)
  assert.equal(compare51(x,x,v).ratio,0)
  assert(!compare51({...x,off:x.off+6},x,v).pass)
  assert(!compare51({...x,charge:x.charge*1.1},x,v).pass)
 }
})
test('waveform completeness, event direction and charge integration',()=>{
 const a=Array.from({length:1001},(_,i)=>[i*1e-9,i<115||i>=625?24:0,0,3,.1])
 const x=stats51(a,24)
 assert(Math.abs(x.charge-60)<1e-7)
 assert(Math.abs(x.on-114.5)<1e-6&&Math.abs(x.off-624.5)<1e-6)
 assert.throws(()=>stats51(a.slice(0,500),24))
 assert.throws(()=>stats51(a.map(x=>[x[0],24,0,0,0]),24))
 assert.throws(()=>readLT51('binary'))
})
test('common mode moves the fixture and preserves the imported subcircuit',()=>{
 const tail='.temp 25\n.subckt part 1 2 3\nR43testS 0 1 5\n.ends'
 const x=lift51(ref.prefix+'\n'+tail)
 assert(x.includes('Vdc bus cm51 24')&&x.includes('Vgate cmd cm51'))
 assert(x.includes('L43testS cm51')&&x.endsWith(tail))
})
for(let m=0;m<=2;m++)test('passive bridge '+m+' exact benchmark and admissible box',()=>{
 const x=require('../examples/proof51-'+m+'.json')
 assert.equal(bridge51(x.p).deck,x.deck)
 for(const R of [.25,100])for(const Cgd of [1,2000]){
  const w=bridge51({...x.p,R,Cgd,kp:0,leak:1})
  assert(Object.values(w.rates).every(v=>v>=w.beta))
 }
 for(const q of [{ki:0},{R:-1},{Cgd:Infinity},{leak:0},{kp:-1}])assert.throws(()=>bridge51({...x.p,...q}))
})


test('reference terminal is forwarded to all three sense branches or rejected',()=>{
 const lib=read('vendor-bridge')
 const rewrite=vm.runInNewContext(lib.slice(lib.indexOf('function returnPort51('))+'\nreturnPort51')
 const names=['gs','gd','ds']
 const sample=names.map(x=>'.subckt c'+x+' 1 2 3 4\nv1 7 0 DC 0.0V\n.ends c'+x).join('\n')+
 '\n.SUBCKT CSD19536KCS 1 2 3\n'+names.map(x=>'xc'+x+' 1 2 1 3 c'+x).join('\n')
 assert.equal(rewrite(sample).match(/ref51/g).length,10)
 assert.throws(()=>rewrite(sample.replace('xcgs','broken')))
})
test('V51 evidence includes failed starts without crediting incomplete waveforms',()=>{
 const data=require('../examples/evidence51.json')
 assert.equal(data.hash,ref.hash)
 for(const [i,g] of data.accuracy.entries()){
  assert.equal(g.length,i?4:36)
  for(const x of g)if(x.failed)assert(!x.vs)
 }
 for(const c of data.closedLoop){
  assert.equal(c.cases.length,3)
  for(const x of c.cases)if(x.failed)assert.equal(x.mean,undefined)
 }
})
test('common-mode ramp keeps source return aligned',()=>{
 const h=ref.prefix.replace('s43test CSD','s43test 0 CSD')
 assert(lift51(h+'\n.temp 25',true).includes('s43test cm51 CSD'))
})

