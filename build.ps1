$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$distPath = Join-Path $projectRoot "dist"
$publicPath = Join-Path $projectRoot "public"

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
  throw "npx is required to minify assets. Install Node.js/npm first."
}

if (Test-Path $distPath) {
  Remove-Item $distPath -Recurse -Force
}

New-Item -Path $distPath -ItemType Directory | Out-Null

$legacyFileMap = @{
  "pages\index.html" = "index.html"
  "pages\about.html" = "about.html"
  "pages\gallery.html" = "gallery.html"
  "pages\contact.html" = "contact.html"
  "pages\current-litters.html" = "current-litters.html"
  "pages\pricing.html" = "pricing.html"
  "pages\faq.html" = "faq.html"
  "pages\privacy-policy.html" = "privacy-policy.html"
  "pages\terms-of-service.html" = "terms-of-service.html"
  "pages\admin.html" = "admin.html"
  "pages\admin-login.html" = "admin-login.html"
  "assets\css\styles.css" = "styles.css"
  "assets\js\script.js" = "script.js"
  "assets\js\admin.js" = "admin.js"
  "data\content-model.json" = "content-model.json"
  "robots.txt" = "robots.txt"
  "sitemap.xml" = "sitemap.xml"
}

foreach ($entry in $legacyFileMap.GetEnumerator()) {
  $sourcePath = Join-Path $publicPath $entry.Key
  $destinationPath = Join-Path $distPath $entry.Value
  Copy-Item -Path $sourcePath -Destination $destinationPath -Force
}

$adminFolder = Join-Path $publicPath "admin"
if (Test-Path $adminFolder) {
  Copy-Item -Path $adminFolder -Destination (Join-Path $distPath "admin") -Recurse -Force
}

npx --yes clean-css-cli@5 -o (Join-Path $distPath "styles.css") (Join-Path $distPath "styles.css")
npx --yes terser@5 (Join-Path $distPath "script.js") --compress --format comments=false -o (Join-Path $distPath "script.js")
npx --yes terser@5 (Join-Path $distPath "admin.js") --compress --format comments=false -o (Join-Path $distPath "admin.js")

Write-Host "Production build created at: $distPath"
