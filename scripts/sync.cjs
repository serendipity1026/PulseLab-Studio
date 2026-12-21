const {execFileSync: exec} = require('node:child_process')
const env = {...process.env, PULSELAB_SYNC_CHILD:'1', GCM_INTERACTIVE:'never', GIT_TERMINAL_PROMPT:'0'}
function git(...args) {
  return exec('git',['-c','http.version=HTTP/1.1','-c','http.lowSpeedLimit=1','-c','http.lowSpeedTime=20',...args],{env,encoding:'utf8',timeout:60000}).trim()
}
const repo = 'serendipity1026/PulseLab-Studio'
const url = 'https://github.com/'+repo+'.git'
function check(ok, reason) { if (!ok) throw Error(reason) }
function sync() {
  if (process.env.PULSELAB_SYNC_CHILD) return
  const local=git('config','--local','--list').toLowerCase().split('\n')
  if (!local.includes('pulselab.autosync=true')) return
  const isPublic=local.includes('pulselab.publicsync=true')
  const proxy=local.find(x=>x.startsWith('pulselab.syncproxy='))?.slice('pulselab.syncproxy='.length)
  if(proxy){
    check(/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(proxy),'Invalid local proxy')
    env.HTTPS_PROXY=process.env.HTTPS_PROXY=proxy
  }
  check(git('branch','--show-current')==='main','Only main can sync')
  for(const flags of [[],['--push']]) check(git('remote','get-url',...flags,'--all','origin')===url,'Unexpected origin')
  const mode=process.argv[2]
  if(mode==='desktop'){
    check(!git('diff','--cached','--name-only'),'Review staged files first')
    exec(process.execPath,['--test'],{stdio:'inherit'})
    const files=git('ls-files','-m','-o','--exclude-standard','--','src','scripts','tests','docs','assets','examples','package*.json','*.md','.gitignore','.gitattributes')
    if(files){
      for(const name of files.split('\n')) check(/\.(cir|ps1|js|cjs|mjs|css|html|cs|c|wgsl|md|json|py|svg|ico|png|wasm)$|^\.git(ignore|attributes)$/i.test(name),'Review file before committing '+name)
      git('add','-A','--','src','scripts','tests','docs','assets','examples','package*.json','*.md','.gitignore','.gitattributes')
      git('commit','-m','Upgrade PulseLab Studio '+require('../package.json').version)
    }
  }
  const head=git('rev-parse','HEAD')
  const base=git('rev-parse','origin/main')
  const standard=(mode==='desktop'||mode==='release')&&isPublic&&local.includes('pulselab.standardrelease=true')
  if(mode==='release')check(standard&&git('status','--porcelain')===''&&require('node:fs').existsSync('.cache/release-'+head+'/PulseLab-Studio-'+require('../package.json').version+'-Windows-x64.zip.sha256'),'No verified release for this commit')
  if(head===base&&!standard)return
  check(git('merge-base',base,head)===base,'Reconcile remote changes before sync')
  const names=git('log','--format=','--name-only',base+'..'+head).split('\n')
  for(const n of names)check(!/(^|\/)(\.env|node_modules|StudioData|TestData|models|measurements|checkpoints)|\.(gguf|safetensors|onnx|pt|p12|pem|key|pfx|lib|sub|mod|dll|exe|zip|raw)$/i.test(n),'Excluded file '+n)
  const auth=exec('git',['credential','fill'],{env,encoding:'utf8',input:'protocol=https\nhost=github.com\nusername=serendipity1026\n\n'})
  const token=auth.match(/^password=([^\r\n]+)/m)?.[1]
  check(token && /^[A-Za-z0-9_.-]+$/.test(token),'GitHub sign-in required')
  const data=JSON.parse(exec(process.env.SystemRoot+'\\System32\\curl.exe',['-fsS','--max-time','25','--config','-','https://api.github.com/repos/'+repo],{encoding:'utf8',input:'header = "Authorization: Bearer '+token+'"\n'}))
  check(data.id===1503307889 && data.private===!isPublic && data.visibility===(isPublic?'public':'private') && data.full_name===repo && !data.archived,'Repository identity or visibility changed')
  if(head!==base)git('push','origin',head+':refs/heads/main')
  check(git('ls-remote','origin','refs/heads/main').startsWith(head),'Remote readback failed')
  console.log('PulseLab synced '+head.slice(0,10))
  if(standard)require('./publish-standard.cjs').publish({git,token,head,version:require('../package.json').version})
}
try{sync()}catch(e){console.error('PulseLab sync stopped. Check git status and retry with npm run sync. '+e.message.split('\n')[0]);process.exitCode=1}
