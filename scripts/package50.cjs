const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync:exec}=require('node:child_process')
const {version,id}=require('./manual.cjs')
const tmp=fs.mkdtempSync('.cache/package-')
const file='dist/PulseLab-Studio-'+version+'-x64-Setup.exe'
for(const name of ['PulseLab-Studio-50.0.exe','PulseLab-50.html','Manual.html','engine23.js','pdf23.js','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','eecircuit-engine-LICENSE.txt','pdfjs-dist-LICENSE.txt'])fs.copyFileSync('dist/'+name,tmp+'/'+name)
for(const name of ['local.mjs','package.json','package-lock.json']){fs.mkdirSync(tmp+'/Inference',{recursive:true});fs.copyFileSync('dist/Inference/'+name,tmp+'/Inference/'+name)}
fs.cpSync('examples',tmp+'/examples',{recursive:true})
fs.copyFileSync('THIRD_PARTY.md',tmp+'/THIRD_PARTY.md')
fs.writeFileSync('.cache/Setup.cs',fs.readFileSync('scripts/Setup50.cs','utf8').replace('__BUILD__',version+'-'+id))
exec('tar.exe',['-a','-cf',path.resolve('.cache/bundle.zip'),'-C',tmp,'.'])
exec(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),[
 '/nologo','/codepage:65001','/target:winexe','/platform:x64','/win32icon:'+path.resolve('assets/PulseLab.ico'),
 '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/reference:Microsoft.CSharp.dll',
 '/resource:'+path.resolve('.cache/bundle.zip')+',bundle','/out:'+path.resolve(file),path.resolve('.cache/Setup.cs')],{stdio:'inherit'})
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
exec(path.resolve(file),['--verify',path.resolve(tmp+'-test')],{windowsHide:true,timeout:90000})
for(const f of fs.readdirSync(tmp,{recursive:true})){
 if(fs.statSync(tmp+'/'+f).isFile()&&hash(tmp+'/'+f)!==hash(tmp+'-test/releases/'+version+'-'+id+'/'+f))throw Error('Installer mismatch '+f)
}
fs.writeFileSync(file+'.sha256',hash(file)+'  '+path.basename(file)+'\n')
console.log('Verified installer',file,hash(file))
