const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
function policy(env=process.env){
  const id=(env.PULSELAB_SIGN_THUMBPRINT||'').trim()
  if(!/^(0|1)$/.test(env.PULSELAB_REQUIRE_SIGNATURE??'0'))throw Error('PULSELAB_REQUIRE_SIGNATURE must be 0 or 1')
  if(id&&!/^[0-9a-f]{40}$/i.test(id))throw Error('Invalid signing certificate thumbprint')
  if(!id&&env.PULSELAB_REQUIRE_SIGNATURE==='1')throw Error('Code signing is required but no signing certificate was selected')
  return id.toUpperCase()
}
function processFile(file,verify=false){
  const id=policy()
  if(!id&&!verify)return
  const args=['-NoLogo','-NoProfile','-NonInteractive','-File',path.join(__dirname,'sign-windows.ps1'),'-Path',path.resolve(file)]
  if(verify)args.push('-VerifyOnly')
  execFileSync('pwsh.exe',args,{env:{...process.env,PULSELAB_SIGN_THUMBPRINT:id},windowsHide:true,stdio:'inherit'})
}
function verifyBundle(file,setup){
  const dir=fs.mkdtempSync('.cache/check-signer-')
  const exe=path.join(dir,setup)
  try{
    const content=execFileSync('tar.exe',['-xOf',file,setup],{maxBuffer:512*1024*1024})
    fs.writeFileSync(exe,content,{flag:'wx'})
    processFile(exe,true)
  }finally{
    fs.rmSync(exe,{force:true})
    fs.rmdirSync(dir)
  }
}
module.exports={policy,processFile,verifyBundle}
