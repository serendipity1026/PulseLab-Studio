[CmdletBinding()]
param([Parameter(Mandatory)][string]$Path,[switch]$LocalTest,[switch]$VerifyOnly)
$ErrorActionPreference='Stop'
$exe=(Get-Item -LiteralPath $Path).FullName
if([IO.Path]::GetExtension($exe) -ne '.exe'){throw 'Expected a Windows executable'}
$thumb=$env:PULSELAB_SIGN_THUMBPRINT
if($VerifyOnly -and !$thumb){
 $current=Get-AuthenticodeSignature -LiteralPath $exe
 if($current.Status -ne 'NotSigned'){throw 'Unexpected signature in unsigned build. Local test builds cannot be published.'}
 Write-Output 'Unsigned build verified. No production certificate configured.'
 return
}
if($thumb -notmatch '^[A-Fa-f0-9]{40}$'){throw 'Set PULSELAB_SIGN_THUMBPRINT to a certificate thumbprint, without spaces.'}
$cert=Get-Item -LiteralPath "Cert:\CurrentUser\My\$thumb"
if(!$cert.HasPrivateKey -or $cert.NotBefore -gt (Get-Date) -or $cert.NotAfter -le (Get-Date) -or ($cert.Extensions | Where-Object {$_.Oid.Value -eq '2.5.29.37'}).EnhancedKeyUsages.Value -notcontains '1.3.6.1.5.5.7.3.3'){throw 'A valid code signing certificate and its private key are required.'}
$tool=if($env:PULSELAB_SIGNTOOL){(Get-Item -LiteralPath $env:PULSELAB_SIGNTOOL).FullName}else{(Get-Command signtool.exe -CommandType Application).Source}
$ms=Get-AuthenticodeSignature -LiteralPath $tool
if($ms.Status -ne 'Valid' -or $ms.SignerCertificate.Subject -notmatch '(^|, )O=Microsoft Corporation(,|$)'){throw 'SignTool must be a verified Microsoft binary.'}
$testSubject='CN=PulseLab Studio Local Test Only'
if($LocalTest){
 if($cert.Subject -ne $testSubject -or $cert.Issuer -ne $testSubject){throw 'This switch is restricted to isolated test keys.'}
}else{
 if($cert.Subject -eq $cert.Issuer -or !$cert.Verify()){throw 'A trusted production certificate is required.'}
}
$flags=@('sign','/fd','SHA256','/sha1',$thumb,'/s','My','/d','PulseLab Studio')
if(!$LocalTest){$flags+=@('/tr','http://timestamp.digicert.com','/td','SHA256')}
if(!$VerifyOnly){
 & $tool @flags $exe
 if($LASTEXITCODE){throw "Signing failed for $exe"}
}
$s=Get-AuthenticodeSignature -LiteralPath $exe
if($s.SignerCertificate.Thumbprint -ne $thumb){throw 'Unexpected signer'}
if($LocalTest){
 if($s.Status.ToString() -notin @('NotTrusted','UnknownError')){throw "Unexpected test trust status $($s.Status)"}
 Write-Output "TEST ONLY: $($s.Status) $($s.StatusMessage)"
}else{
 if($s.Status -ne 'Valid' -or !$s.TimeStamperCertificate){throw 'Publisher trust or timestamp check failed.'}
 & $tool verify /pa /all /tw $exe
 if($LASTEXITCODE){throw 'Authenticode verification failed.'}
}
