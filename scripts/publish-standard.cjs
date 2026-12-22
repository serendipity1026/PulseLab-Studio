const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const repo='serendipity1026/PulseLab-Studio'
const releases='https://github.com/'+repo+'/releases'
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
function check(ok,msg){if(!ok)throw Error(msg)}
function names(v){
  check(/^\d+\.\d+\.\d+$/.test(v),'Use a numeric release version')
  const tag='v'+v+'-standard',base='PulseLab-Studio-'+v
  const zip=base+'-Windows-x64.zip',setup=base+'-x64-Setup.exe'
  return {tag,zip,setup,url:releases+'/download/'+tag+'/'+zip,page:releases+'/tag/'+tag}
}
function links(v,en){
  const {url,page,setup}=names(v)
  return '<!-- standard-download -->\n'+(en?
    '[Download V'+v+' for Windows x64]('+url+') · [Release notes]('+page+')\n\nExtract the ZIP, then run `'+setup+'`. The standard edition excludes Qwen weights and inference dependencies.':
    '[下载 V'+v+' 标准安装包]('+url+') · [版本与校验信息]('+page+')\n\n完整解压 ZIP，运行 `'+setup+'`，按提示选择安装目录。安装后从桌面启动 PulseLab Studio，选择「一键实验室 → 交叉验证 → 运行标准测试」。')+'\n<!-- /standard-download -->'
}
function bundle(v){
  const {zip,setup}=names(v),installer='dist/'+setup
  check(fs.readFileSync(installer+'.sha256','utf8').trim()===sha(installer)+'  '+setup,'Installer checksum mismatch')
  const dir=fs.mkdtempSync('.cache/standard-')
  fs.copyFileSync(installer,dir+'/'+setup)
  fs.copyFileSync('dist/Guide-zh.html',dir+'/Manual.html')
  fs.copyFileSync('dist/UserGuide.pdf',dir+'/UserGuide.pdf')
  const unsigned=require('./signing.cjs').policy()?'':'（未签名，请核对发布页 SHA-256）'
  fs.writeFileSync(dir+'/README-zh.txt','PulseLab Studio '+v+unsigned+'  Windows x64\r\n解压后运行 '+setup+'。需要 .NET Framework 4.8 和 WebView2 Runtime。标准版不含 Qwen 和推理依赖。\r\nV51.0.3 及更早用户请手动安装一次到原安装根目录。以后在主窗口顶部点击「更新」，默认启动检查、正常退出安装。\r\n')
  const files=[setup,'Manual.html','UserGuide.pdf','README-zh.txt']
  fs.writeFileSync(dir+'/SHA256.txt',files.map(n=>sha(dir+'/'+n)+'  '+n).join('\n')+'\n')
  const file=path.resolve(dir,zip)
  execFileSync('tar.exe',['-a','-cf',file,'-C',dir,...files,'SHA256.txt'])
  return {file,size:fs.statSync(file).size,hash:sha(file)}
}
function cachedBundle(v,head){
  check(/^[0-9a-f]{40}$/.test(head),'Invalid commit')
  const dir=path.resolve('.cache','release-'+head)
  const file=path.join(dir,names(v).zip),receipt=file+'.sha256'
  if(!fs.existsSync(receipt)){
    fs.mkdirSync(dir,{recursive:true})
    const built=bundle(v)
    fs.copyFileSync(built.file,file)
    fs.writeFileSync(receipt,built.hash)
  }
  const hash=sha(file)
  check(hash===fs.readFileSync(receipt,'utf8'),'Cached release was changed')
  require('./signing.cjs').verifyBundle(file,names(v).setup)
  console.log('Release ZIP',file,hash)
  return {file,size:fs.statSync(file).size,hash}
}
function publish({git,token,head,version:v}){
  const {zip,tag,url}=names(v)
  const notes=fs.readFileSync('docs/experiments.md','utf8').split('## V'+v+' 补丁')[1]?.split('\n## ')[0].trim()||''
  const curl=path.join(process.env.SystemRoot,'System32','curl.exe')
  function api(route,method='GET',body,file){
    const endpoint='https://'+(file?'uploads':'api')+'.github.com/repos/'+repo+route
    const args=['-fsS','--max-time',file?'420':'60','--config','-','-X',method]
    if(file)args.push('-H','Content-Type: application/zip','--data-binary','@'+file)
    if(body)args.push('-H','Content-Type: application/json','--data-binary',JSON.stringify(body))
    const out=execFileSync(curl,[...args,endpoint],{encoding:'utf8',maxBuffer:8e6,input:'header = "Authorization: Bearer '+token+'"\n'})
    return out&&JSON.parse(out)
  }
  check(git('rev-parse','HEAD')===head&&!git('status','--porcelain'),'Uncommitted changes, release stopped')
  const targets=['README.md','README.en.md'].map((file,i)=>{
    const source=fs.readFileSync(file,'utf8')
    const block=/<!-- standard-download -->[\s\S]*?<!-- \/standard-download -->/
    check(block.test(source),'Missing standard download in '+file)
    return {file,text:source.replace(block,links(v,i===1))}
  })
  const existing=git('ls-remote','origin','refs/tags/'+tag)
  if(existing&&!existing.startsWith(head+'\t')){
    console.log('Keeping existing '+tag+'. Increment package version for a new standard release.')
    return
  }
  let rel=existing?api('/releases/tags/'+tag):api('/releases?per_page=100').find(r=>r.tag_name===tag)
  if(!rel||rel.draft){
    const {file,size,hash}=cachedBundle(v,head)
    const stamp=require('./update-stamp.cjs').stamp(v,hash)
    require('./check-update.cjs')({version:v,file,size,hash,stamp})
    if(!rel)rel=api('/releases','POST',{tag_name:tag,target_commitish:head,name:'PulseLab Studio V'+v+' 标准版 · Windows x64',draft:true})
    check(rel.draft&&rel.target_commitish===head,'Review existing draft')
    const route='/releases/'+rel.id
    const assets=api(route+'/assets')
    check(assets.length<=1&&assets.every(a=>a.name===zip),'Unexpected draft assets')
    let a=assets[0]
    if(a&&a.state==='starter'){
      api('/releases/assets/'+a.id,'DELETE')
      a=null
    }
    if(!a)a=api(route+'/assets?name='+zip,'POST',null,file)
    check(a.state==='uploaded'&&a.size===size&&a.digest==='sha256:'+hash,'Verify standard package before publishing')
    api(route,'PATCH',{draft:false,make_latest:'true',body:notes+'\n\nWindows x64 标准版，附中文 PDF 和网页说明书，不含 Qwen 及推理依赖。解压后运行安装程序。需要 .NET Framework 4.8 和 WebView2 Runtime。\n\nZIP SHA-256 '+hash+'\n\n'+stamp})
  }
  rel=api('/releases/tags/'+tag)
  check(!rel.draft&&!rel.prerelease&&rel.assets.length===1&&rel.assets[0].browser_download_url===url&&rel.assets[0].state==='uploaded','Check published asset')
  const stamp=rel.body.match(/<!-- pulselab-update-v1 ([0-9a-f]{64}) ([A-Za-z0-9+/=]+) -->/)
  check(stamp&&rel.assets[0].digest==='sha256:'+stamp[1]&&require('./update-stamp.cjs').verify(v,stamp[1],stamp[2]),'Release signature missing or invalid')
  check(git('ls-remote','origin','refs/tags/'+tag).startsWith(head+'\t'),'Check release tag')
  check(!git('status','--porcelain')&&git('rev-parse','HEAD')===head,'README changed during release')
  const index='docs/releases/latest.json'
  const {name,state,size,browser_download_url,digest}=rel.assets[0]
  const feed={draft:false,prerelease:false,tag_name:tag,body:stamp[0],assets:[{name,state,size,browser_download_url,digest}]}
  fs.mkdirSync(path.dirname(index),{recursive:true})
  fs.writeFileSync(index,JSON.stringify(feed,null,2)+'\n')
  for(const t of targets)fs.writeFileSync(t.file,t.text)
  git('add','--',index,'README.md','README.en.md')
  if(git('diff','--cached','--name-only','--',index,'README.md','README.en.md')){
    git('commit','-m','Link standard installer and signed update '+v,'--',index,'README.md','README.en.md')
    const tip=git('rev-parse','HEAD')
    git('push','origin',tip+':refs/heads/main')
    check(git('ls-remote','origin','refs/heads/main').startsWith(tip+'\t'),'README push not verified')
  }
  console.log('Published '+url)
}
module.exports={names,links,bundle,cachedBundle,publish}
