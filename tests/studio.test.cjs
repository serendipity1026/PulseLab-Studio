const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = name => fs.readFileSync('src/web/' + name + '.js', 'utf8')
function section(name, start, end) {
  const s = source(name)
  const i = s.indexOf(start), j = s.indexOf(end, i + 1)
  assert(i >= 0 && j > i, 'Missing source section in ' + name)
  return s.slice(i, j)
}

test('DAB integral matches the analytical power in both directions', () => {
  const dab = vm.runInNewContext(section('converters','function dab(', 'function fha(') + '\ndab')
  for (const phi of [-60,-15,0,15,60]) {
    const {p,theory} = dab({vin:400,vout:48,n:8,L:50,f:100,phi})
    assert(Math.abs(p - theory) < 1e-8)
    assert.equal(Math.sign(theory), Math.sign(phi))
  }
})

test('controller faults latch until reset', async () => {
  const {instance} = await WebAssembly.instantiate(fs.readFileSync('src/controller/ctrl.wasm'))
  const {step,reset,tripped} = instance.exports
  const run = amps => step(12,0,amps,0.04,1,1e-4,10,1e-4)
  reset()
  assert(run(0)>0)
  assert.equal(run(11),0)
  assert.equal(tripped(),1)
  assert.equal(run(0),0)
  reset()
  assert.equal(tripped(),0)
  assert(run(0)>0)
})

const network = section('network','function boardCore()', 'function physical(')
test('the 48% duty example has higher output and ripple than 45%', () => {
  const B = vm.runInNewContext(network + '\nboardCore()')
  const solve = file => {
    const d = JSON.parse(fs.readFileSync('examples/canvas/'+file+'.json'))
    const rows = B.solve(d).rows
    const v = rows.slice(Math.ceil(0.9*rows.length)).map(x=>x[1])
    return {avg:v.reduce((a,b)=>a+b,0)/v.length, pp:Math.max(...v)-Math.min(...v)}
  }
  const a = solve('routed'), b = solve('duty48')
  assert(Math.abs(a.avg - 10.339) < 0.005)
  assert(Math.abs(b.avg - 11.082) < 0.005)
  assert(b.pp > a.pp)
})

test('constrained routing rejects a contradiction before simulation', () => {
  let result
  const code = [network,section('matching','function graphSource43(', 'function match43('),
    section('wiring','function expand44(', 'function invalidate44('),'worker44'].join('\n')
  const run = vm.runInNewContext(code,{postMessage:r=>{result=r}})
  run({data:{text:'V1 in 0 12\nR1 ?x(in|out) 0 10\n.different ?x ?x',limit:10,sims:10}})
  assert.equal(result.trials,2)
  assert.equal(result.solved,0)
  assert.equal(result.best.length,0)
})

for (const type of [0,1,2]) for (const kind of ['weak','normal']) {
  test(['DAB','LLC','CLLC'][type]+' / '+kind+' energy certificate', () => {
    const fixture = JSON.parse(fs.readFileSync('examples/energy/'+kind+type+'.json'))
    const p = fixture.p
    const source = section('energy','function energyModel44(', 'function energyReport44(')
    const result = vm.runInNewContext(source+'\nenergyBound44(energyModel44())',{
      nums35:()=>[p.phase,p.kp,p.ki,p.leak,p.go,p.gon,p.vs,p.slope,p.cgd,p.ms],
      val:()=>type
    })
    assert.equal(result.deck,fixture.deck)
    assert.equal(result.contraction, kind==='weak')
    assert.deepEqual({...result.fractions}, fixture.fractions)
  })
}
