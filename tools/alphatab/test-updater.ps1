# Isolated maintenance tests; no network or real vendor changes.
$ErrorActionPreference = 'Stop'
$toolRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$fixtureRoot = Join-Path $toolRoot ('.work\test-' + [Guid]::NewGuid().ToString('N'))
$fixtureRepo = Join-Path $fixtureRoot 'repo'
$fixtureTool = Join-Path $fixtureRepo 'tools\alphatab'
$fixtureVendor = Join-Path $fixtureRepo 'assets\vendor\alphatab'
$fixtureArchive = Join-Path $fixtureRoot 'package.tgz'
$testVersion = '1.8.4'
$testIntegrity = ''
$breakIntegrity = $false
$blockNetwork = $false
$externalHost = $false
$corruptAfterSwap = $false
$failInstallMove = $false
$files = @('alphaTab.js', 'alphaTab.core.mjs', 'alphaTab.worker.mjs', 'alphaTab.worklet.mjs',
    'font/Bravura.eot', 'font/Bravura.otf', 'font/Bravura.svg', 'font/Bravura.woff',
    'font/Bravura.woff2', 'soundfont/sonivox.sf2',
    'font/Bravura-OFL.txt', 'font/Bravura-OFL-FAQ.txt', 'font/Bravura-FONTLOG.txt',
    'soundfont/LICENSE', 'soundfont/README.md')

