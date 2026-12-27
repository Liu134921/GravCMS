// 一键部署 Pages 入口：复制构建产物和 proxy 文件到 dist/pages，再调用 wrangler 部署。
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(tmpdir(), 'grav-cms-pages')
const required = [
  'dist/client/index.html',
  'proxy/_worker.js',
  'proxy/cms_fast.wasm',
  'proxy/wrangler.jsonc',
]

const missing = required.filter((file) => !existsSync(join(root, file)))
if (missing.length) {
  console.error(`缺少文件：${missing.join('、')}`)
  console.error('请先运行 npm run build，并按 README 准备好 proxy/_worker.js 和 proxy/wrangler.jsonc。')
  process.exit(1)
}

rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })
cpSync(join(root, 'dist/client'), output, { recursive: true })
for (const file of ['_worker.js', 'cms_fast.wasm', 'wrangler.jsonc']) {
  cpSync(join(root, 'proxy', file), join(output, file))
}

const config = JSON.parse(readFileSync(join(root, 'proxy/wrangler.jsonc'), 'utf8'))
const projectName = process.env.PAGES_PROJECT_NAME || config.name
if (!projectName) {
  console.error('请在 proxy/wrangler.jsonc 里填写 Pages 项目名，或设置 PAGES_PROJECT_NAME。')
  process.exit(1)
}

const wrangler = join(
  root,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler',
)
const result = spawnSync(
  wrangler,
  ['pages', 'deploy', '.', '--project-name', projectName, '--branch', process.env.PAGES_BRANCH || 'main'],
  { cwd: output, stdio: 'inherit' },
)
process.exit(result.status ?? 1)
