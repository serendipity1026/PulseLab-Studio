param([switch]$Initialize,[string]$Version,[string]$Digest)
$ErrorActionPreference = 'Stop'
$name = 'PulseLab.Studio.Standard.Updates.v1'
$path = Join-Path $PSScriptRoot 'update-public.json'
if($Initialize -and !(Test-Path -LiteralPath $path) -and ![Security.Cryptography.CngKey]::Exists($name)){
  $options = [Security.Cryptography.CngKeyCreationParameters]::new()
  $options.KeyUsage = [Security.Cryptography.CngKeyUsages]::Signing
  $options.ExportPolicy = [Security.Cryptography.CngExportPolicies]::None
  $options.Parameters.Add([Security.Cryptography.CngProperty]::new('Length',[BitConverter]::GetBytes(3072),0))
  [Security.Cryptography.CngKey]::Create([Security.Cryptography.CngAlgorithm]::Rsa,$name,$options).Dispose()
}
$key = [Security.Cryptography.CngKey]::Open($name)
$rsa = [Security.Cryptography.RSACng]::new($key)
try {
  $pub = $rsa.ToXmlString($false)
  if ($Initialize -and !(Test-Path -LiteralPath $path)) {
    @{xml=$pub}|ConvertTo-Json|Set-Content -LiteralPath $path -Encoding utf8NoBOM
  }
  if ((Get-Content -LiteralPath $path -Raw | ConvertFrom-Json).xml -cne $pub) {throw 'Wrong update publisher key'}
  if ($Initialize) {return}
  if ($Version -cnotmatch '^\d+\.\d+\.\d+$' -or $Digest -cnotmatch '^[0-9a-f]{64}$') {throw 'Invalid update identity'}
  $bytes = [Text.Encoding]::ASCII.GetBytes("PulseLab-Studio/standard/windows-x64/v1 $Version $Digest")
  [Convert]::ToBase64String($rsa.SignData($bytes,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1))
} finally {$rsa.Dispose(); $key.Dispose()}
