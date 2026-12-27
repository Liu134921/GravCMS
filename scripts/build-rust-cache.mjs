// 编译 Rust/WASM 缓存模块并放到 Pages 入口旁边。
// 用法：node scripts/build-rust-cache.mjs
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const crate = join(root, 'rust', 'cms_fast')
const targetWasm = join(crate, 'target', 'wasm32-unknown-unknown', 'release', 'cms_fast.wasm')
const proxyWasm = join(root, 'proxy', 'cms_fast.wasm')
const template = join(root, 'proxy', '_worker.template.js')
const output = join(root, 'proxy', '_worker.js')
const cargoBin = join(homedir(), '.cargo', 'bin')
const cargo = process.env.CARGO || (existsSync(join(cargoBin, 'cargo')) ? join(cargoBin, 'cargo') : 'cargo')

try {
  execFileSync(cargo, ['build', '--manifest-path', join(crate, 'Cargo.toml'), '--target', 'wasm32-unknown-unknown', '--release'], {
    stdio: 'inherit',
    env: { ...process.env, PATH: `${cargoBin}:${process.env.PATH}` },
  })
} catch (error) {
  if (!existsSync(targetWasm)) throw error
  console.warn('cargo build failed; using existing cms_fast.wasm')
}
mkdirSync(dirname(proxyWasm), { recursive: true })
copyFileSync(targetWasm, proxyWasm)
if (!existsSync(output)) writeFileSync(output, readFileSync(template, 'utf8'))
console.log('rust cache wasm ready: proxy/cms_fast.wasm (kept existing proxy/_worker.js if present)')
