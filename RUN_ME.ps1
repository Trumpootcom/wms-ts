$npm = Get-Command npm.cmd -CommandType Application -ErrorAction SilentlyContinue
if (-not $npm) {
    throw 'npm.cmd was not found. Install Node.js and reopen PowerShell so npm is on PATH.'
}

Push-Location -LiteralPath $PSScriptRoot
try {
    Write-Host 'Installing WMS Tool Suite dependencies...'
    & $npm.Source install
    if ($LASTEXITCODE -ne 0) {
        throw "npm install failed with exit code $LASTEXITCODE. See the npm output above."
    }

    Write-Host 'Starting WMS Tool Suite...' -ForegroundColor Cyan
    & $npm.Source run dev -- --open
    if ($LASTEXITCODE -ne 0) {
        throw "The Vite dev server exited with code $LASTEXITCODE. See the output above."
    }
} finally {
    Pop-Location
}
