Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path "devtools/out/look/01_play.png"))
$rect = New-Object System.Drawing.Rectangle 760, 380, 120, 130
$crop = $img.Clone($rect, $img.PixelFormat)
$big = New-Object System.Drawing.Bitmap 480, 520
$g = [System.Drawing.Graphics]::FromImage($big)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.DrawImage($crop, 0, 0, 480, 520)
$big.Save((Join-Path (Get-Location) "devtools/out/look/lamp-close.png"))
$g.Dispose(); $big.Dispose(); $crop.Dispose(); $img.Dispose()
