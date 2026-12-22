const test=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const code=fs.readFileSync('src/web/updates.js','utf8')
function page(){
 const elements={},actions=[]
 let receive
 const get=id=>elements[id]??={hidden:true,toggleAttribute(k,v){this[k]=v},style:{}}
 const document={head:{append(){}},body:{append(){}},getElementById:get,createElement(){return {setAttribute(){},showModal(){},close(){}}}}
 const webview={postMessage:m=>actions.push(m),addEventListener:(_,fn)=>receive=fn}
 vm.runInNewContext(code,{document,window:{studioDesktop:true,chrome:{webview}}})
 const status=s=>receive({data:'update:'+JSON.stringify({current:'51.0.4',enabled:true,...s})})
 return {get,status,actions}
}
test('Update UI checks manually and sends only fixed commands to the desktop',()=>{
 const {get,status,actions}=page()
 get('plUpdate').onclick()
 status({state:'available',latest:'51.0.5'})
 get('plUpdateGo').onclick()
 status({ready:true,state:'ready',latest:'51.0.5'})
 get('plUpdateGo').onclick()
 assert.deepEqual(actions,['update:check','update:download','update:apply'])
 assert.equal(get('plUpdate')['data-new'],true)
})
test('Update options support opt-out, retry and background operation',()=>{
 const {get,status,actions}=page()
 status({busy:true,state:'downloading',auto:true})
 assert.equal(get('plUpdateGo').disabled,true)
 get('plUpdateAuto').onchange({target:{checked:false}})
 get('plUpdate').onclick()
 status({state:'error',auto:false})
 assert.equal(get('plUpdateAuto').checked,false)
 assert.equal(get('plUpdateGo').disabled,false)
 get('plUpdateGo').onclick()
 assert.deepEqual(actions,['update:off','update:status','update:check'])
})
test('Browser edition does not expose native updates or a private signing key',()=>{
 vm.runInNewContext(code,{window:{}})
 const {xml}=require('../scripts/update-public.json')
 assert.match(xml,/^<RSAKeyValue><Modulus>[A-Za-z0-9+/=]+<\/Modulus><Exponent>AQAB<\/Exponent><\/RSAKeyValue>$/)
 assert.equal(require('../scripts/update-stamp.cjs').verify('51.0.4','a'.repeat(64),'x'.repeat(512)),false)
})


