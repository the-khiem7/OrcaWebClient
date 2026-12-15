# Create a fresh pairing URL for the throwaway runtime and store it OUTSIDE the repo.
# Needs ORCA_CLI_COMMAND and the runtime address. Refuses to continue if the endpoint differs.
#   .\pair.ps1 -Address wss://<host>   (host never committed)
param([Parameter(Mandatory)][string]$Address, [string]$Profile = "$env:TEMP\owc-spike\orca-profile")
$env:ORCA_USER_DATA_PATH = $Profile
$j = & "$env:ORCA_CLI_COMMAND" pair --address $Address --rotate --json | ConvertFrom-Json
$u = $j.result.pairingUrl
$code = [uri]::UnescapeDataString(($u -split 'code=')[1]).Replace('-', '+').Replace('_', '/')
while ($code.Length % 4) { $code += '=' }
$d = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($code)) | ConvertFrom-Json
if ($d.endpoint -ne $Address) { throw "unexpected endpoint $($d.endpoint)" }
$dir = Join-Path $env:TEMP 'owc-pake'; New-Item -ItemType Directory -Force $dir | Out-Null
$u | Set-Content (Join-Path $dir 'pairing.url') -NoNewline
'pairing url written to the private temp folder'
