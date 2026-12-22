const fs=require('node:fs')
const path=require('node:path')
const {execFileSync:exec}=require('node:child_process')
function checkUpdate({version,hash,size,file,stamp,xml,live=false}){
  const {tag,zip,url}=require('./publish-standard.cjs').names(version)
  const dir=fs.mkdtempSync('.cache/validate-')
  const client=fs.readFileSync('src/desktop/Updates.cs','utf8').replace('__PL_VERSION__',version).replace('__PL_PUBLIC__',xml||require('./update-public.json').xml)
  fs.writeFileSync(dir+'/Client.cs',client)
  const harness=dir+'/check.exe'
  exec(path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),[
    '/nologo','/codepage:65001','/target:exe','/reference:System.Web.Extensions.dll','/reference:System.IO.Compression.dll',
    '/out:'+path.resolve(harness),path.resolve(dir,'Client.cs'),path.resolve('tests','UpdateFeedCheck.cs')
  ],{stdio:'inherit',windowsHide:true})
  if(live)return exec(harness,['live'],{stdio:'inherit',windowsHide:true,timeout:240000})
  fs.writeFileSync(dir+'/feed.json',JSON.stringify({draft:false,prerelease:false,tag_name:tag,body:stamp,
    assets:[{name:zip,state:'uploaded',size,browser_download_url:url,digest:'sha256:'+hash}]}))
  exec(harness,[dir+'/feed.json',file],{stdio:'inherit',windowsHide:true,timeout:60000})
}
module.exports=checkUpdate
if(require.main===module)checkUpdate({version:require('../package.json').version,live:true})

