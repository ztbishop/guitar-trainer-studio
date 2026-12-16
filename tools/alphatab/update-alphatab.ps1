# Maintenance only: the browser app continues using bundled local assets.
[CmdletBinding()]
param(
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version,
    [switch]$CheckOnly,
    [switch]$PrepareOnly,
    [string]$ArchivePath
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
# Windows PowerShell 5.1 otherwise may negotiate obsolete TLS defaults.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$toolRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$repoRoot = [IO.Path]::GetFullPath((Join-Path $toolRoot '..\..'))
$vendorRoot = [IO.Path]::GetFullPath((Join-Path $repoRoot 'assets\vendor\alphatab'))
$stageRoot = Join-Path $toolRoot ('.work\' + [Guid]::NewGuid().ToString('N'))
$backupRoot = Join-Path $toolRoot ('.backups\' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N'))
$exitCode = 0
$retainStage = $false
$bundles = @('alphaTab.js', 'alphaTab.core.mjs', 'alphaTab.worker.mjs', 'alphaTab.worklet.mjs')
$requiredFiles = @(
    'font/Bravura.eot', 'font/Bravura.otf', 'font/Bravura.svg',
    'font/Bravura.woff', 'font/Bravura.woff2', 'soundfont/sonivox.sf2',
    'font/Bravura-OFL.txt', 'font/Bravura-OFL-FAQ.txt', 'font/Bravura-FONTLOG.txt',
    'soundfont/LICENSE', 'soundfont/README.md'
)
$requiredFiles = $bundles + $requiredFiles
$packageNotices = @('LICENSE', 'LICENSE.header')
function Assert-ToolPath([string]$Path) {
    $resolved = [IO.Path]::GetFullPath($Path)
    if (-not $resolved.StartsWith($toolRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Maintenance path is outside tools/alphatab: $resolved"
    }
}

function Get-Download([string]$Url, [string]$Destination) {
    # Retry transient network failures without touching installed assets.
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Destination -TimeoutSec 180 -MaximumRedirection 0
            return
        } catch {
            if ($attempt -eq 3) { throw }
            Write-Host "Download failed; retrying ($attempt/3)..."
            Start-Sleep -Seconds 2
        }
    }
}

