# GravCMS

GravCMS 是面向 Astro 博客的自托管内容管理后台，基于 [Pages CMS](https://pagescms.org) 3.9.0 修改，部署在 Cloudflare Workers、D1 与 Pages 上。系统以 GitHub 仓库作为内容存储，通过 `.pages.yml` 描述内容模型，提供文章、动态、项目、页面、友链、公告、留言和媒体资源的编辑与发布能力。

线上示例：<https://cms.gravlens.cc.cd>

部署步骤见 [部署指南](docs/DEPLOY.md)。

## 项目定位

GravCMS 面向使用 Git 仓库管理内容的个人博客和小型站点。内容不存放在独立数据库中，而是直接读写仓库内的 Markdown、JSON、YAML 与图片文件，由 GitHub 提交记录承担版本管理职责。D1 仅保存账号、会话及系统配置数据。

适用场景：

- 使用 Astro、Next.js、Hugo、Eleventy 等静态站点生成器的博客
- 希望通过 GitHub 管理内容，同时获得可视化后台的站点
- 需要账号密码登录、移动端编辑、内容统计与访问控制的个人项目
- 希望自行部署在 Cloudflare 免费或低成本基础设施上的用户

## 主要功能

### 1. 内容管理与编辑

- 通过目标仓库根目录的 `.pages.yml` 定义内容集合、单文件配置、字段类型和媒体目录
- 支持文章、动态、项目、关于页、留言板、友链页、公告、站点信息、个人资料、首页横幅等可配置内容
- 支持 Markdown 正文与 JSON、YAML 等结构化配置文件编辑
- 支持图片上传与媒体库管理
- 支持草稿、发布状态、日期、摘要、标签等常用字段
- 保留 Pages CMS 的 GitHub 读写流程，内容修改以提交形式写入仓库
- 内容模型与界面栏目由配置文件驱动，不依赖固定博客结构

### 2. 类 Obsidian 的写作体验

- 正文编辑器基于 CodeMirror 6
- 采用实时预览模式：当前编辑行保留 Markdown 标记，其余行隐藏标记并渲染为对应排版
- 支持标题、列表、引用、链接、图片、行内代码与代码块等 Markdown 元素的即时呈现
- 图片引用可在正文中解析并预览
- 标题、简介等单行与多行文本字段统一使用 CodeMirror，替代原生输入框
- 光标颜色随明暗主题变化，在浅色与暗色模式下均保持可见
- 光标采用 1.7 秒呼吸式闪烁
- 修正编辑器“Source”中文翻译为“源码”，与“预览”语义对应

### 3. 账号体系与权限

- 支持账号密码注册与登录
- 支持在登录后绑定 GitHub 账号，用于访问 GitHub 仓库
- 支持为已登录账号设置、修改和确认新密码
- 密码长度限制为 8 至 128 位，修改时校验当前密码与两次输入一致性
- 支持解除 GitHub 账号绑定
- 支持通过 GitHub App 安装并选择可访问的仓库
- 支持设置默认仓库：开启后，登录完成直接进入指定仓库
- 支持永久删除账号及其账号数据
- 与 GitHub 账号绑定时保留原账号数据，并允许不同邮箱的第三方账号关联

### 4. 概览与写作统计

- 登录后默认进入概览页；设置默认仓库后直接进入仓库概览
- 展示问候语、日期、当前账号与快捷写作入口
- 提供“写文章”“发动态”等高频操作入口
- 展示文章、动态、项目和总字数统计
- 提供高频栏目快捷入口：文章、动态、项目、友链、公告、留言
- 提供最近访问记录、草稿入口与活动记录
- 写作热力图采用 GitHub 贡献图布局：
  - 固定 7 行，对应周一至周日
  - 每列代表一周，展示近一年写作记录
  - 按日期聚合每日字数，支持总字数、写作天数、单日最高字数统计
  - 初始自动滚动到最近日期，不显示日期标签，保持小方格视图
  - 支持横向滚动查看历史记录
  - 使用灰蓝色阶，在浅色模式由浅到深、暗色模式由暗到亮
  - 按文件 SHA 缓存字数统计结果，减少重复读取
- 为已存在但缺少日期的条目自动补充当天日期

### 5. 设置中心

设置入口位于侧边栏头像右侧，进入后保留主导航侧边栏。设置页采用分类首页、二级页面的结构，支持实时搜索和模糊匹配。

设置分类：

- **账号与安全**：个人资料、登录方式、账号密码、修改密码、删除账号
- **外观与编辑**：界面主题、界面语言、动效、编辑器字号、编辑习惯
- **仓库与协作**：默认仓库、GitHub 应用安装、共享项目

交互细节：

- 顶部搜索框可按“密码、主题、默认仓库”等关键词过滤设置项
- 二级页面左上角提供返回按钮和面包屑导航
- 仓库相关设置嵌入当前仓库上下文，保留概览、文章、动态等主侧栏入口
- 表单错误信息使用中文字段名称，不直接显示内部字段名
- 设置路径不存在时显示独立的未找到页面

### 6. 移动端适配

- 移动端侧边栏支持开合动画，点击导航项后自动收起
- 内容列表、项目列表和编辑区按屏幕宽度自适应，避免横向滚动
- 编辑器提供移动端返回按钮
- 未保存离开时给出提示，降低误触造成的内容丢失
- 日期与时间字段使用自定义选择器，替代浏览器原生日期控件
  - 支持月份切换、日期选择、时间选择与“今天”快捷操作
  - 日期格式沿用原有序列化规则，不影响已保存内容
- 下拉选择器统一贴触发器展开，避免打开时位置跳动
- 触控目标尺寸和按钮节奏经过统一，减少误操作

### 7. 视觉与动效

- 使用 Catppuccin Mocha 配色，支持浅色、暗色与跟随系统三种模式
- 主题切换采用圆形揭示过渡：从切换按钮中心扩展至全屏
- 页面与面板开合使用非线性缓动，动画仅作用于合成层属性
- 路由切换不再使用整页 View Transition，降低移动端导航开销
- 加载态采用单一、悬浮于右上角的 Win11 风格线形圆环，与顶部和右侧保持相等边距
- 加载期间不重复显示多个转圈，全部内容加载完成后统一消失
- 内容加载完成后使用柔和过渡显现
- 开合面板、下拉菜单和弹层使用一致的收起方向与缓动
- 主题切换、加载态和主要过渡遵循 `prefers-reduced-motion` 设置
- 侧边栏功能项使用与功能匹配的图标，图标基于 Catppuccin 配色调整
- 站点图标沿用 Pages CMS 原始元素，适配明暗主题，并与侧边栏品牌图标保持一致

### 8. 性能与边缘缓存

- 前端静态资源由 Cloudflare Pages 托管
- `/api/*` 与 `/.well-known/*` 通过 Pages 服务绑定转发至 Worker，降低额外网络跳转
- Rust/WASM 实现边缘 L1 响应缓存（`rust/cms_fast`）：
  - 缓存键、TTL 校验、过期清理和 LRU 淘汰均在 Rust 中完成
  - 单个 Worker isolate 最多保存 64 个响应，单条上限 2 MB，总上限 8 MB
  - 命中时直接向 JavaScript 暴露字节视图，避免额外复制
  - 任意成功写入后清空缓存，保证编辑后立即读取最新数据
  - WASM 加载失败时自动降级为直接请求上游，不阻塞主流程
- Cloudflare Cache API 作为 L2 缓存，跨 Worker isolate 复用响应
- 使用缓存代际标识处理跨节点失效，避免只清理当前 isolate
- 构建阶段预加载首屏拉丁字体，减少字体加载往返

### 9. 部署与运维

- 提供 Worker 与 Pages 分离部署结构
- `bun run deploy:worker`：构建后部署 Worker
- `bun run deploy:pages`：复制构建产物、Worker 代理文件和 WASM 缓存模块后部署 Pages
- `bun run migrate:remote`：执行远程 D1 数据库迁移
- `bun run build:rust-cache`：重新编译 Rust/WASM 缓存模块
- 提供完整的 GitHub App、D1、Worker Secret、Pages 自定义域名配置说明
- 示例配置与真实配置分离；`.env*`、`wrangler.jsonc`、`proxy/wrangler.jsonc`、`proxy/_worker.js` 已加入忽略规则
- 修改内容模型后，只需提交博客仓库的 `.pages.yml`，无需重新部署 CMS

## 技术架构

```text
浏览器
  │
  ▼
Cloudflare Pages（静态前端 + _worker.js 入口）
  ├─ 静态资源直接返回
  ├─ 可缓存 GET /api/* → Rust/WASM L1 缓存 → Cache API L2
  └─ 其他 /api/*、/.well-known/* → 服务绑定到 Worker
                                      │
                                      ▼
                              Cloudflare Worker
                              ├─ Pages CMS 服务端
                              ├─ D1：账号、会话、系统数据
                              └─ GitHub App：读取与提交仓库内容
```

## 技术栈

- Pages CMS 3.9.0（React 19、TanStack Start、Vite）
- Cloudflare Workers、D1、Pages、Wrangler 4
- Rust + WebAssembly（`rust/cms_fast`）
- CodeMirror 6
- Node.js >= 22.19、Bun >= 1.3

## 本地开发

```bash
bun install
cp .env.example .env.local
bun run setup:github-app
bun run migrate -- --local
bun run dev
```

GitHub App、数据库和认证相关密钥写入 `.env.local`，不要提交到仓库。

## 配置示例

首次部署前复制示例配置并填写：

```bash
cp wrangler.example.jsonc wrangler.jsonc
cp proxy/wrangler.example.jsonc proxy/wrangler.jsonc
cp proxy/_worker.template.js proxy/_worker.js
```

- `wrangler.jsonc`：Worker 名称、D1 数据库 ID、`BETTER_AUTH_URL`
- `proxy/wrangler.jsonc`：Pages 项目名称、绑定的 Worker 服务名
- `proxy/_worker.js`：Worker 地址、管理员账号和邮箱

`wrangler.jsonc`、`proxy/wrangler.jsonc`、`proxy/_worker.js` 已被 `.gitignore` 排除。完整步骤见 [部署指南](docs/DEPLOY.md)。

## 构建与部署

```bash
bun run build              # 构建前端与 Worker
bun run deploy:worker      # 部署 Worker
bun run deploy:pages       # 部署 Pages 入口
bun run migrate:remote     # 迁移远程 D1
```

Rust 缓存模块：

```bash
bun run build:rust-cache
```

需要 Rust 工具链和 `wasm32-unknown-unknown` target。仓库已包含 `proxy/cms_fast.wasm`，不修改缓存实现时可直接构建部署。

## 目录结构

- `scripts/customize-pagescms.mjs`：构建前应用的 Pages CMS 定制补丁
- `scripts/`：界面组件、编辑器、设置中心、热力图、动效和加载态实现
- `proxy/`：Cloudflare Pages 入口模板、WASM 缓存模块与示例配置
- `rust/cms_fast/`：Rust/WASM 边缘缓存实现
- `docs/DEPLOY.md`：完整部署指南
- `dist/client/`：前端构建产物
- `dist/worker/`：Worker 构建产物

## 二次开发

界面改动集中在 `scripts/` 目录，通过 `bun run prebuild` 自动执行的 `scripts/customize-pagescms.mjs` 写入 Pages CMS 源码。该脚本按补丁方式修改依赖，重复执行结果一致；升级 Pages CMS 版本后需重新核对补丁锚点。

新增内容栏目时，优先修改目标博客仓库的 `.pages.yml`。只有需要调整字段类型、编辑器行为或后台界面时，才需要修改 GravCMS 源码。

## 开源协议

MIT。基于 Pages CMS（Copyright 2025 Ronan Berder）修改，保留原版权声明；GravCMS 修改部分同样按 MIT 发布。完整条款见 [LICENSE](./LICENSE)。