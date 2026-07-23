$nodeDir = 'C:\Users\28293\AppData\Local\Programs\kimi-desktop\resources\resources\runtime'
$p = [Environment]::GetEnvironmentVariable('Path','User')
if ($null -eq $p) { $p = '' }
if ($p -notlike "*$nodeDir*") {
  $new = if ($p.Trim().Length -gt 0) { $p.TrimEnd(';') + ';' + $nodeDir } else { $nodeDir }
  [Environment]::SetEnvironmentVariable('Path', $new, 'User')
  Write-Output 'ADDED'
} else {
  Write-Output 'ALREADY_PRESENT'
}
$check = [Environment]::GetEnvironmentVariable('Path','User')
if ($check -like "*$nodeDir*") { Write-Output 'VERIFY_OK' } else { Write-Output 'VERIFY_FAIL' }
