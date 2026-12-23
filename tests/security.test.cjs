const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const crypto=require('node:crypto')
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')
const {cell,row}=vm.runInNewContext(read('src/web/csv.js')+'\n;({cell:csvField51,row:csvRow51})')
test('Spreadsheet export protects untrusted cells and headers, including whitespace',()=>{
 for(const value of ['=1+1','+text','-text','@name','  =1','\t+12','\r\n@sum','\uFEFF=1','\u200b＠abc','-1+2','＋test']){
  assert.equal(cell(value,true),String.fromCharCode(34,39)+value+String.fromCharCode(34),value)
 }
})
test('Numeric cells preserve signed measurements, exponents and ordinary text',()=>{
 for(const v of [-1.03,-4e-6,0,34,'-1.03','-1.2E+5','+.25','-0','-1e-4','A-B'])assert.equal(cell(v),String(v))
 assert.equal(row(['x,"y"','line\nbreak','a;b',-1]),'"x,""y""","line\nbreak","a;b",-1')
 assert.equal(row(['title',-1,'=1+2'],true),'"title","-1","\'=1+2"')
})
test('Built shell authorizes just the shipped scripts, including the Buck frame',t=>{
 const file='dist/PulseLab-51.html'
 if(!fs.existsSync(file))return t.skip('Run npm run build first')
 const html=read(file),buck=read('src/web/buck.html')
 const csp=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1]
 for(const policy of ["default-src 'none'","base-uri 'none'","script-src-attr 'none'","worker-src blob:","form-action 'none'","object-src 'none'"])assert(csp.split('; ').includes(policy))
 const connections=csp.split(';').map(s=>s.trim()).filter(s=>s.startsWith('connect-src '))
 assert.deepEqual(connections,['connect-src data: ws://127.0.0.1:* ws://localhost:* wss://127.0.0.1:* wss://localhost:*'])
 const allowed=csp.split('; ').find(x=>x.startsWith('script-src ')).split(' ').slice(1)
 const body=[html,buck].flatMap(s=>[...s.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/gi)].map(x=>x[1]))
 assert.equal(body.length,4)
 assert.deepEqual(allowed,["'wasm-unsafe-eval'",...body.map(s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'")])
})
test('No inline DOM event attributes in the UI or its HTML templates',()=>{
 for(const name of fs.readdirSync('src/web').filter(f=>/\.(html|js)$/.test(f))){
  const attr=read('src/web/'+name).match(/\son(?:click|input|change|error|load|keydown|pointerdown|focus|submit|mouseover)\s*=/i)
  assert(!attr,name)
 }
})
test('Inference lock contains only the audited tar build under cmake-js',()=>{
 const pkg=require('../src/inference/package.json'),lock=require('../src/inference/package-lock.json')
 const tar=Object.entries(lock.packages).filter(([key])=>key.endsWith('node_modules/tar')).map(([,v])=>v.version)
 assert.deepEqual(tar,[pkg.overrides['cmake-js'].tar])
 const [major,minor,patch]=tar[0].split('.').map(Number)
 assert(major>=8 && (major>8||minor>0||patch>=2))
})

