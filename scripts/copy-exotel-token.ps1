# Run on the Windows account that created the demo key, only while setting
# the Bearer token in the Exotel console. Never paste the token into chat.
$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot '..\.tools\setu-webhook.dpapi'
if (-not (Test-Path -LiteralPath $path)) { throw 'No local protected webhook token was found.' }
$protected = ConvertTo-SecureString (Get-Content -LiteralPath $path -First 1)
try {
  $token = [System.Net.NetworkCredential]::new('', $protected).Password
  if ($token -cnotmatch '^[a-f0-9]{64}$') { throw 'Unexpected token format.' }
  Set-Clipboard -Value $token
  Write-Output 'Copied the token for Exotel. Paste it into the Bearer token field only. Clear your clipboard and clipboard history afterwards.'
} finally {
  $protected.Dispose()
  Remove-Variable token -ErrorAction SilentlyContinue
}
