param([string]$Dir)
# Decodes every .jpg in $Dir\src into raw BGRA bytes ($Dir\raw\<name>.bgra) plus its size.
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force (Join-Path $Dir 'raw') | Out-Null
$sizes = @{}
foreach ($f in Get-ChildItem (Join-Path $Dir 'src') -Filter *.jpg) {
  $bmp = [System.Drawing.Bitmap]::new($f.FullName)
  $rect = [System.Drawing.Rectangle]::new(0, 0, $bmp.Width, $bmp.Height)
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($data.Stride * $bmp.Height)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  $bmp.UnlockBits($data)
  [IO.File]::WriteAllBytes((Join-Path $Dir ("raw\" + $f.BaseName + ".bgra")), $bytes)
  $sizes[$f.BaseName] = @{ w = $bmp.Width; h = $bmp.Height; stride = $data.Stride }
  $bmp.Dispose()
}
$sizes | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Dir 'raw\sizes.json')
$sizes | ConvertTo-Json -Compress
