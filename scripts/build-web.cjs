const fs = require('node:fs')
const path = require('node:path')
const { Script } = require('node:vm')
const assert = require('node:assert/strict')
process.chdir(path.resolve(__dirname, '..'))
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const web = file => read('src/web/' + file)
const order = JSON.parse(web('order.json'))
const chunks = order.map(name => web(name + '.js'))
const assets = {
  EVIDENCE51: read('examples/evidence51.json'),
  TI_REFERENCE51: read('examples/ti-reference.json'),
  DECK50: read('examples/rc50.cir'),
  REFERENCE50: read('examples/rc50.json'),
  BUCK_HTML: web('buck.html'),
  BUCK_DECK: read('examples/buck.cir'),
  BOARD_TEMPLATES: {stm:read('src/controller/stm32f103_hal.c'),esp:read('src/controller/esp32_arduino.c'),ti:read('src/controller/c2000_sci.c')},
  CTRL_SOURCE: read('src/controller/ctrl.c'),
  CTRL_BINARY: fs.readFileSync('src/controller/ctrl.wasm').toString('base64'),
  NETWORK_SHADER: web('network.wgsl'),
  LARGE_SHADER: web('large.wgsl'),
  SPIN_SHADER: web('spin.wgsl')
}
// Preserve the shared lexical scope of the canvas, workbench and worker factories.
let js = chunks.join('\n')
for (const [key, value] of Object.entries(assets)) {
  const token = '__' + key + '__'
  assert.equal(js.split(token).length, 2, token)
  js = js.replace(token, () => JSON.stringify(value).replaceAll('<', '\\u003c'))
}
new Script(js, {filename: 'PulseLab.js'})
assert(!/<\/script/i.test(js))
const html = web('shell.html').replace('<!-- WEB_ENTRY -->', () => '<script>\n' + js + '\n</script>')
assert(html.includes('const Pro='))
const write = (file, value) => fs.writeFileSync('dist/' + file, value)
fs.mkdirSync('dist/Inference', {recursive:true})
const release=require('./manual.cjs')
const versioned=html.replaceAll('PulseLab Studio 44.0','PulseLab Studio '+release.label).replace('PulseLab <b>44.0</b>','PulseLab <b>'+release.label+'</b>').replace('id=ver>44.0','id=ver>'+release.label).replace('<b>'+release.label+'</b>', '<b title="'+release.label+'">'+release.version+'</b>')
const engine = read('node_modules/eecircuit-engine/dist/eecircuit-engine.mjs').trim()
const marker = 'export { o as Simulation };'
assert(engine.includes(marker), 'Unexpected engine export. Restore package-lock.json and run npm ci.')
// Chromium cannot enforce subresource integrity for sibling file:// scripts.
// Embed local assets, authorize their final byte sequences and keep workers isolated.
const literal=value=>JSON.stringify(value).replaceAll('<','\\u003c')
const worker=read('node_modules/pdfjs-dist/build/pdf.worker.min.mjs')
const workerExport='export{WorkerMessageHandler};'
assert(worker.trimEnd().endsWith(workerExport),'Review changed PDF.js worker format')
// A classic worker works from a file origin without importing any blob modules.
const workerCode=worker.replace(workerExport,'').replaceAll('import.meta.url','self.location.href')
new Script(workerCode,{filename:'PDFWorker.js'})
const libraries='window.engine23='+literal(engine.replace(marker,'const Simulation=o;'))+';\nwindow.pdfWorkerSource='+literal(workerCode)+';'
const pdf=read('node_modules/pdfjs-dist/build/pdf.min.mjs')
assert(!/<\/script/i.test(pdf))
const page=versioned.replace('<!-- LOCAL_LIBRARIES -->',()=>'<script>'+libraries+'</script><script type="module">'+pdf+'</script>')
function scripts(source,count){
 const found=[...source.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/gi)]
 assert.equal(found.length,count,'Review newly added script elements')
 return found.map(m=>m[1])
}
const sources=[...scripts(page,3),...scripts(assets.BUCK_HTML,1)]
const hashes=sources.map(code=>"'sha256-"+require('node:crypto').createHash('sha256').update(code).digest('base64')+"'")
assert(page.includes('__SCRIPT_HASHES__'))
write('PulseLab-51.html',page.replace('__SCRIPT_HASHES__',hashes.join(' ')))
for (const name of ['eecircuit-engine', 'pdfjs-dist']) {
  fs.copyFileSync('node_modules/' + name + '/LICENSE', 'dist/' + name + '-LICENSE.txt')
}
for (const file of ['package.json', 'package-lock.json', 'local.mjs']) {
  fs.copyFileSync('src/inference/' + file, 'dist/Inference/' + file)
}
console.log('Built dist/PulseLab-51.html from', order.length, 'source files.')
