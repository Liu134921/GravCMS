# GravCMS 部署指南

本文按从零到可发布文章的流程说明部署步骤。首次部署按顺序执行即可，无需预先了解 Pages CMS 的全部概念。

## 0. 准备

需要：

- 一个 GitHub 账号，用来放博客仓库
- 一个 Cloudflare 账号，用来跑 CMS
- Node.js 22.19 或更新版本
- Bun 1.3 或更新版本（安装依赖与运行脚本）
- 一个域名（可选；没有也可以先用 `.pages.dev` 地址）

GitHub 仓库里需要有 `.pages.yml`，它告诉 CMS 能编辑哪些文件。

## 1. 先把本地版跑起来

```bash
git clone https://github.com/YOUR_NAME/GravCMS.git
cd GravCMS
bun install
cp .env.example .env.local
```

创建 GitHub App：

```bash
bun run setup:github-app
```

按提示在浏览器里完成授权。它会生成 `.env.local` 所需的 GitHub App 配置；如果只改密码账号，也可以先跳过 GitHub App，但绑定 GitHub 仓库前必须配置。

初始化本地数据库并启动：

```bash
bun run migrate -- --local
bun run dev
```

打开 <http://localhost:3000>，先注册一个账号，再用它登录。

## 2. 准备线上配置

先复制两套示例配置：

```bash
cp wrangler.example.jsonc wrangler.jsonc
cp proxy/wrangler.example.jsonc proxy/wrangler.jsonc
cp proxy/_worker.template.js proxy/_worker.js
```

### 2.1 创建 D1 数据库

```bash
bunx wrangler d1 create grav-cms-db
```

命令会输出 `database_id`，把它填进 `wrangler.jsonc` 的 `d1_databases[0].database_id`。

再把 `wrangler.jsonc` 里的 `BETTER_AUTH_URL` 改成最终访问地址，例如：

```json
"BETTER_AUTH_URL": "https://cms.example.com"
```

### 2.2 生成线上 GitHub App 配置

```bash
bun run setup:github-app -- --mode production --base-url https://cms.example.com --app-name your-cms-name
```

按提示完成。它会生成 `.env.production.local`。里面包含：

- `BETTER_AUTH_SECRET`
- `CRYPTO_KEY`
- `GITHUB_APP_ID`
- `GITHUB_APP_PRIVATE_KEY`
- `GITHUB_APP_NAME`
- `GITHUB_APP_CLIENT_ID`
- `GITHUB_APP_CLIENT_SECRET`
- `GITHUB_APP_WEBHOOK_SECRET`

GitHub App 的 OAuth 回调地址是 `https://cms.example.com/api/auth/callback/github`，Webhook 地址是 `https://cms.example.com/api/webhook/github`。如果手动创建 App，就填这两个地址。

### 2.3 把密钥填进 Cloudflare Worker

不需要把这些值写进代码。可以在 Cloudflare 控制台操作：

1. 打开 Workers & Pages → 找到你的 Worker
2. 进入 Settings → Variables and Secrets
3. 把 `.env.production.local` 里的密钥逐个添加为 Secret

也可以用命令行批量导入：

```bash
grep -E '^(BETTER_AUTH_SECRET|CRYPTO_KEY|GITHUB_APP_)=' .env.production.local > .worker-secrets.env
bunx wrangler secret bulk .worker-secrets.env -c wrangler.jsonc
rm .worker-secrets.env
```

### 2.4 给远程 D1 建表

```bash
bun run migrate:remote
```

## 3. 部署 Worker 和 Pages

### 3.1 构建并部署 Worker

```bash
bun run build
bun run deploy:worker
```

记下 Worker 的地址，例如 `https://grav-cms-worker.your-name.workers.dev`。

### 3.2 准备 Pages 入口

1. 打开 `proxy/wrangler.example.jsonc` 的内容填到 `proxy/wrangler.jsonc`：
   - `name`：Pages 项目名，例如 `grav-cms`
   - `services[0].service`：上一步的 Worker 名称
2. 打开 `proxy/_worker.js`，修改顶部三行：
   - `WORKER`：Worker 地址
   - `LOCAL_USERNAME`：管理员账号名
   - `LOCAL_EMAIL`：管理员邮箱

第一次部署前创建 Pages 项目：

```bash
bunx wrangler pages project create grav-cms --production-branch main
```

然后一键部署：

```bash
bun run deploy:pages
```

部署完成后，在 Pages 项目的 Custom domains 里绑定 `cms.example.com`。确保这个域名和 `wrangler.jsonc` 里的 `BETTER_AUTH_URL` 一致。

## 4. 登录并连接博客

1. 打开 `https://cms.example.com`
2. 先注册账号并登录
3. 在设置里绑定 GitHub 账号，或配置 GitHub App
4. 把 GitHub App 安装到你的博客仓库
5. 在设置里选择默认仓库，例如 `你的用户名/你的博客仓库`

之后进入概览页，就能看到文章、动态、项目、友链、公告、留言等入口。

## 5. 让博客支持 CMS 编辑

博客仓库根目录放一个 `.pages.yml`。一个最小示例：

```yaml
media:
  - name: images
    label: 图片
    input: public/img
    output: /img

content:
  - name: posts
    label: 文章
    type: collection
    path: src/content/posts
    filename: "{year}-{month}-{day}-{primary}.md"
    fields:
      - name: title
        label: 标题
        type: string
        required: true
      - name: published
        label: 发布日期
        type: date
        required: true
      - name: body
        label: 正文
        type: rich-text
```

字段说明：

- `type: collection`：一个文件夹里的多条内容
- `type: file`：单个文件
- `format: json` / `yaml`：配置类文件
- `fields`：编辑表单里显示的字段

改完 `.pages.yml` 后提交到 GitHub，重新打开 CMS 就能看到新栏目。

## 6. 本地修改项目时的命令

```bash
bun run build          # 构建，同时把 scripts/customize-pagescms.mjs 的定制应用到 Pages CMS 源码
bun run dev            # 本地开发
bun run deploy:worker  # 部署 Worker
bun run deploy:pages   # 部署 Pages 入口
bun run build:rust-cache # 可选：重新编译 Rust/WASM 缓存模块
```

## 7. 常见问题

### 打开页面提示 500 或白屏

先看 Worker 日志，最常见的是：

- `BETTER_AUTH_URL` 没填或和访问域名不一致
- `BETTER_AUTH_SECRET` 少于 32 个字符
- D1 没有绑定到变量 `DATABASE`
- 没有执行 `bun run migrate:remote`

### 登录 GitHub 报 redirect_uri 不匹配

检查 GitHub App 的 OAuth callback URL，必须是：

```text
https://你的域名/api/auth/callback/github
```

### 推送到 GitHub 后 CMS 没变化

确认 `.pages.yml` 在默认分支上。GravCMS 默认读取仓库的默认分支。

### 部署后页面打不开或报旧代码

Cloudflare 部署有传播延迟，等几秒强制刷新；如果仍然不行，检查 Pages 项目的自定义域名是否指向最新部署。

### 不要把密钥提交到 GitHub

`.env*`、`wrangler.jsonc`、`proxy/_worker.js`、`proxy/wrangler.jsonc` 都在 `.gitignore` 里。若已经提交过密钥，先去 Cloudflare 和 GitHub 重新生成。
