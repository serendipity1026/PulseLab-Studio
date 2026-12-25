const fs=require('node:fs'),path=require('node:path'),{execFileSync:exec}=require('node:child_process')
const dir=fs.mkdtempSync('.cache/portcheck-')
const exe=path.resolve(dir,'check.exe')
try{
 exec(path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),[
  '/nologo','/codepage:65001','/platform:x64','/target:exe','/reference:System.Web.Extensions.dll',
  '/out:'+exe,...['src/desktop/Telemetry.cs','src/desktop/DevicePorts.cs','tests/DevicePortCheck.cs'].map(f=>path.resolve(f))
 ],{stdio:'inherit',windowsHide:true})
 exec(exe,[],{stdio:'inherit',windowsHide:true,timeout:20000})
}finally{fs.rmSync(dir,{recursive:true,force:true})}
