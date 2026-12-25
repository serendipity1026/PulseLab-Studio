// Offline smoke test against the packaged file origin. No external navigation.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
// Exercise the packaged UI against a real, ephemeral loopback-only server.
async function checkTelemetry(page){
 const server=require('node:http').createServer()
 const peers=new Set(),hosts=[]
 server.on('upgrade',(request,socket)=>{
  peers.add(socket)
  socket.on('error',()=>socket.destroy())
  socket.on('close',()=>peers.delete(socket))
  const key=request.headers['sec-websocket-key']
  const accept=require('node:crypto').createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  hosts.push(request.headers.host)
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n')
  socket.on('data',()=>socket.end(Buffer.from([0x88,0])))
  // Single server text frame with two complete records, payload under 126 bytes.
  const data=Buffer.from('0.1,400,96,4,100,30,950,910,3,0,10,35\n0.2,400,96,4,100,30,951,911,3,0,10,36')
  socket.write(Buffer.concat([Buffer.from([0x81,data.length]),data]))
 })
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
 try{
  const port=server.address().port
  await page.locator('#tabs [data-index="4"]').click()
  await page.locator('#dio').click()
  assert.equal(await page.locator('#durl').inputValue(),'ws://127.0.0.1:8765')
  for(const host of ['127.0.0.1','localhost']){
   await page.locator('#durl').fill('ws://'+host+':'+port)
   await page.locator('#dsocket').click()
   await page.waitForFunction(()=>document.querySelector('#dsource').textContent==='本机数据流' && document.querySelector('#dtime').textContent.includes('/　2 帧') && station.run.rows.at(-1)?.t===0.2 && document.querySelector('#dnote').textContent.includes('已收到有效帧'),null,{timeout:6500})
   assert.equal(hosts.at(-1),host+':'+port)
   await page.locator('#ddisconnect').click()
   await page.waitForFunction(()=>document.querySelector('#dtime').textContent.includes('已暂停'))
   assert.match(await page.locator('#dnote').innerText(),/已断开/)
   console.log('PASS telemetry WebSocket',host,'two valid frames and disconnect')
  }
  for(const url of ['ws://[::1]:8765','ws://localhost.example.invalid:8765','wss://user@localhost:8765','https://127.0.0.1:8765']){
   await page.locator('#durl').fill(url)
   await page.locator('#dsocket').click()
   assert.match(await page.locator('#dnote').innerText(),/仅支持本机/)
  }
  assert.equal(hosts.length,2)
 }catch(e){
  console.error('Telemetry check:',await page.locator('#dnote').textContent(),await page.locator('#dtime').textContent(),hosts)
  throw e
 }finally{
  for(const peer of peers)peer.destroy()
  server.close()
 }
}
// Simulate only the desktop message bridge, without enumerating or opening a real COM port.
async function checkSerialUI(browser,url){
 const page=await browser.newPage({viewport:{width:1400,height:940}})
 page.setDefaultTimeout(8000)
 try{
  await page.addInitScript(()=>{
   window.studioDesktop=true
   const bridge=new EventTarget()
   window.chrome.webview=bridge
   window.testCommands=[]
   window.testReply=data=>bridge.dispatchEvent(new MessageEvent('message',{data}))
   bridge.postMessage=msg=>{if(typeof msg==='string'&&msg.startsWith('dt:'))window.testCommands.push(msg)}
  })
  await page.goto(url)
  await page.locator('#tabs [data-index="4"]').click()
  await page.locator('#dio').click()
  await page.evaluate(()=>window.testReply('dt:ports:'))
  await page.locator('#dserial').click()
  assert.match(await page.locator('#dnote').innerText(),/未检测到/)
  await page.locator('#drescan').click()
  await page.evaluate(()=>window.testReply('dt:ports:COM1,COM42'))
  await page.locator('#dportlist').selectOption('COM42')
  await page.locator('#dbaud').selectOption('230400')
  await page.locator('#dserial').click()
  assert.deepEqual(await page.evaluate(()=>window.testCommands.filter(x=>x!=='dt:scan')),['dt:open:COM42:230400'])
  await page.evaluate(()=>window.testReply('dt:open'))
  assert.match(await page.locator('#dtime').textContent(),/等待首帧/)
  await page.evaluate(()=>window.testReply('dt:row:invalid'))
  assert.match(await page.locator('#dnote').textContent(),/等待有效帧/)
  await page.evaluate(()=>window.testReply('dt:row:0.1,400,96,4,100,30,950,910,3,0,10,35'))
  await page.waitForFunction(()=>document.querySelector('#dtime').textContent.includes('1 帧'))
  assert.match(await page.locator('#dnote').textContent(),/串口遥测已收到有效帧/)
  await page.locator('#ddisconnect').click()
  assert.equal(await page.evaluate(()=>window.testCommands.at(-1)),'dt:stop')
  await page.locator('#ddryrun').click()
  assert.match(await page.locator('#dstatusHW').textContent(),/演练.*自检帧连续/)
  assert.match(await page.locator('#dcounts').textContent(),/5 \/ 5/)
  assert.equal(await page.evaluate(()=>window.testCommands.filter(x=>x.startsWith('dt:open')).length),1)
  const discover=ports=>page.evaluate(ports=>window.testReply('dt:devices:'+JSON.stringify({ports,devices:ports.map(com=>({com,name:'USB UART',vid:'1A86',pid:'7523'}))})),ports)
  await discover(['COM1','COM42','COM9'])
  assert.match(await page.locator('#ddevices').innerText(),/CH340/)
  assert.equal(await page.locator('#dportlist').inputValue(),'COM9')
  await page.locator('#dbaud').selectOption('auto')
  await page.locator('#dserial').click()
  await page.evaluate(()=>window.testReply('dt:open'))
  await page.waitForFunction(()=>window.testCommands.includes('dt:open:COM9:9600'))
  await page.evaluate(()=>{
   window.testReply('dt:open')
   window.testReply('dt:row:PLTEST,STM32F103C8T6,10,1000\r\nPLTEST,STM32F103C8T6,11,1100')
  })
  assert.equal(await page.locator('#dbaud').inputValue(),'9600')
  assert.equal(await page.evaluate(()=>station.run.rows.length),0)
  assert.match(await page.locator('#dstatusHW').textContent(),/自检帧连续/)
  await discover(['COM1','COM42'])
  assert.equal(await page.evaluate(()=>window.testCommands.at(-1)),'dt:stop')
  assert.match(await page.locator('#dnote').innerText(),/拔出/)
  await page.locator('#dhw details').last().evaluate(el=>el.previousElementSibling.open=true)
  await page.locator('#da0').fill('10');await page.locator('#da1').fill('20')
  await page.locator('#dy0').fill('1');await page.locator('#dy1').fill('2')
  await page.locator('#dchannel').selectOption('1')
  await page.locator('#dfit').click()
  await page.locator('#dmapApply').click()
  await page.locator('#dserial').click()
  await page.evaluate(()=>{
   window.testReply('dt:open')
   window.testReply('dt:row:0.1,4000,96,4,100,30,950,910,3,0,10,35')
  })
  assert.equal(await page.evaluate(()=>station.run.rows.at(-1).raw[1]),400)
  await page.locator('#ddisconnect').click()
  await page.locator('#dmapReset').click()
  await page.locator('#dprotocol').selectOption('rtu')
  await page.locator('#dserial').click()
  assert.match(await page.evaluate(()=>window.testCommands.at(-1)),/:rtu$/)
  await page.evaluate(()=>{window.testReply('dt:open');window.testReply('dt:row:RTU:010302000A3843')})
  assert.match(await page.locator('#dpreview').textContent(),/10/)
  assert.equal(await page.evaluate(()=>station.run.rows.length),0)
  await page.locator('#ddisconnect').click()
  console.log('PASS self-test isolation, hotplug, automatic baud, disconnect, two-point calibration and RTU preview')
  console.log('PASS simulated serial bridge: rescan, baud, wait, invalid/valid frame and stop')
 }finally{await page.close()}
}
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
   await checkTelemetry(page)
   await checkSerialUI(browser,page.url())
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
