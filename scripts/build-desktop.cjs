const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
process.chdir(path.resolve(__dirname, '..'))
assert.equal(process.platform, 'win32', 'The desktop host targets Windows x64.')
assert(fs.existsSync('dist/PulseLab-51.html'), 'Run npm run build first.')
const version = '1.0.2365.46'
const hash = '1b0146d842344b8462520fb38ad8eff46e52031c19b955376c227bec619faefd'
const url = 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/' + version +
  '/microsoft.web.webview2.' + version + '.nupkg'
const zip = '.cache/webview.zip'
const sdk = '.cache/webview'
const win = process.env.SystemRoot
const run = (file, args) => execFileSync(path.join(win, file), args, {stdio:'inherit'})
fs.mkdirSync(sdk, {recursive:true})
if (!fs.existsSync(zip)) {
  run('System32/curl.exe', ['-fsSL','--proto','=https','--retry','2',url,'-o',zip+'.part'])
  fs.renameSync(zip+'.part', zip)
}
assert.equal(createHash('sha256').update(fs.readFileSync(zip)).digest('hex'), hash, 'Invalid WebView2 package')
const files = [
  'lib/net45/Microsoft.Web.WebView2.Core.dll',
  'lib/net45/Microsoft.Web.WebView2.WinForms.dll',
  'runtimes/win-x64/native/WebView2Loader.dll'
]
run('System32/tar.exe', ['-xf',zip,'-C',sdk,...files])
for (const file of files) fs.copyFileSync(path.join(sdk,file),path.join('dist',path.basename(file)))
const source = fs.readdirSync('src/desktop').filter(f=>f.endsWith('.cs')).map(f=>path.resolve('src/desktop',f))
const app=source.findIndex(f=>f.endsWith('App.cs'))
const refs=[...fs.readFileSync('src/web/shell.html','utf8').matchAll(/<a\s+href="(https:\/\/[^"<>]+)"/g)].map(m=>JSON.stringify(new URL(m[1]).href))
assert(refs.length>0,'Check bundled reference links')
const host=fs.readFileSync(source[app],'utf8').replace('/*REFERENCE_LINKS*/',()=>refs.join(',')).replace('PulseLab Studio 44.0','PulseLab Studio '+require('./manual.cjs').label)
source[app]=path.resolve('.cache/App.cs')
fs.writeFileSync(source[app],host)
const update=source.findIndex(f=>f.endsWith('Updates.cs'))
const client=fs.readFileSync(source[update],'utf8').replace('__PL_VERSION__',require('../package.json').version).replace('__PL_PUBLIC__',require('./update-public.json').xml)
source[update]=path.resolve('.cache/Updates.cs')
fs.writeFileSync(source[update],client)
run('Microsoft.NET/Framework64/v4.0.30319/csc.exe', [
  '/nologo','/codepage:65001','/target:winexe','/platform:x64','/win32icon:'+path.resolve('assets/PulseLab.ico'),
  '/out:'+path.resolve('dist/PulseLab-Studio-51.0.exe'),'/reference:System.Web.Extensions.dll','/reference:System.IO.Compression.dll',
  ...files.slice(0,2).map(f=>'/reference:'+path.resolve('dist',path.basename(f))),...source
])
console.log('Built dist/PulseLab-Studio-51.0.exe')
