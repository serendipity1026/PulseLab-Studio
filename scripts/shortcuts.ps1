$ErrorActionPreference='Stop'
$desktop=[Environment]::GetFolderPath('DesktopDirectory')
$project=Split-Path (Split-Path $env:PL_HOME)
$ws=New-Object -ComObject WScript.Shell
$exe=Join-Path $env:PL_RELEASE 'PulseLab-Studio-44.0.exe'
$guide=Join-Path $env:PL_RELEASE 'Manual.html'
foreach($file in @($exe,$guide)){if(!(Test-Path -LiteralPath $file)){throw $file}}
$links=@((Join-Path $desktop 'PulseLab Studio.lnk'),(Join-Path $project '启动 PulseLab Studio.lnk'),(Join-Path $project 'work\studio\启动 PulseLab Studio.lnk'),(Join-Path $desktop 'PulseLab Studio 使用说明书.lnk'))
foreach($file in $links){
 if(!(Test-Path (Split-Path $file))){continue}
 $target=if($file -like '*使用说明书*'){$guide}else{$exe}
 $sc=$ws.CreateShortcut($file)
 $sc.TargetPath=$target
 $sc.WorkingDirectory=$env:PL_RELEASE
 $sc.IconLocation=Join-Path $env:PL_HOME 'PulseLab Studio.ico'
 $sc.Description="PulseLab Studio $env:PL_VERSION"
 $sc.Save()
 if($ws.CreateShortcut($file).TargetPath -ne $target){throw $file}
}