try {
    if ($CheckOnly -and $PrepareOnly) { throw 'Choose either -CheckOnly or -PrepareOnly.' }
    if (-not (Test-Path -LiteralPath (Join-Path $repoRoot 'js\alphatab-host.js') -PathType Leaf)) {
        throw 'Run this tool from its tools/alphatab folder inside GuitarTrainerStudio.'
    }
    $tarCommand = Get-Command tar.exe -ErrorAction Stop
    $installed = 'unknown'
    $installedScript = Join-Path $vendorRoot 'alphaTab.js'
    if (Test-Path -LiteralPath $installedScript) {
        $header = Get-Content -LiteralPath $installedScript -TotalCount 5
        if (($header -join "`n") -match 'alphaTab v(\d+\.\d+\.\d+)') { $installed = $Matches[1] }
    }
    Write-Host "Installed alphaTab: $installed"

    if (-not $Version) {
        if ($ArchivePath) { throw 'Offline verification requires -Version.' }
        $latest = Invoke-RestMethod -Uri 'https://registry.npmjs.org/@coderline/alphatab/latest' -TimeoutSec 60 -MaximumRedirection 0
        if ($CheckOnly -or $PrepareOnly) { $Version = $latest.version }
        else { $Version = Read-Host "Version to install (registry latest $($latest.version), exact qualification required)" }
    }
    if ($Version -cnotmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { throw 'Use a stable version such as 1.9.0.' }
    $pinFile = Join-Path $toolRoot "stock\$Version.json"
    $pin = $null
    if (Test-Path -LiteralPath $pinFile -PathType Leaf) {
        $pin = Get-Content -LiteralPath $pinFile -Raw | ConvertFrom-Json
        if ($pin.version -cne $Version -or @($pin.files.PSObject.Properties).Count -ne ($requiredFiles + $packageNotices).Count) {
            throw 'Invalid stock package record.'
        }
    }
    if (-not $PrepareOnly -and -not $CheckOnly -and
        (-not $pin -or $pin.qualified -isnot [bool] -or -not $pin.qualified)) {
        throw "Stock alphaTab $Version is not qualified. Run qualify-alphatab.cmd $Version --install."
    }
    $packageUrl = "https://registry.npmjs.org/@coderline/alphatab/-/alphatab-$Version.tgz"
    if ($ArchivePath) {
        if (-not $pin) { throw 'An offline archive requires an exact stock package record.' }
        $integrity = [string]$pin.integrity
    } else {
        $metadata = Invoke-RestMethod -Uri "https://registry.npmjs.org/@coderline/alphatab/$Version" -TimeoutSec 60 -MaximumRedirection 0
        if ($metadata.name -cne '@coderline/alphatab' -or $metadata.version -cne $Version -or
            $metadata.dist.tarball -cne $packageUrl) { throw 'Unexpected package or download URL.' }
        $integrity = [string]$metadata.dist.integrity
        if ($pin -and $pin.integrity -cne $integrity) { throw 'The pinned package integrity changed.' }
    }
    if ($integrity -cnotmatch '^sha512-([A-Za-z0-9+/]{86}==)$') { throw 'Invalid SHA-512 integrity.' }
    $expectedDigest = $Matches[1]
    Assert-ToolPath $stageRoot
    New-Item -ItemType Directory -Path $stageRoot -Force | Out-Null
    $archive = Join-Path $stageRoot 'alphatab.tgz'
    if ($ArchivePath) { Copy-Item -LiteralPath $ArchivePath -Destination $archive }
    else { Get-Download $packageUrl $archive }
    $sha = [Security.Cryptography.SHA512]::Create()
    $stream = [IO.File]::OpenRead($archive)
    try { $actualDigest = [Convert]::ToBase64String($sha.ComputeHash($stream)) }
    finally { $stream.Dispose(); $sha.Dispose() }
    if ($actualDigest -cne $expectedDigest) { throw 'Package integrity verification failed; installed files were not touched.' }

    # Keep original notices alongside runtime files; fail closed if any are missing.
    $extractEntries = @('package/package.json') + @($packageNotices | ForEach-Object { 'package/' + $_ }) + @($requiredFiles | ForEach-Object { 'package/dist/' + $_ })
    $entries = @(& $tarCommand.Source -tvzf $archive -- @extractEntries)
    if ($LASTEXITCODE -ne 0 -or $entries.Count -ne $extractEntries.Count -or @($entries | Where-Object { $_ -notmatch '^-' }).Count) {
        throw 'Every required archive entry must be a unique regular file.'
    }
    & $tarCommand.Source -xzf $archive -C $stageRoot -- @extractEntries
    if ($LASTEXITCODE -ne 0) { throw 'Package extraction failed or required assets are missing.' }
    $package = Get-Content -LiteralPath (Join-Path $stageRoot 'package\package.json') -Raw | ConvertFrom-Json
    if ($package.name -cne '@coderline/alphatab' -or $package.version -ne $Version) { throw 'Extracted package version does not match.' }
    $prepared = Join-Path $stageRoot 'package\dist'
    foreach ($notice in $packageNotices) {
        Copy-Item -LiteralPath (Join-Path (Join-Path $stageRoot 'package') $notice) -Destination (Join-Path $prepared $notice)
    }
    foreach ($file in ($requiredFiles + $packageNotices)) {
        $path = Join-Path $prepared $file
        if (-not (Test-Path -LiteralPath $path -PathType Leaf) -or (Get-Item -LiteralPath $path).Length -eq 0) { throw "Missing or empty asset: $file" }
    }
    foreach ($file in $bundles) {
        $header = (Get-Content -LiteralPath (Join-Path $prepared $file) -TotalCount 5) -join "`n"
        if ($header -notmatch ('alphaTab v' + [regex]::Escape($Version) + '(?:\s|\()')) { throw "Wrong version header in $file" }
    }
    $fileHashes = [ordered]@{}
    foreach ($file in ($requiredFiles + $packageNotices)) {
        $hash = (Get-FileHash -LiteralPath (Join-Path $prepared $file) -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($pin -and $pin.files.$file -cne $hash) { throw "Stock hash mismatch: $file" }
        $fileHashes[$file] = $hash
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $buildId = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::ASCII.GetBytes($integrity))).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
    $record = [ordered]@{
        package = '@coderline/alphatab'; version = $Version; buildId = $buildId
        source = $packageUrl; integrity = $integrity; files = $fileHashes
        upstreamFiles = $fileHashes; modifications = @{}
    }
    $manifest = Join-Path $prepared 'vendor-manifest.json'
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $manifest -Encoding UTF8
    $fileHashes['vendor-manifest.json'] = (Get-FileHash -LiteralPath $manifest).Hash.ToLowerInvariant()
    Write-Host 'Official archive, version, runtime assets and license notices verified.'
    if ($PrepareOnly) {
        $retainStage = $true
        Write-Host "Staged stock assets: $prepared"
    } elseif ($CheckOnly) {
        Write-Host 'Check only: installed assets have not changed.'
    } else {
        # These absolute paths are fixed within this checkout before any directory move.
        $expectedVendor = [IO.Path]::GetFullPath((Join-Path $repoRoot 'assets\vendor\alphatab'))
        if ($vendorRoot -ne $expectedVendor -or -not $vendorRoot.StartsWith($repoRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid vendor destination.' }
        Assert-ToolPath $prepared
        Assert-ToolPath $backupRoot
        New-Item -ItemType Directory -Path (Split-Path -Parent $backupRoot) -Force | Out-Null
        New-Item -ItemType Directory -Path (Split-Path -Parent $vendorRoot) -Force | Out-Null
        $hadPrevious = Test-Path -LiteralPath $vendorRoot -PathType Container
        if ($hadPrevious) { Move-Item -LiteralPath $vendorRoot -Destination $backupRoot }
        $moved = $false
        try {
            Move-Item -LiteralPath $prepared -Destination $vendorRoot
            $moved = $true
            foreach ($file in $fileHashes.Keys) {
                $hash = (Get-FileHash -LiteralPath (Join-Path $vendorRoot $file)).Hash.ToLowerInvariant()
                if ($hash -cne $fileHashes[$file]) { throw "Installed file mismatch: $file" }
            }
        } catch {
            if ($moved) {
                # Quarantine a bad copy for diagnosis. Do not delete a partial installation.
                $retainStage = $true
                Move-Item -LiteralPath $vendorRoot -Destination (Join-Path $stageRoot 'rejected')
            }
            if ($hadPrevious -and -not (Test-Path -LiteralPath $vendorRoot)) {
                Move-Item -LiteralPath $backupRoot -Destination $vendorRoot
                Write-Host 'Restored previous asset set.'
            }
            throw
        }
        Write-Host "Installed and verified alphaTab $Version."
        if ($hadPrevious) { Write-Host "Previous assets retained at: $backupRoot" }
        Write-Host 'Reload all tabs and check playback and MIDI input.'
    }
} catch {
    Write-Host "Update failed: $($_.Exception.Message)" -ForegroundColor Red
    $exitCode = 1
} finally {
    if ($retainStage) {
        Write-Host "Staging folder: $stageRoot"
    } elseif (Test-Path -LiteralPath $stageRoot) {
        Assert-ToolPath $stageRoot
        try { Remove-Item -LiteralPath $stageRoot -Recurse -Force }
        catch { Write-Warning "Temporary files could not be removed: $stageRoot" }
    }
}
exit $exitCode
