$ErrorActionPreference = 'Stop'
$siteRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
Set-Location -LiteralPath $siteRoot
$expectedRepo = 'BrunoSilvestre00/paper-knights-lp'
$expectedUrl = "https://github.com/$expectedRepo.git"
Write-Output "Validating and publishing the PUBLIC repository $expectedRepo"
& npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Site checks failed.' }
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Site build failed.' }
if (-not (Test-Path -LiteralPath (Join-Path $siteRoot '.git'))) {
    & git init -b main
    if ($LASTEXITCODE -ne 0) { throw 'Git initialization failed.' }
}
$actualRoot = (& git rev-parse --show-toplevel).Trim().Replace('/','\')
if ($actualRoot.TrimEnd('\') -ne $siteRoot.TrimEnd('\')) { throw 'Refusing to publish a parent repository.' }
& gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Run gh auth login first.' }
& git add -A
if ($LASTEXITCODE -ne 0) { throw 'Git staging failed.' }
& git diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
    & git commit -m '[1.0.0][feat] Landing page de Paper Knights em tres idiomas'
    if ($LASTEXITCODE -ne 0) { throw 'Git commit failed.' }
}
$existingOrigin = ''
if ((& git remote) -contains 'origin') { $existingOrigin = (& git remote get-url origin).Trim() }
if ($existingOrigin -and $existingOrigin -notin @($expectedUrl,$expectedUrl.Replace('.git',''),"git@github.com:$expectedRepo.git")) {
    throw 'origin points to a different repository; preserved without changes.'
}
$ErrorActionPreference = 'Continue'
& gh repo view $expectedRepo --json name 2>$null
$viewExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($viewExit -ne 0) {
    & gh repo create $expectedRepo --public --description 'Paper Knights landing page: pt-BR, en-US, es-ES.'
    if ($LASTEXITCODE -ne 0) { throw 'GitHub repository creation failed. Check network access and permissions.' }
}
if (-not $existingOrigin) { & git remote add origin $expectedUrl }
& git push -u origin main
if ($LASTEXITCODE -ne 0) { throw 'Push failed. No force push was attempted.' }
Write-Output "Repository ready: https://github.com/$expectedRepo"
Write-Output 'Next: Settings > Pages > GitHub Actions, then Actions > Deploy GitHub Pages > Run workflow.'