function Assert([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Invoke-RestMethod {
    param($Uri, $TimeoutSec, $MaximumRedirection)
    if ($blockNetwork) { throw 'Unexpected request' }
    return @{name = '@coderline/alphatab'; version = $testVersion; dist = @{
        tarball = if ($externalHost) { "https://example.invalid/alphatab-$testVersion.tgz" } else { "https://registry.npmjs.org/@coderline/alphatab/-/alphatab-$testVersion.tgz" }
        integrity = if ($breakIntegrity) { 'sha512-AAAA' } else { $testIntegrity }
    }}
}
function Invoke-WebRequest {
    param([switch]$UseBasicParsing, $Uri, $OutFile, $TimeoutSec, $MaximumRedirection)
    if ($blockNetwork) { throw 'Unexpected download' }
    Copy-Item -LiteralPath $fixtureArchive -Destination $OutFile
}
function Move-Item {
    param($LiteralPath, $Destination)
    if ($failInstallMove -and $LiteralPath -like '*package\dist' -and $Destination -eq $fixtureVendor) {
        throw 'Simulated install move failure'
    }
    Microsoft.PowerShell.Management\Move-Item -LiteralPath $LiteralPath -Destination $Destination
    if ($corruptAfterSwap -and $LiteralPath -like '*package\dist' -and $Destination -eq $fixtureVendor) {
        Set-Content -LiteralPath (Join-Path $fixtureVendor 'alphaTab.js') -Value '// altered after install'
    }
}
function Write-FixtureBundle([string]$Path, [string]$Version, [string]$Marker) {
    [IO.File]::WriteAllText($Path, "/*! alphaTab v$Version (test fixture) */`n// before`n$Marker`n// after`n")
}
function Build-Package([switch]$MissingCore, [switch]$MissingLicense, [switch]$Drift) {
    $packageRoot = Join-Path $fixtureRoot 'package'
    New-Item -ItemType Directory -Path (Join-Path $packageRoot 'dist') -Force | Out-Null
    @{name = '@coderline/alphatab'; version = $testVersion} | ConvertTo-Json | Set-Content (Join-Path $packageRoot 'package.json')
    foreach ($notice in @('LICENSE', 'LICENSE.header')) {
        Set-Content -LiteralPath (Join-Path $packageRoot $notice) -Value "Upstream $notice fixture"
    }
    foreach ($file in $files) {
        $path = Join-Path (Join-Path $packageRoot 'dist') $file
        New-Item -ItemType Directory -Path (Split-Path -Parent $path) -Force | Out-Null
        Set-Content -LiteralPath $path -Value "/*! alphaTab v$testVersion (test fixture) */"
    }
    Write-FixtureBundle (Join-Path $packageRoot 'dist\alphaTab.js') $testVersion $(if ($Drift) { '// upstream changed' } else { '// upstream' })
    if ($MissingCore) { Remove-Item -LiteralPath (Join-Path $packageRoot 'dist\alphaTab.core.mjs') }
    if ($MissingLicense) { Remove-Item -LiteralPath (Join-Path $packageRoot 'LICENSE') }
    & tar.exe -czf $fixtureArchive -C $fixtureRoot package
    Assert ($LASTEXITCODE -eq 0) 'Failed to build fixture archive'
    $sha = [Security.Cryptography.SHA512]::Create()
    $stream = [IO.File]::OpenRead($fixtureArchive)
    try { $script:testIntegrity = 'sha512-' + [Convert]::ToBase64String($sha.ComputeHash($stream)) }
    finally { $stream.Dispose(); $sha.Dispose() }
}
try {
    New-Item -ItemType Directory -Path $fixtureTool, $fixtureVendor, (Join-Path $fixtureRepo 'js') -Force | Out-Null
    $updater = Join-Path $fixtureTool 'update-alphatab.ps1'
    Copy-Item -LiteralPath (Join-Path $toolRoot 'update-alphatab.ps1') -Destination $updater
    $pinFolder = Join-Path $fixtureTool 'stock'
    $pinFile = Join-Path $pinFolder "$testVersion.json"
    $sentinel = Join-Path $fixtureVendor 'old-marker.txt'
    $bundle = Join-Path $fixtureVendor 'alphaTab.js'
    New-Item -ItemType Directory -Path $pinFolder -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $fixtureRepo 'js\alphatab-host.js') -Value '// fixture'
    Set-Content -LiteralPath $bundle -Value '/*! alphaTab v1.8.1 */'
    Set-Content -LiteralPath $sentinel -Value 'previous bundle'
    Set-Content -LiteralPath (Join-Path $fixtureTool 'local-patches.ps1') -Value 'throw "Obsolete helper loaded"'
    Set-Content -LiteralPath (Join-Path $fixtureTool 'patches.json') -Value 'invalid legacy plan'

    Build-Package
    & $updater -CheckOnly
    Assert ($LASTEXITCODE -eq 0) 'Check-only failed'
    Assert (Test-Path -LiteralPath $sentinel) 'Check-only touched vendor'
    Assert (-not (Test-Path -LiteralPath (Join-Path $fixtureTool '.backups'))) 'Check-only created a backup'
    & $updater -Version $testVersion -PrepareOnly
    Assert ($LASTEXITCODE -eq 0) 'Prepare-only failed'
    $manifestPath = Get-ChildItem -LiteralPath (Join-Path $fixtureTool '.work') -Recurse -File -Filter 'vendor-manifest.json'
    $manifest = Get-Content -LiteralPath $manifestPath.FullName -Raw | ConvertFrom-Json
    Assert ($manifest.version -eq $testVersion -and @($manifest.files.PSObject.Properties).Count -eq 17) 'Incomplete manifest'
    Assert (@($manifest.modifications.PSObject.Properties).Count -eq 0) 'Unexpected vendor modifications'
    foreach ($field in $manifest.files.PSObject.Properties) {
        $sourcePath = Join-Path $fixtureRoot ('package\' + $(if ($files -contains $field.Name) { 'dist\' } else { '' }) + $field.Name)
        Assert ($manifest.upstreamFiles.($field.Name) -ceq $field.Value) 'Upstream hash differs'
        Assert ((Get-FileHash -LiteralPath $sourcePath).Hash -eq $field.Value) 'Source bytes differ'
    }
    $record = [ordered]@{version = $testVersion; qualified = $false; integrity = $testIntegrity; files = $manifest.files}
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $pinFile
    & $updater -Version $testVersion
    Assert ($LASTEXITCODE -ne 0) 'Unqualified installation succeeded'
    $record.qualified = $true
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $pinFile
    & $updater -Version '1.8.5'
    Assert ($LASTEXITCODE -ne 0) 'Reused an older version record'
    $externalHost = $true
    & $updater -Version $testVersion -CheckOnly
    Assert ($LASTEXITCODE -ne 0) 'Unexpected download origin accepted'
    $externalHost = $false
    $breakIntegrity = $true
    & $updater -Version $testVersion -PrepareOnly
    Assert ($LASTEXITCODE -ne 0) 'Pinned integrity change accepted'
    $breakIntegrity = $false
    $blockNetwork = $true
    & $updater -Version $testVersion -CheckOnly -ArchivePath $fixtureArchive
    Assert ($LASTEXITCODE -eq 0) 'Verified offline archive failed'
    $truncated = Join-Path $fixtureRoot 'bad.tgz'
    [IO.File]::WriteAllBytes($truncated, [byte[]]@(0,1,2))
    & $updater -Version $testVersion -ArchivePath $truncated
    Assert ($LASTEXITCODE -ne 0) 'Truncated offline archive accepted'
    $originalHash = $record.files.'alphaTab.js'
    $record.files.'alphaTab.js' = '0' * 64
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $pinFile
    & $updater -Version $testVersion -ArchivePath $fixtureArchive
    Assert ($LASTEXITCODE -ne 0) 'Incorrect bundle digest accepted'
    $record.files.'alphaTab.js' = $originalHash
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $pinFile

    $failInstallMove = $true
    & $updater -Version $testVersion -ArchivePath $fixtureArchive
    Assert ($LASTEXITCODE -ne 0 -and (Test-Path -LiteralPath $sentinel)) 'Install failure failed to restore vendor'
    $failInstallMove = $false
    $corruptAfterSwap = $true
    & $updater -Version $testVersion -ArchivePath $fixtureArchive
    Assert ($LASTEXITCODE -ne 0 -and (Test-Path -LiteralPath $sentinel)) 'Post-swap corruption failed to restore vendor'
    $corruptAfterSwap = $false
    & $updater -Version $testVersion -ArchivePath $fixtureArchive
    Assert ($LASTEXITCODE -eq 0) 'Installation failed'
    Assert (-not (Test-Path -LiteralPath $sentinel)) 'Incomplete directory swap'
    Assert ((Get-FileHash -LiteralPath $bundle).Hash -eq $originalHash) 'Installed file differs from stock'
    $saved = Get-ChildItem -LiteralPath (Join-Path $fixtureTool '.backups') -Recurse -File -Filter 'old-marker.txt'
    Assert (@($saved).Count -eq 1) 'Missing backup'

    $blockNetwork = $false
    $testVersion = '1.8.5'
    Build-Package -MissingLicense
    & $updater -Version $testVersion -PrepareOnly
    Assert ($LASTEXITCODE -ne 0) 'Missing license accepted'
    Build-Package -MissingCore
    & $updater -Version $testVersion -CheckOnly
    Assert ($LASTEXITCODE -ne 0) 'Missing core accepted'
    Build-Package -Drift
    & $updater -Version $testVersion -PrepareOnly
    Assert ($LASTEXITCODE -eq 0) 'New upstream source cannot stage independently'
    Assert ((Get-FileHash -LiteralPath $bundle).Hash -eq $originalHash) 'Unqualified package changed installed vendor'
    Write-Host 'PASS stock-only stage, exact qualification, origin and integrity checks, unmodified files, backup and rollback.'
} finally {
    $resolved = [IO.Path]::GetFullPath($fixtureRoot)
    if (-not $resolved.StartsWith($toolRoot + '\.work\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid fixture cleanup path' }
    if (Test-Path -LiteralPath $resolved) { Remove-Item -LiteralPath $resolved -Recurse -Force }
}
