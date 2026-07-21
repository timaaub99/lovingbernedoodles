#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dist_path="$project_root/dist"
public_path="$project_root/public"

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: npx is required to minify assets. Install Node.js/npm first." >&2
  exit 1
fi

rm -rf "$dist_path"
mkdir -p "$dist_path"

copy_file() {
  local source_relative="$1"
  local destination_relative="$2"
  cp "$public_path/$source_relative" "$dist_path/$destination_relative"
}

copy_file "pages/index.html" "index.html"
copy_file "pages/about.html" "about.html"
copy_file "pages/gallery.html" "gallery.html"
copy_file "pages/contact.html" "contact.html"
copy_file "pages/current-litters.html" "current-litters.html"
copy_file "pages/pricing.html" "pricing.html"
copy_file "pages/faq.html" "faq.html"
copy_file "pages/privacy-policy.html" "privacy-policy.html"
copy_file "pages/terms-of-service.html" "terms-of-service.html"
copy_file "pages/admin.html" "admin.html"
copy_file "pages/admin-login.html" "admin-login.html"
copy_file "assets/css/styles.css" "styles.css"
copy_file "assets/js/script.js" "script.js"
copy_file "assets/js/admin.js" "admin.js"
copy_file "data/content-model.json" "content-model.json"
copy_file "robots.txt" "robots.txt"
copy_file "sitemap.xml" "sitemap.xml"

if [[ -d "$public_path/admin" ]]; then
  cp -R "$public_path/admin" "$dist_path/admin"
fi

npx --yes clean-css-cli@5 -o "$dist_path/styles.css" "$dist_path/styles.css"
npx --yes terser@5 "$dist_path/script.js" --compress --format comments=false -o "$dist_path/script.js"
npx --yes terser@5 "$dist_path/admin.js" --compress --format comments=false -o "$dist_path/admin.js"

echo "Production build created at: $dist_path"
