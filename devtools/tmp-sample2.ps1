Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path "devtools/out/look/01_codex.png"))
foreach ($p in @(@(354,259),@(737,259),@(347,399))) {
  $c = $img.GetPixel($p[0], $p[1])
  "{0},{1}: #{2:x2}{3:x2}{4:x2}" -f $p[0], $p[1], $c.R, $c.G, $c.B
}
$img.Dispose()
