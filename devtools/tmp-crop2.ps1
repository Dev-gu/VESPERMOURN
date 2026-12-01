Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path "devtools/out/playtest/1280x720/12_play-60s.png"))
$rect = New-Object System.Drawing.Rectangle 590, 280, 110, 130
$crop = $img.Clone($rect, $img.PixelFormat)
$big = New-Object System.Drawing.Bitmap 440, 520
$g = [System.Drawing.Graphics]::FromImage($big)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.DrawImage($crop, 0, 0, 440, 520)
$big.Save((Join-Path (Get-Location) "devtools/out/look/player-60.png"))
$g.Dispose(); $big.Dispose(); $crop.Dispose(); $img.Dispose()
