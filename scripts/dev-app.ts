import { createServer, loadEnv } from 'vite'
import { pagescms } from './pagescms-vite-gravlens'

const root = process.cwd()
const mode = 'development'
for (const [key, value] of Object.entries(loadEnv(mode, root, ''))) {
  process.env[key] ??= value
}

const port = Number(process.env.PORT ?? 3000)
const server = await createServer({
  configFile: false,
  mode,
  plugins: await pagescms({ root }),
  server: {
    port,
    host: 'localhost',
    strictPort: true,
  },
})
await server.listen()
server.printUrls()
