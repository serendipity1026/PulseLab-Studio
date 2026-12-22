// Offline smoke test against the packaged file origin. No external navigation.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const page=await browser.newPage({viewport:{width:1400,height:940}})
  page.setDefaultTimeout(14000)
  const issues=[]
  page.on('console',m=>{if(m.type()==='error'||/violates|Content Security Policy/i.test(m.text()))issues.push(m.text().slice(0,210))})
  page.on('pageerror',e=>issues.push(e.message.slice(0,220)))
  const doc=await browser.newPage()
  await doc.setContent('<h1>PulseLab PDF test 51</h1>')
  const pdf=await doc.pdf()
  await doc.close()
  try{
   await page.goto(pathToFileURL(path.resolve('dist/PulseLab-51.html')).href)
   await page.waitForFunction(()=>window.pdfjsLib && window.engine23 && document.querySelector('#tabs [data-index]'))
   for(const i of [0,1,2,3]){
    await page.locator('#tabs [data-index="'+i+'"]').click()
    assert.equal(await page.locator('body').getAttribute('data-view'),String(i))
    if(i===0){
     await page.locator('#extra button').click()
     await page.locator('#legend button').first().click()
     await page.locator('[data-bind="tool16"]').click()
    }
   }
   const frame=page.frameLocator('#buck')
   await frame.locator('#down').click()
   await frame.locator('[data-bind="buck3"]').click()
   assert.equal(await frame.locator('[data-bind="buck3"]').getAttribute('class'),'on')
   await frame.locator('#controls input').first().press('ArrowRight')
   console.log('PASS topology, controls and Buck srcdoc')
   await page.evaluate(()=>Pro.open(4))
   await page.locator('#x_sheet').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:pdf})
   for(let i=0;i<2;i++){
    await page.locator('#x_material').fill('')
    console.log('PDF pass',i+1);await page.locator('#x_loadSheet').click()
    await page.waitForFunction(()=>document.getElementById('x_material').value.includes('PulseLab')).catch(async e=>{console.log('PDF state',await page.evaluate(()=>[document.querySelector('#x_notice').innerText,document.querySelector('#x_material').value.slice(0,120)]));throw e})
   }
   console.log('PASS repeated local PDF imports')
   await page.evaluate(()=>Pro.open(0))
   const engine=await page.evaluate(async()=>{
    const src=window.engine23.replaceAll('import.meta.url','self.location.href')+'\nonmessage=async()=>{try{const s=new Simulation();await s.start();s.setNetList("PulseLab transient\\nV1 in 0 1\\nR1 in out 1k\\nC1 out 0 1u\\n.tran 10u 1m uic\\n.end");let r=await s.runSim();postMessage(r.data[0].values.length)}catch(e){postMessage(e.message)}}'
    return new Promise(resolve=>{
     let url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),w=new Worker(url)
     const done=x=>{clearTimeout(timer);w.terminate();URL.revokeObjectURL(url);resolve(x)}
     const timer=setTimeout(()=>done('timeout'),30000)
     w.onmessage=e=>done(e.data);w.onerror=e=>done(e.message);w.postMessage(1)
    })
   })
   console.log('RC samples',engine)
   assert(engine>4)
   assert.deepEqual(issues,[])
   console.log('PASS simulation worker and CSP')
  }finally{if(issues.length)console.error(issues.slice(0,6))}
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1})
