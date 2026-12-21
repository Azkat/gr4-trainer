#!/bin/zsh
# dist をビルドして gh-pages ブランチへ上げる（GitHub Pages: Source = gh-pages / root）
set -e
cd "$(dirname "$0")/.."
npm run validate && npm test && npm run build
D=$(mktemp -d "${TMPDIR:-/tmp}/ghp.XXXX")
cp -R dist/. "$D/" && touch "$D/.nojekyll"
EMAIL=$(git config user.email); REV=$(git rev-parse --short HEAD)
cd "$D" && git init -q -b gh-pages && git config user.email "$EMAIL"
git add -A && git commit -qm "Pages 用ビルド（$REV）"
git push -q -f https://github.com/Azkat/gr4-trainer.git gh-pages
echo "公開: https://azkat.github.io/gr4-trainer/"
