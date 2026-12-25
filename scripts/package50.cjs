const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync:exec}=require('node:child_process')
const {version,id}=require('./manual.cjs')
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const boot='.cache/WebView2Bootstrapper.exe'
if(!fs.existsSync(boot))exec('curl.exe',['-fsSL','--max-time','90','-o',boot,'https://go.microsoft.com/fwlink/p/?LinkId=2124703'])
exec('pwsh.exe',['-NoProfile','-NonInteractive','-Command',"$s=Get-AuthenticodeSignature .cache/WebView2Bootstrapper.exe; if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*'){exit 1}"],{windowsHide:true})
for(const script of ['check-ports','check-security','capture-guide','guide'])exec(process.execPath,['scripts/'+script+'.cjs'],{stdio:'inherit',windowsHide:true})
const signing=require('./signing.cjs')
signing.policy()
const tmp=fs.mkdtempSync('.cache/package-')
const file='dist/PulseLab-Studio-'+version+'-x64-Setup.exe'
for(const name of ['PulseLab-Studio-51.0.exe','PulseLab-51.html','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','eecircuit-engine-LICENSE.txt','pdfjs-dist-LICENSE.txt'])fs.copyFileSync('dist/'+name,tmp+'/'+name)
for(const name of ['local.mjs','package.json','package-lock.json']){fs.mkdirSync(tmp+'/Inference',{recursive:true});fs.copyFileSync('dist/Inference/'+name,tmp+'/Inference/'+name)}
for(const file of fs.readdirSync('examples',{recursive:true})){
 const source=path.join('examples',file),entry=fs.lstatSync(source)
 if(entry.isDirectory())continue
 if(!entry.isFile()||!/\.(cir|csv|json|py)$/i.test(file))throw Error('Unapproved example '+file)
 if(fs.existsSync('.git'))exec('git',['ls-files','--error-unmatch','--',source])
 fs.mkdirSync(path.dirname(path.join(tmp,source)),{recursive:true})
 fs.copyFileSync(source,path.join(tmp,source))
}
fs.copyFileSync('THIRD_PARTY.md',tmp+'/THIRD_PARTY.md')
fs.mkdirSync(tmp+'/WebView2')
fs.copyFileSync(boot,tmp+'/WebView2/MicrosoftEdgeWebview2Setup.exe')
fs.copyFileSync('dist/Guide-zh.html',tmp+'/Manual.html')
fs.copyFileSync('dist/UserGuide.pdf',tmp+'/UserGuide.pdf')
fs.copyFileSync('dist/Manual.html',tmp+'/Reference.html')
signing.processFile(tmp+'/PulseLab-Studio-51.0.exe')
const items=fs.readdirSync(tmp,{recursive:true}).filter(f=>fs.statSync(tmp+'/'+f).isFile()).sort()
fs.writeFileSync(tmp+'/SHA256.txt',items.map(f=>hash(tmp+'/'+f)+'  '+f).join('\n')+'\n')
fs.writeFileSync('.cache/Setup.cs',fs.readFileSync('scripts/Setup50.cs','utf8').replace('__BUILD__',version+'-'+id).replaceAll('__VERSION__',version))
exec('tar.exe',['-a','-cf',path.resolve('.cache/bundle.zip'),'-C',tmp,'.'])
fs.writeFileSync('.cache/digest.bin',Buffer.from(hash('.cache/bundle.zip'),'hex'))
exec(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),[
 '/nologo','/codepage:65001','/target:winexe','/platform:x64','/win32icon:'+path.resolve('assets/PulseLab.ico'),
 '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/reference:Microsoft.CSharp.dll',
 '/reference:Microsoft.CSharp.dll','/resource:'+path.resolve('.cache/digest.bin')+',digest',
 '/resource:'+path.resolve('.cache/bundle.zip')+',bundle','/out:'+path.resolve(file),path.resolve('.cache/Setup.cs')],{stdio:'inherit'})
signing.processFile(file)
signing.processFile(file,true)
exec(path.resolve(file),['--verify',path.resolve(tmp+'-test')],{windowsHide:true,timeout:90000})
for(const f of fs.readdirSync(tmp,{recursive:true})){
 if(fs.statSync(tmp+'/'+f).isFile()&&hash(tmp+'/'+f)!==hash(tmp+'-test/releases/'+version+'-'+id+'/'+f))throw Error('Installer mismatch '+f)
}
const install=path.resolve(tmp+'-test/releases/'+version+'-'+id)
signing.processFile(path.join(install,'PulseLab-Studio-51.0.exe'),true)
for(const stage of ['security','update','standard','pilot','v50','v51','store','reopen']){
 exec(path.join(install,'PulseLab-Studio-51.0.exe'),['--test',stage],{windowsHide:true,timeout:150000,stdio:'inherit'})
 console.log('Installed standard passed '+stage)
}
fs.writeFileSync(file+'.sha256',hash(file)+'  '+path.basename(file)+'\n')
console.log('Verified installer',file,hash(file))
