// 构建后小优化：预加载首屏实际使用的拉丁字体，减少 CSS 解析后再发现字体的往返。
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = 'dist/client'
const htmlPath = join(root, 'index.html')
if (!existsSync(htmlPath)) process.exit(0)
const assets = readdirSync(join(root, 'assets'))
const font = assets.find((name) => /^inter-latin-wght-normal-.*\.woff2$/.test(name))
if (!font) process.exit(0)
let html = readFileSync(htmlPath, 'utf8')
const href = `/assets/${font}`
if (html.includes(`rel="preload"`) && html.includes(href)) process.exit(0)
const tag = `    <link rel="preload" crossorigin href="${href}" as="font" type="font/woff2" />\n`
html = html.replace(/(\s*)(<script type="module")/, `${tag}$1$2`)
writeFileSync(htmlPath, html)
console.log(`preloaded font: ${font}`)
