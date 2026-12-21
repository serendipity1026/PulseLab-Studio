const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url')
fs.mkdirSync(".cache/guide",{recursive:true})
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{const p=await b.newPage({viewport:{width:1440,height:890}})
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000)
await p.goto(pathToFileURL(require('path').resolve('dist/PulseLab-51.html')).href)
const snap=async(n,shot=true)=>{await p.waitForTimeout(180);fs.writeFileSync('.cache/guide/'+n+'.txt',(await p.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,2600));if(shot)await p.screenshot({path:'.cache/guide/'+n+'.png'})}
await snap('home');await p.click('#start50');await snap('lab');
for(const i of [1,2,3,4,5]){await p.click('#x_nav50'+i);await snap('lab'+i);if(i===1){await p.click('#x_rc50');await p.waitForTimeout(1500);await snap('rc')}if(i===5){await p.click('#x_cert51');await snap('cert')}}
for(let i=0;i<11;i++){await p.evaluate(i=>choose(i),i);await snap('c'+i,[0,1,4,7,8].includes(i))}
for(let i=0;i<27;i++){await p.evaluate(i=>Pro.open(i),i);await snap('p'+i,[0,1,7,20,21,22,25].includes(i))}
if(errors.length)throw Error(errors.join("\n"))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
