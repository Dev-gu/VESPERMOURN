Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path "devtools/out/look/01_ach.png"))
$counts = @{}
for ($y = 240; $y -lt 280; $y++) {
  for ($x = 330; $x -lt 395; $x++) {
    $c = $img.GetPixel($x, $y)
    $hex = ('{0:x2}{1:x2}{2:x2}' -f $c.R, $c.G, $c.B)
    if ($counts.ContainsKey($hex)) { $counts[$hex]++ } else { $counts[$hex] = 1 }
  }
}
$counts.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 12 | ForEach-Object { "{0} {1}" -f $_.Key, $_.Value }
"--- row at y=259"
for ($x = 340; $x -lt 390; $x += 2) {
  $c = $img.GetPixel($x, 259)
  "{0}: #{1:x2}{2:x2}{3:x2}" -f $x, $c.R, $c.G, $c.B
}
$img.Dispose()
