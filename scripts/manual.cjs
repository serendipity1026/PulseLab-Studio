const fs=require('fs'),crypto=require('crypto'),{marked}=require('marked')
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n')
const version=require('../package.json').version
const parts=require('../src/web/order.json')
const hash=crypto.createHash('sha256')
for(const dir of ['src/web','src/desktop','src/controller','src/inference','scripts','assets','docs','tests','examples','.']){
 for(const file of fs.readdirSync(dir).sort()){
  if(dir==='.'&&!['package.json','package-lock.json'].includes(file))continue
  const f=dir+'/'+file
  if(!fs.statSync(f).isFile()||file==='manual.md')continue
  hash.update(f).update(/\.(ico|wasm)$/.test(f)?fs.readFileSync(f):read(f))
 }
}
const id=hash.digest('hex').slice(0,10)
const label=version+' · '+id
module.exports={version,id,label}
if(require.main!==module) return
const pages=read('src/web/workbench.js').match(/const names23=\[([^\]]+)\]/)[1].split(',').map(x=>x.trim().slice(1,-1))
const buttons=parts.map(name=>{
 const s=read('src/web/'+name+'.js')
 return [name,[...new Set([...s.matchAll(/\bbutton\('[^']+',\s*'([^']+)'/g)].map(m=>m[1]))]]
}).filter(x=>x[1].length)
const count=buttons.reduce((n,x)=>n+x[1].length,0)
const manual=['# PulseLab Studio 使用说明书','**'+label+'**','按 Ctrl + K 搜索工具名称。工程工作台包含以下 '+pages.length+' 个入口。','按 F1 可随时打开当前版本说明书。',pages.join('　·　'),read('docs/experiments.md').replace(/^# .*\n+.*\n/,'').trim(),'## 操作索引','以下为从源码提取的固定按钮文字，部分按钮仅在展开对应面板或满足条件后可用。',...buttons.map(([name,items])=>'### '+name+'\n\n'+items.join('　·　'))].join('\n\n')+'\n'
fs.writeFileSync('docs/manual.md',manual)
for(const f of ['README.md','README.en.md']){
 const en=f.includes('.en.')
 const block='<!-- release -->\n'+(en?'**Build '+label+'** · '+pages.length+' tools · [User guide](docs/manual.md)':'**当前构建 '+label+'** · '+pages.length+' 个工作台入口 · [使用说明书](docs/manual.md)')+'\n\n'+pages.join(' · ')+'\n<!-- /release -->'
 const s=read(f).replace(/<!-- release -->[\s\S]*?<!-- \/release -->\n*/g,'').replace(/V\d+\.\d+(?:\.\d+)?(?=\x60)/g,'V'+version)
 const pos=s.indexOf('![')
 if(pos<0)throw Error('README image anchor missing')
 fs.writeFileSync(f,s.slice(0,pos)+block+'\n\n'+s.slice(pos))
}
fs.mkdirSync('dist',{recursive:true})
const html=marked.parse(manual).replace('src="images/bridges.svg"','src="data:image/svg+xml;base64,'+fs.readFileSync('docs/images/bridges.svg').toString('base64')+'"').replaceAll('href="../examples/','href="examples/')
fs.writeFileSync('dist/Manual.html','<!doctype html><meta charset="utf-8"><title>PulseLab '+label+'</title><style>body{max-width:950px;padding:32px;margin:auto;font:18px/1.85 "Microsoft YaHei",sans-serif;color:#17324b}h1,h2,a{color:#006e72}img{width:100%}td,th{padding:8px 16px;border-bottom:1px solid #bcd}pre{background:#eef6fa;padding:15px}h2{margin-top:44px}</style>'+html)
console.log(label,pages.length,'tools',count,'button labels')
