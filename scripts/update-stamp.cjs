const crypto = require('node:crypto')
const {execFileSync} = require('node:child_process')
const {xml} = require('./update-public.json')
function verify(version, hash, signature) {
  if(!/^\d+\.\d+\.\d+$/.test(version)||!/^[0-9a-f]{64}$/.test(hash)||!/^[\w+/]{512}$/.test(signature))return false
  const part = name => Buffer.from(xml.split('<'+name+'>')[1].split('<')[0],'base64').toString('base64url')
  const key = crypto.createPublicKey({format:'jwk',key:{kty:'RSA',n:part('Modulus'),e:part('Exponent')}})
  const data=Buffer.from('PulseLab-Studio/standard/windows-x64/v1 '+version+' '+hash)
  return crypto.verify('sha256',data,key,Buffer.from(signature,'base64'))
}
function stamp(version, hash){
  const signature=execFileSync('pwsh.exe',['-NoProfile','-NonInteractive','-File',require.resolve('./update-sign.ps1'),
    '-Version',version,'-Digest',hash],{encoding:'utf8',windowsHide:true}).trim()
  if(!verify(version,hash,signature))throw Error('Cannot verify update signature')
  return '<!-- pulselab-update-v1 '+hash+' '+signature+' -->'
}
module.exports={verify,stamp}
