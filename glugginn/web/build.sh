#!/usr/bin/env bash
# web/ -> assets/ . Þýtt fyrir gamalt WebView (Chrome 58+).
set -euo pipefail
cd -- "$(dirname -- "$0")"
npm i --no-audit --no-fund --silent
npx esbuild extract.js app.js --bundle --target=chrome58 --minify-syntax --legal-comments=inline --outdir=../assets
cp index.html style.css ../assets/
cp node_modules/@mozilla/readability/LICENSE.md ../assets/READABILITY-LICENSE.md
