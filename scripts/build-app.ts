import { createBuilder, loadEnv } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pagescms } from './pagescms-vite-gravlens'

const root = process.cwd()
const mode = 'production'
for (const [key, value] of Object.entries(loadEnv(mode, root, ''))) {
  process.env[key] ??= value
}

const builder = await createBuilder({
  configFile: false,
  mode,
  plugins: await pagescms({ root }),
})
await builder.buildApp()

const workerConfig = resolve(root, 'dist/worker/wrangler.json')
if (existsSync(workerConfig)) {
  mkdirSync(resolve(root, '.wrangler/deploy'), { recursive: true })
  writeFileSync(
    resolve(root, '.wrangler/deploy/config.json'),
    JSON.stringify({
      configPath: '../../dist/worker/wrangler.json',
      auxiliaryWorkers: [],
    }),
  )
}
console.log('GravCMS build complete')
