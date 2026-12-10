// Rewrites the icon_names list in index.html from the glyphs in src/ui/Icon.tsx (run after adding an icon).
import { readFileSync, writeFileSync } from 'node:fs'
const names = [...new Set([...readFileSync('src/ui/Icon.tsx', 'utf8').matchAll(/: '([a-z0-9_]+)',/g)].map((m) => m[1]))].sort()
const html = readFileSync('index.html', 'utf8')
writeFileSync('index.html', html.replace(/icon_names=[a-z0-9_,]+/, `icon_names=${names.join(',')}`))
console.log(names.length, 'icons')
