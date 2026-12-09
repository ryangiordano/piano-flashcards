#!/bin/sh
set -e
npx tsc -b && npx vite build
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy"
git remote add origin "$(git -C .. remote get-url origin)"
git push -f origin gh-pages
