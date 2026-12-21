const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const release=require('../scripts/publish-standard.cjs')

test('Standard release names and links stay on the official Windows package',()=>{
 const v='51.2.3',n=release.names(v)
 assert.equal(n.url,'https://github.com/serendipity1026/PulseLab-Studio/releases/download/v51.2.3-standard/PulseLab-Studio-51.2.3-Windows-x64.zip')
 for(const en of [false,true]){
  const text=release.links(v,en)
  assert(text.includes(n.url)&&text.includes(n.page)&&text.includes(n.setup))
  const markers=fs.readFileSync(en?'README.en.md':'README.md','utf8').match(/<!-- standard-download -->[\s\S]*?<!-- \/standard-download -->/g)
  assert.equal(markers?.length,1)
 }
 for(const bad of ['51.0.0-AI','../51.0.0','51.0','v51.1.1'])assert.throws(()=>release.names(bad))
})
test('A previous tag is never overwritten by another build',()=>{
 const git=(cmd,...args)=>{
  if(cmd==='rev-parse')return 'b'.repeat(40)
  if(cmd==='ls-remote')return 'a'.repeat(40)+'\t'+args[1]
  assert.equal(cmd,'status')
  return ''
 }
 release.publish({git,head:'b'.repeat(40),version:'51.0.1'})
})
test('A dirty tree cannot trigger a public release',()=>{
 assert.throws(()=>release.publish({git:cmd=>cmd==='status'?' M README.md':'head',head:'head',version:'51.0.1'}),/Uncommitted/)
})
