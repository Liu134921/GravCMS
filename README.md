# GravCMS

GravCMS 是面向 Astro 博客的自托管内容后台，基于 [Pages CMS](https://pagescms.org) 3.9.0 改造，运行在 Cloudflare Workers + D1 + Pages 上。

线上示例：<https://cms.gravlens.zh.kg>

第一次部署请直接看：[小白部署教程](docs/DEPLOY.md)。

## 功能

- 使用 GitHub 仓库管理文章、动态、项目、关于页、留言板和友链页，支持图片上传
- 支持账号密码注册与登录，登录后可绑定 GitHub 账号或修改密码
- 默认仓库设置：登录后直接进入指定仓库
- 设置中心：实时搜索、分类进入、二级设置页
- 类 Obsidian 正文编辑器：CodeMirror 6、当前行 Markdown 标记、实时预览渲染、1.7 秒呼吸光标
- 标题、简介等输入框统一使用 CodeMirror
- 写作概览：写作热力图、字数统计、最近动态
- 移动端适配：侧边栏、返回按钮、未保存提示、自定义日期选择器
- 视觉：Catppuccin 配色、亮暗主题、非线性开合动画、右上角单加载圆环
- 性能：Rust/WASM 边缘 L1 缓存 + Cloudflare Cache API L2 缓存
- 部署入口：Cloudflare Pages 代理 Worker，API 转发到自建 Worker

## 技术栈

- Pages CMS 3.9.0（React 19 + TanStack Start + Vite）
- Cloudflare Workers / D1 / Pages
- Rust + WebAssembly（`rust/cms_fast`）
- Wrangler 4

## 本地启动

要求 Node.js >= 22.19，npm。

```bash
npm install
cp .env.example .env.local
npm run setup:github-app
npm run migrate -- --local
npm run dev
```

GitHub App、数据库和认证相关的密钥写在 `.env.local`，不要提交。

## 配置

首次部署前复制示例配置并填写自己的值：

```bash
cp wrangler.example.jsonc wrangler.jsonc
cp proxy/wrangler.example.jsonc proxy/wrangler.jsonc
cp proxy/_worker.template.js proxy/_worker.js
```

- `wrangler.jsonc`：Worker 名称、D1 数据库 ID、`BETTER_AUTH_URL`
- `proxy/wrangler.jsonc`：Pages 项目名称和绑定的 Worker 服务名
- `proxy/_worker.js`：Worker 地址、本地管理员账号和邮箱

`wrangler.jsonc`、`proxy/wrangler.jsonc`、`proxy/_worker.js` 已被 `.gitignore` 排除。

## 构建与部署

```bash
npm run build
```

Worker：

```bash
npx wrangler deploy -c dist/worker/wrangler.json
```

Pages：

```bash
rm -rf /tmp/grav-cms-pages && mkdir -p /tmp/grav-cms-pages
cp -a dist/client/. /tmp/grav-cms-pages/
cp proxy/_worker.js proxy/cms_fast.wasm proxy/wrangler.jsonc /tmp/grav-cms-pages/
cd /tmp/grav-cms-pages
npx wrangler pages deploy . --project-name YOUR_PAGES_PROJECT --branch main
```

远程 D1 迁移：

```bash
npm run migrate:remote
```

Rust 缓存模块：

```bash
npm run build:rust-cache
```

需要 Rust 工具链和 `wasm32-unknown-unknown` target。已有 `proxy/cms_fast.wasm` 时可以直接构建部署。

## 目录说明

- `scripts/customize-pagescms.mjs`：构建前对 Pages CMS 的本地定制补丁
- `scripts/`：界面组件、动效、加载态和设置中心实现
- `proxy/`：Cloudflare Pages 入口与 Rust/WASM 文件
- `rust/cms_fast/`：边缘缓存实现
- `dist/client/`：前端构建产物
- `dist/worker/`：Worker 构建产物

## 开源协议

MIT。基于 Pages CMS（Copyright 2025 Ronan Berder）修改，保留原版权声明；GravCMS 的修改部分同样按 MIT 发布。完整条款见 [LICENSE](./LICENSE)。
