Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path "devtools/out/look/01_ach.png"))
$hits = @{}
for ($y = 0; $y -lt $img.Height; $y += 1) {
  for ($x = 0; $x -lt $img.Width; $x += 1) {
    $c = $img.GetPixel($x, $y)
    if ([Math]::Abs($c.R-0x74) -le 6 -and [Math]::Abs($c.G-0xb4) -le 6 -and [Math]::Abs($c.B-0xcc) -le 6) {
      $k = "$([Math]::Floor($x/40)),$([Math]::Floor($y/40))"
      if ($hits.ContainsKey($k)) { $hits[$k]++ } else { $hits[$k] = 1 }
    }
  }
}
$hits.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 8 | ForEach-Object { "$($_.Key) $($_.Value)" }
$img.Dispose()
