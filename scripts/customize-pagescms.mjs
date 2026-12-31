// 对 Pages CMS 3.8.1 源码做本地定制，构建前自动执行（幂等）
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

function patch(file, replacements) {
  let source = readFileSync(file, 'utf8')
  for (const [from, to] of replacements) {
    if (source.includes(to)) continue
    if (!source.includes(from)) {
      throw new Error(`Patch target not found in ${file}: ${from}`)
    }
    source = source.replace(from, to)
  }
  writeFileSync(file, source)
}

function patchAll(file, replacements) {
  let source = readFileSync(file, 'utf8')
  for (const [from, to] of replacements) {
    if (source.includes(to)) continue
    if (!source.includes(from)) {
      throw new Error(`Patch target not found in ${file}: ${from}`)
    }
    source = source.split(from).join(to)
  }
  writeFileSync(file, source)
}

function patchUpgrade(file, replacements) {
  let source = readFileSync(file, 'utf8')
  for (const [from, oldTo, to] of replacements) {
    if (source.includes(to)) continue
    if (source.includes(oldTo)) {
      source = source.replace(oldTo, to)
      continue
    }
    if (source.includes(from)) {
      source = source.replace(from, to)
      continue
    }
    throw new Error(`Patch target not found in ${file}: ${from}`)
  }
  writeFileSync(file, source)
}

function appendOnce(file, marker, content) {
  let source = readFileSync(file, 'utf8')
  if (source.includes(marker)) return
  writeFileSync(file, `${source.trimEnd()}\n\n${content.trim()}\n`)
}

function removeSnippet(file, snippet) {
  const source = readFileSync(file, 'utf8')
  if (!source.includes(snippet)) return
  writeFileSync(file, source.replace(snippet, ''))
}

function resetAppendedBlocks(file) {
  const source = readFileSync(file, 'utf8')
  const index = source.indexOf('/* pagescms-custom:')
  if (index === -1) return
  writeFileSync(file, `${source.slice(0, index).trimEnd()}\n`)
}

patch('node_modules/pagescms/src/features/activity/activity-feed-item.tsx', [
  [
    '<li className="group/activity relative flex items-start gap-3 pb-5 last:pb-0">',
    '<li data-slot="activity-item" className="group/activity relative flex items-start gap-3 pb-5 last:pb-0">',
  ],
])

patch('node_modules/pagescms/src/components/content-entry-editor.tsx', [
  [
    '    currentLabel: _t({ message: `Editing "${entryTitle}"` }),',
    '    currentLabel: entryTitle,',
  ],
])

patch('node_modules/pagescms/src/routes/__root.tsx', [
  [
    '<Toaster position="bottom-right" />',
    '<Toaster position="top-right" />',
  ],
])

// 路由切换不再整页做 View Transition：移动端截图整页再合成会明显拖慢导航。
// 仅在主题切换时用 startViewTransition 做一个从开关扩散到全屏的圆形揭示。
patch('node_modules/pagescms/src/router.tsx', [
  [
    "    defaultPreload: 'intent',\n    defaultPreloadStaleTime: 0,",
    "    defaultPreload: 'intent',\n    defaultPreloadStaleTime: 5000,",
  ],
])
removeSnippet(
  'node_modules/pagescms/src/router.tsx',
  '\n    defaultViewTransition: true,',
)

patch('node_modules/pagescms/src/styles.css', [
  [
    `@media (max-width: 600px) {
  .toaster[data-sonner-toaster] {`,
    `@media (max-width: 600px) {
  .toaster[data-sonner-toaster][data-y-position='top'] {
    top: max(0.75rem, env(safe-area-inset-top));
  }

  .toaster[data-sonner-toaster] {`,
  ],
])

patchUpgrade('node_modules/pagescms/src/server/auth/index.ts', [
  [
    `    secret: configuration.secret,\n    session: {`,
    `    secret: configuration.secret,\n    emailAndPassword: {\n      enabled: true,\n      disableSignUp: true,\n    },\n    session: {`,
    `    secret: configuration.secret,\n    emailAndPassword: {\n      enabled: true,\n      disableSignUp: false,\n    },\n    session: {`,
  ],
])

patch('node_modules/pagescms/src/server/auth/index.ts', [
  [
    `      accountLinking: {\n        enabled: true,\n        trustedProviders: [],`,
    `      accountLinking: {\n        enabled: true,\n        allowDifferentEmails: true,\n        trustedProviders: [],`,
  ],
  [
    `        if (source.method === 'oauth' && user.emailVerified !== true) {`,
    `        if (\n          source.method === 'oauth' &&\n          source.action !== 'link-account' &&\n          user.emailVerified !== true\n        ) {`,
  ],
  [
    `        if (\n          source.method === 'oauth' &&\n          (!user.email || !(await emailCanSignIn(database, user.email)))\n        )`,
    `        if (\n          source.method === 'oauth' &&\n          source.action !== 'link-account' &&\n          (!user.email || !(await emailCanSignIn(database, user.email)))\n        )`,
  ],
])

patch('node_modules/pagescms/src/server/auth/sign-in-allowlist.ts', [
  [
    `export async function emailCanSignIn(database: Database, email: string) {\n  const rules = await all<AllowlistRule>(`,
    `export async function emailCanSignIn(database: Database, email: string) {\n  if (email.toLowerCase().endsWith('@users.gravlens.local')) return true\n  const rules = await all<AllowlistRule>(`,
  ],
])

patch('node_modules/pagescms/src/server/services/authentication-state.ts', [
  [
    `    profileCompleted: Boolean(session?.user.onboardingCompletedAt),`,
    `    profileCompleted:\n      Boolean(session?.user.onboardingCompletedAt) ||\n      Boolean(session?.user.email?.endsWith('@users.gravlens.local')),`,
  ],
])

patch('node_modules/pagescms/src/server/routes/account.ts', [
  [
    `import { sameOriginRequest } from '#/server/csrf'`,
    `import { sameOriginRequest } from '#/server/csrf'\nimport { first } from '#/server/db/sql'`,
  ],
  [
    `\nexport default router`,
    `

router.get('/api/account/password-state', async (context) => {
  const services = context.env.getServices()
  const session = await services.getSession()
  if (!session?.user)
    return Response.json({ message: '请先登录' }, { status: 401 })
  const account = await first<{ hasPassword: number }>(
    services.database,
    "SELECT EXISTS(SELECT 1 FROM account WHERE user_id = ? AND provider_id = 'credential' AND password IS NOT NULL) AS hasPassword",
    [session.user.id],
  )
  return Response.json(
    { hasPassword: Boolean(account?.hasPassword) },
    { headers: { 'cache-control': 'no-store' } },
  )
})

router.post('/api/account/password', async (context) => {
  if (!sameOriginRequest(context.req.raw, context.env.publicBaseUrl))
    return Response.json({ code: 'forbidden' }, { status: 403 })
  const services = context.env.getServices()
  const session = await services.getSession()
  if (!session?.user)
    return Response.json({ message: '请先登录' }, { status: 401 })
  let body: unknown
  try {
    body = await readRequestJson(context.req.raw)
  } catch (error) {
    if (error instanceof RequestTooLarge) throw error
    return Response.json({ message: '请求格式不正确' }, { status: 400 })
  }
  const input = (body ?? {}) as {
    currentPassword?: unknown
    newPassword?: unknown
    confirmPassword?: unknown
  }
  const currentPassword =
    typeof input.currentPassword === 'string' ? input.currentPassword : ''
  const newPassword =
    typeof input.newPassword === 'string' ? input.newPassword : ''
  const confirmPassword =
    typeof input.confirmPassword === 'string' ? input.confirmPassword : ''
  if (newPassword.length < 8)
    return Response.json({ message: '新密码至少 8 位' }, { status: 400 })
  if (newPassword.length > 128)
    return Response.json({ message: '新密码不能超过 128 位' }, { status: 400 })
  if (newPassword !== confirmPassword)
    return Response.json({ message: '两次输入的密码不一致' }, { status: 400 })
  const existing = await first<{ id: string; password: string | null }>(
    services.database,
    "SELECT id, password FROM account WHERE user_id = ? AND provider_id = 'credential' LIMIT 1",
    [session.user.id],
  )
  const authContext = await services.auth.$context
  if (existing?.password) {
    if (!currentPassword)
      return Response.json({ message: '请输入当前密码' }, { status: 400 })
    const valid = await authContext.password.verify({
      hash: existing.password,
      password: currentPassword,
    })
    if (!valid)
      return Response.json({ message: '当前密码不正确' }, { status: 400 })
    const password = await authContext.password.hash(newPassword)
    await authContext.internalAdapter.updateAccount(existing.id, { password })
  } else {
    const password = await authContext.password.hash(newPassword)
    await authContext.internalAdapter.linkAccount({
      userId: session.user.id,
      providerId: 'credential',
      accountId: session.user.id,
      password,
    })
  }
  return Response.json(
    { success: true },
    { headers: { 'cache-control': 'no-store' } },
  )
})

export default router`,
  ],
])

patch('node_modules/pagescms/src/routes/sign-in.tsx', [
  [
    "  const callbackUrl = getSafeRedirect(search.redirect)",
    "  const callbackUrl = getSafeRedirect(search.redirect || '/')",
  ],
])

patch('node_modules/pagescms/src/routes/index.tsx', [
  [
    `    checkConfirmedProfile(auth, location.href)\n    // Overlap the first read with route rendering, after both account checks.`,
    `    checkConfirmedProfile(auth, location.href)\n    const defaultRepositoryResponse = await fetch(\n      '/api/account/default-repository',\n      { headers: { accept: 'application/json' }, cache: 'no-store' },\n    ).catch(() => null)\n    const defaultRepository = defaultRepositoryResponse?.ok\n      ? ((await defaultRepositoryResponse.json().catch(() => null)) as {\n          defaultRepository?: { owner?: unknown; repo?: unknown } | null\n        } | null)\n      : null\n    const savedRepository = defaultRepository?.defaultRepository\n    if (\n      savedRepository &&\n      typeof savedRepository.owner === 'string' &&\n      typeof savedRepository.repo === 'string' &&\n      savedRepository.owner &&\n      savedRepository.repo\n    ) {\n      throw redirect({\n        href: \`/github/\${encodeURIComponent(savedRepository.owner)}/\${encodeURIComponent(savedRepository.repo)}\`,\n        replace: true,\n      })\n    }\n    // Overlap the first read with route rendering, after both account checks.`,
  ],
])

patchUpgrade('node_modules/pagescms/src/components/repository-shell.tsx', [
  [
    `            <RepositorySwitcher\n              account={user.id}\n              branch={branch}\n              branches={branches}\n              defaultBranch={defaultBranch}\n              owner={owner}\n              repo={repo}\n            />`,
    `            <SidebarMenuButton\n              className="pointer-events-none cursor-default"\n              size="lg"\n              type="button"\n            >\n              <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">\n                <span className="truncate font-medium">银盐简记</span>\n                <span className="truncate text-xs text-muted-foreground">\n                  astro-source / main\n                </span>\n              </div>\n            </SidebarMenuButton>`,
    `            <SidebarMenuButton\n              className="pointer-events-none cursor-default"\n              size="lg"\n              type="button"\n            >\n              <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">\n                <span className="truncate font-medium">银盐日记</span>\n                <span className="truncate text-xs text-muted-foreground">\n                  astro-source / main\n                </span>\n              </div>\n            </SidebarMenuButton>`,
  ],
  [
    "import { AboutDialog } from '#/features/dashboard/about-dialog'",
    "import { AboutDialog } from '#/features/dashboard/about-dialog'\nimport { ThemeToggle } from '#/components/theme-toggle'",
    "import { AboutDialog } from '#/features/dashboard/about-dialog'\nimport { ThemeToggle } from '#/components/theme-toggle'\nimport { Button } from '#/components/ui/button'",
  ],
  [
    `        <div className="flex items-center justify-between gap-2">\n          <AccountMenu isAdmin={isAdmin} user={user} align="start" side="top" />\n          <AboutDialog />\n        </div>`,
    `        <div className="flex items-center justify-between gap-2">\n          <AccountMenu isAdmin={isAdmin} user={user} align="start" side="top" />\n          <div className="flex items-center gap-1">\n            <ThemeToggle />\n            <AboutDialog />\n          </div>\n        </div>`,
    `        <div className="flex items-center justify-between gap-2">\n          <div className="flex items-center gap-1">\n            <AccountMenu isAdmin={isAdmin} user={user} align="start" side="top" />\n            <Button asChild size="icon-sm" variant="ghost">\n              <Link\n                aria-label="账号设置"\n                params={{ owner, repo, branch }}\n                to="/github/$owner/$repo/$branch/settings"\n              >\n                <HugeiconsIcon icon={Settings} aria-hidden="true" />\n              </Link>\n            </Button>\n          </div>\n          <div className="flex items-center gap-1">\n            <ThemeToggle />\n            <AboutDialog />\n          </div>\n        </div>`,
  ],
])

patch('node_modules/pagescms/src/components/settings-layout.tsx', [
  [
    `import { AccountMenu } from '#/features/account/account-menu'`,
    `import { AccountMenu } from '#/features/account/account-menu'\nimport { Button } from '#/components/ui/button'\nimport { ThemeToggle } from '#/components/theme-toggle'`,
  ],
  [
    `          <div className="flex items-center justify-between gap-2">\n            {user ? (\n              <AccountMenu\n                user={user}\n                isAdmin={isAdmin}\n                align="start"\n                side="top"\n              />\n            ) : (\n              <div className="flex size-7 items-center justify-center">\n                <Skeleton className="size-6 rounded-full" />\n              </div>\n            )}\n            <AboutDialog />\n          </div>`,
    `          <div className="flex items-center justify-between gap-2">\n            <div className="flex items-center gap-1">\n              {user ? (\n                <AccountMenu\n                  user={user}\n                  isAdmin={isAdmin}\n                  align="start"\n                  side="top"\n                />\n              ) : (\n                <div className="flex size-7 items-center justify-center">\n                  <Skeleton className="size-6 rounded-full" />\n                </div>\n              )}\n              <Button asChild size="icon-sm" variant="ghost">\n                <Link aria-label="账号设置" to="/settings">\n                  <HugeiconsIcon icon={Settings02Icon} aria-hidden="true" />\n                </Link>\n              </Button>\n            </div>\n            <div className="flex items-center gap-1">\n              <ThemeToggle />\n              <AboutDialog />\n            </div>\n          </div>`,
  ],
])

patch('node_modules/pagescms/src/features/admin/configuration-page.tsx', [
  [
    `import {
  RepositoryPageHeader,
  RepositoryPageTitle,
} from '#/components/repository-page-header'`,
    `import {
  RepositoryPageHeader,
  RepositoryPageTitle,
} from '#/components/repository-page-header'\nimport { Button } from '#/components/ui/button'\nimport { GravlensConfigurationOverview } from './gravlens-configuration-overview'`,
  ],
  [
    `  const [generating, setGenerating] = useState(false)`,
    `  const [generating, setGenerating] = useState(false)\n  const [showAdvanced, setShowAdvanced] = useState(false)`,
  ],
  [
    `  const controls = (\n    <>`,
    `  const controls = showAdvanced ? (\n    <>`,
  ],
  [
    `      </ButtonGroup>\n    </>\n  )`,
    `      </ButtonGroup>\n    </>\n  ) : null`,
  ],
  [
    `          <RepositoryPageTitle>\n            <UiTrans>Configuration</UiTrans>\n          </RepositoryPageTitle>`,
    `          <RepositoryPageTitle>博客配置</RepositoryPageTitle>`,
  ],
  [
    `          <Suspense fallback={setup}>\n            <ConfigurationContribution\n              owner={owner}\n              repo={repo}\n              branch={branch}\n              repoId={repoId}\n              source={source}\n              disabled={saving}\n              onChange={setSource}\n              onBusyChange={setGenerating}\n              onMenuActionChange={setMenuAction}\n              setup={setup}\n              renderSetup={renderSetup}\n              renderActions={(content) =>\n                actionsTarget ? createPortal(content, actionsTarget) : null\n              }\n            />\n          </Suspense>\n          <CodeEditor\n            placeholder={_t({\n              message:\n                'media: media\\ncontent:\\n  - name: posts\\n    type: collection\\n    path: content/posts',\n            })}\n            readOnly={generating}\n            format="yaml"\n            extraExtension={configurationCompletion}\n            diagnostics={diagnostics}\n            label={_t({ message: 'Configuration' })}\n            value={source}\n            className="pc-config-editor rounded-xl bg-card [&_.cm-editor]:px-4! [&_.cm-editor]:py-3! [&_.cm-line]:px-0!"\n            onChange={setSource}\n          />`,
    `          {showAdvanced ? (\n            <div className="space-y-3">\n              <div className="flex flex-wrap items-center justify-between gap-2">\n                <Button\n                  onClick={() => setShowAdvanced(false)}\n                  size="sm"\n                  type="button"\n                  variant="outline"\n                >\n                  返回简单视图\n                </Button>\n                <p className="text-sm text-muted-foreground">高级 YAML 配置</p>\n              </div>\n              <Suspense fallback={setup}>\n                <ConfigurationContribution\n                  owner={owner}\n                  repo={repo}\n                  branch={branch}\n                  repoId={repoId}\n                  source={source}\n                  disabled={saving}\n                  onChange={setSource}\n                  onBusyChange={setGenerating}\n                  onMenuActionChange={setMenuAction}\n                  setup={setup}\n                  renderSetup={renderSetup}\n                  renderActions={(content) =>\n                    actionsTarget ? createPortal(content, actionsTarget) : null\n                  }\n                />\n              </Suspense>\n              <CodeEditor\n                placeholder={_t({\n                  message:\n                    'media: media\\ncontent:\\n  - name: posts\\n    type: collection\\n    path: content/posts',\n                })}\n                readOnly={generating}\n                format="yaml"\n                extraExtension={configurationCompletion}\n                diagnostics={diagnostics}\n                label={_t({ message: 'Configuration' })}\n                value={source}\n                className="pc-config-editor rounded-xl bg-card [&_.cm-editor]:px-4! [&_.cm-editor]:py-3! [&_.cm-line]:px-0!"\n                onChange={setSource}\n              />\n            </div>\n          ) : (\n            <GravlensConfigurationOverview\n              branch={branch}\n              onOpenAdvanced={() => setShowAdvanced(true)}\n              owner={owner}\n              repo={repo}\n              source={source}\n            />\n          )}`,
  ],
])

patch('node_modules/pagescms/index.html', [
  [
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
  ],
])
{
  const indexPath = 'node_modules/pagescms/index.html'
  const beforeIcon = readFileSync(indexPath, 'utf8')
  if (beforeIcon.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />')) {
    writeFileSync(
      indexPath,
      beforeIcon.replace(
        '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
        '<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2" />\n    <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />',
      ),
    )
  }
}

let indexHtml = readFileSync('node_modules/pagescms/index.html', 'utf8')
if (indexHtml.includes('/caret.js')) {
  indexHtml = indexHtml.replace(/\s*<script src="\/caret\.js" defer><\/script>/g, '')
  writeFileSync('node_modules/pagescms/index.html', indexHtml)
}
const indexWithCaret = readFileSync('node_modules/pagescms/index.html', 'utf8')
if (!indexWithCaret.includes('src="/enter.js"')) {
  writeFileSync(
    'node_modules/pagescms/index.html',
    indexWithCaret.replace('</head>', '    <script src="/enter.js" defer></script>\n  </head>'),
  )
}
const indexWithEnter = readFileSync('node_modules/pagescms/index.html', 'utf8')
if (!indexWithEnter.includes('src="/win11-loading.js"')) {
  writeFileSync(
    'node_modules/pagescms/index.html',
    indexWithEnter.replace('</head>', '    <script src="/win11-loading.js" defer></script>\n  </head>'),
  )
}
copyFileSync(new URL('./win11-loading.js', import.meta.url), 'node_modules/pagescms/public/win11-loading.js')
copyFileSync(new URL('./favicon.svg', import.meta.url), 'node_modules/pagescms/public/favicon.svg')
copyFileSync(new URL('./favicon.svg', import.meta.url), 'node_modules/pagescms/public/icon-gravlens.svg')
copyFileSync(new URL('./favicon.ico', import.meta.url), 'node_modules/pagescms/public/favicon.ico')
copyFileSync(new URL('./code-mirror-field.tsx', import.meta.url), 'node_modules/pagescms/src/components/code-mirror-field.tsx')
copyFileSync(new URL('./gravlens-date-picker.tsx', import.meta.url), 'node_modules/pagescms/src/components/gravlens-date-picker.tsx')
copyFileSync(new URL('./shadcn-datetime-picker.tsx', import.meta.url), 'node_modules/pagescms/src/components/shadcn-datetime-picker.tsx')
copyFileSync(new URL('./content-icon.tsx', import.meta.url), 'node_modules/pagescms/src/components/content-icon.tsx')
copyFileSync(new URL('./content-icon-loader.ts', import.meta.url), 'node_modules/pagescms/src/lib/content-icon-loader.ts')
copyFileSync(new URL('./codemirror-catppuccin.ts', import.meta.url), 'node_modules/pagescms/src/components/codemirror-catppuccin.ts')
copyFileSync(new URL('./code-editor.tsx', import.meta.url), 'node_modules/pagescms/src/components/code-editor.tsx')
copyFileSync(new URL('./code-editor-language.ts', import.meta.url), 'node_modules/pagescms/src/components/code-editor-language.ts')
copyFileSync(new URL('./gravlens-password-settings.tsx', import.meta.url), 'node_modules/pagescms/src/features/settings/gravlens-password-settings.tsx')
copyFileSync(new URL('./gravlens-default-repository-settings.tsx', import.meta.url), 'node_modules/pagescms/src/features/settings/gravlens-default-repository-settings.tsx')
copyFileSync(new URL('./gravlens-settings-center.tsx', import.meta.url), 'node_modules/pagescms/src/features/settings/gravlens-settings-center.tsx')
copyFileSync(new URL('./gravlens-repo-settings-route.tsx', import.meta.url), 'node_modules/pagescms/src/routes/github.$owner.$repo.$branch.settings.tsx')
copyFileSync(new URL('./gravlens-repo-settings-splat-route.tsx', import.meta.url), 'node_modules/pagescms/src/routes/github.$owner.$repo.$branch.settings.$.tsx')
copyFileSync(new URL('./gravlens-configuration-overview.tsx', import.meta.url), 'node_modules/pagescms/src/features/admin/gravlens-configuration-overview.tsx')
copyFileSync(new URL('./enter.js', import.meta.url), 'node_modules/pagescms/public/enter.js')

// 原生 Select 默认按选中项对齐，打开时容易在触发器和选中项之间跳一下；统一改成贴着触发器展开。
patch('node_modules/pagescms/src/components/ui/select.tsx', [
  [
    "function SelectContent({\n  className,\n  children,\n  position = 'item-aligned',\n  align = 'center',",
    "function SelectContent({\n  className,\n  children,\n  position = 'popper',\n  align = 'start',",
  ],
])

// 自定义日期选择器：替换原生 date/datetime-local 输入框，保持现有日期序列化逻辑。
patch('node_modules/pagescms/src/features/editor/fields/core-field-renderers.tsx', [
  [
    "import { CodeMirrorInput, CodeMirrorTextarea } from '#/components/code-mirror-field'",
    "import { CodeMirrorInput, CodeMirrorTextarea } from '#/components/code-mirror-field'\nimport { GravlensDatePicker } from '#/components/gravlens-date-picker'",
  ],
  [
    `      <Input
        aria-invalid={invalid || undefined}
        aria-describedby={
          [errorId, hasInfo ? infoId : undefined].filter(Boolean).join(' ') ||
          undefined
        }
        disabled={disabled && field.readonly !== true}
        readOnly={field.readonly === true}
        id={id}
        max={typeof settings.max === 'string' ? settings.max : undefined}
        min={typeof settings.min === 'string' ? settings.min : undefined}
        step={
          typeof settings.step === 'number' || settings.step === 'any'
            ? settings.step
            : local.length > 16
              ? 'any'
              : undefined
        }
        required={required}
        type={raw ? 'text' : settings.time === true ? 'datetime-local' : 'date'}
        value={raw ? value : local.slice(0, 23)}
        onChange={(event) =>
          onChange(
            raw
              ? event.target.value
              : editDate(event.target.value, field, offset, value),
          )
        }
      />`,
    `      {raw ? (
        <Input
          aria-invalid={invalid || undefined}
          aria-describedby={
            [errorId, hasInfo ? infoId : undefined].filter(Boolean).join(' ') ||
            undefined
          }
          disabled={disabled && field.readonly !== true}
          readOnly={field.readonly === true}
          id={id}
          required={required}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <GravlensDatePicker
          describedBy={
            [errorId, hasInfo ? infoId : undefined].filter(Boolean).join(' ') ||
            undefined
          }
          disabled={disabled && field.readonly !== true}
          id={id}
          invalid={Boolean(invalid)}
          max={typeof settings.max === 'string' ? settings.max : undefined}
          min={typeof settings.min === 'string' ? settings.min : undefined}
          onChange={(next) => onChange(editDate(next, field, offset, value))}
          readOnly={field.readonly === true}
          required={required}
          time={settings.time === true}
          value={local.slice(0, 23)}
        />
      )}`,
  ],
])

// 已有条目缺少日期时也自动补上今天的日期，不再留空等用户手选。
removeSnippet(
  'node_modules/pagescms/src/lib/field-values.ts',
  "    if (existing && candidate.type === 'date') continue\n",
)

patch('node_modules/pagescms/src/components/repository-page-header.tsx', [
  [
    `      data-slot="repository-page-header"
    >`,
    `      data-scrolled={scrolled ? 'true' : 'false'}
      data-slot="repository-page-header"
    >`,
  ],
])

patch('node_modules/pagescms/src/features/drafts/draft-save-button.tsx', [
  [
    `  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])`,
    `  useEffect(() => {
    if (!open) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [open])`,
  ],
])

writeFileSync(
  'node_modules/pagescms/src/components/theme-toggle.tsx',
  readFileSync(new URL('./theme-toggle.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/components/obsidian-editor.tsx',
  readFileSync(new URL('./obsidian-editor.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/components/obsidian-code-languages.ts',
  readFileSync(new URL('./obsidian-code-languages.ts', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/hooks/use-page-scrolled.ts',
  readFileSync(new URL('./use-page-scrolled.ts', import.meta.url), 'utf8'),
)

function ensureRichTextEditors() {
  const file = 'node_modules/pagescms/src/components/rich-text-field.tsx'
  let source = readFileSync(file, 'utf8')

  // 全新安装的 Pages CMS 还没有 Obsidian 编辑器分支，先按原补丁接入。
  if (!source.includes("format === 'markdown' ? (")) {
    const replacements = [
      [
        "import { Editor } from '#/components/ui/editor'",
        "import { Editor } from '#/components/ui/editor'\nimport { ObsidianEditor } from '#/components/obsidian-editor'",
      ],
      [
        `        {mode === 'editor' ? (\n          <Editor\n            clipboard={clipboard}`,
        `        {mode === 'editor' ? (\n          format === 'markdown' ? (\n            <ObsidianEditor\n              ariaLabel={label}\n              disabled={disabled}\n              editorId={id}\n              resolveImage={(imageSource) => {\n                if (!mediaContext) return imageSource\n                const rewritten = richTextValueForEditor(\n                  \`![image](\${imageSource})\`,\n                  media,\n                  mediaContext,\n                  syntax,\n                )\n                const match = /^!\\[image\\]\\((.*)\\)$/.exec(rewritten)\n                return match ? match[1] : imageSource\n              }}\n              value={source}\n              onChange={(nextValue) =>\n                onChange(typeof nextValue === 'string' ? nextValue : '')\n              }\n            />\n          ) : (\n          <Editor\n            clipboard={clipboard}`,
      ],
      [
        `            onUploadImages={\n              mediaContext && canUseImages ? uploadImages : undefined\n            }\n          />\n        ) : (\n          <Textarea`,
        `            onUploadImages={\n              mediaContext && canUseImages ? uploadImages : undefined\n            }\n          />\n          )\n        ) : (\n          <Textarea`,
      ],
    ]
    for (const [from, to] of replacements) {
      if (!source.includes(from)) {
        throw new Error(`Patch target not found in rich-text-field.tsx: ${from}`)
      }
      source = source.replace(from, to)
    }
  }

  // 两个编辑器都改成按需加载：markdown 不加载 TipTap，富文本也不加载 CodeMirror。
  const reactImport = "import { useEffect, useMemo, useRef, useState } from 'react'"
  const lazyReactImport =
    "import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'"
  if (!source.includes(lazyReactImport) && source.includes(reactImport)) {
    source = source.replace(reactImport, lazyReactImport)
  }
  source = source.replace(
    "import { ObsidianEditor } from '#/components/obsidian-editor'\n",
    '',
  )
  source = source.replace(
    "import { Editor } from '#/components/ui/editor'\n",
    '',
  )

  if (!source.includes('const ObsidianEditor = lazy(')) {
    const anchor = 'function fieldOptions(field: JsonObject) {'
    const prelude = `const ObsidianEditor = lazy(() =>\n  import('#/components/obsidian-editor').then((module) => ({\n    default: module.ObsidianEditor,\n  })),\n)\nconst Editor = lazy(() =>\n  import('#/components/ui/editor').then((module) => ({\n    default: module.Editor,\n  })),\n)\nconst editorFallback = (\n  <div className="obsidian-editor-wrap obsidian-editor-loading" aria-busy="true">\n    正在加载编辑器…\n  </div>\n)\n\n`
    if (!source.includes(anchor)) {
      throw new Error('Patch target not found in rich-text-field.tsx: fieldOptions')
    }
    source = source.replace(anchor, prelude + anchor)
  }

  if (!source.includes('const SourceEditor = lazy(')) {
    const fallbackAnchor = 'const editorFallback = ('
    const sourcePrelude = `const SourceEditor = lazy(() =>\n  import('#/components/code-editor').then((module) => ({\n    default: module.CodeEditor,\n  })),\n)\n`
    if (!source.includes(fallbackAnchor)) {
      throw new Error('Patch target not found in rich-text-field.tsx: editorFallback')
    }
    source = source.replace(fallbackAnchor, sourcePrelude + fallbackAnchor)
  }

  if (!source.includes('<Suspense fallback={editorFallback}>')) {
    const wraps = [
      [
        `          format === 'markdown' ? (\n            <ObsidianEditor\n`,
        `          format === 'markdown' ? (\n            <Suspense fallback={editorFallback}>\n            <ObsidianEditor\n`,
      ],
      [
        `              onChange={(nextValue) =>\n                onChange(typeof nextValue === 'string' ? nextValue : '')\n              }\n            />\n          ) : (\n          <Editor\n`,
        `              onChange={(nextValue) =>\n                onChange(typeof nextValue === 'string' ? nextValue : '')\n              }\n            />\n            </Suspense>\n          ) : (\n          <Suspense fallback={editorFallback}>\n          <Editor\n`,
      ],
      [
        `            onUploadImages={\n              mediaContext && canUseImages ? uploadImages : undefined\n            }\n          />\n          )\n        ) : (\n          <Textarea`,
        `            onUploadImages={\n              mediaContext && canUseImages ? uploadImages : undefined\n            }\n          />\n          </Suspense>\n          )\n        ) : (\n          <Textarea`,
      ],
    ]
    for (const [from, to] of wraps) {
      if (!source.includes(from)) {
        throw new Error(`Patch target not found in rich-text-field.tsx: ${from.slice(0, 50)}`)
      }
      source = source.replace(from, to)
    }
  }

  if (!source.includes('<SourceEditor')) {
    const textareaBranch = `        ) : (
          <Textarea
            aria-label={_t({ message: \`\${label} source\` })}
            className="min-h-32 font-mono"
            disabled={disabled}
            id={id}
            spellCheck={false}
            value={source}
            onChange={(event) => onChange(event.target.value)}
          />
        )}`
    const sourceBranch = `        ) : (
          <Suspense fallback={editorFallback}>
            <SourceEditor
              className="rich-text-source-editor"
              disabled={disabled}
              format="markdown"
              id={id}
              label={\`\${label} source\`}
              onChange={onChange}
              value={source}
            />
          </Suspense>
        )}`
    if (!source.includes(textareaBranch)) {
      throw new Error('Patch target not found in rich-text-field.tsx: source textarea')
    }
    source = source.replace(textareaBranch, sourceBranch)
  }
  if (!source.includes('<Textarea')) {
    source = source.replace(
      "import { Textarea } from '#/components/ui/textarea'\n",
      '',
    )
  }

  writeFileSync(file, source)
}

ensureRichTextEditors()

writeFileSync(
  'node_modules/pagescms/src/features/repository/writing-heatmap.tsx',
  readFileSync(new URL('./writing-heatmap.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/features/repository/overview.tsx',
  readFileSync(new URL('./overview.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/features/collections/collection-intro.tsx',
  readFileSync(new URL('./collection-intro.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/components/editor-layout.tsx',
  readFileSync(new URL('./editor-layout.tsx', import.meta.url), 'utf8'),
)

writeFileSync(
  'node_modules/pagescms/src/features/editor/entry-page-header.tsx',
  readFileSync(new URL('./entry-page-header.tsx', import.meta.url), 'utf8'),
)

patchAll('node_modules/pagescms/src/components/content-entry-editor.tsx', [
  [
    "  const { t: _t } = useUiMessages()\n\n  const queryClient = useQueryClient()\n  const commitMessage = useCommitMessage(initial.allowCustomMessage)",
    "  const { t: _t } = useUiMessages()\n\n  const router = useRouter()\n  const queryClient = useQueryClient()\n  const commitMessage = useCommitMessage(initial.allowCustomMessage)",
  ],
  [
    "      if (rename.changed && !dirty) {\n        await rename.rename(rename.filename)\n        return\n      }",
    "      if (rename.changed && !dirty) {\n        await rename.rename(rename.filename)\n        await router.navigate({ href: afterDeleteHref, replace: true })\n        return\n      }",
  ],
])

patch('node_modules/pagescms/src/components/content-entry-editor.tsx', [
  [
    "        await session.acknowledge(\n          submitted,\n          result.entry?.source ?? submitted,\n          result.sha,\n        )\n        if (isActiveAccount()) refreshContent(queryClient, coordinates)\n      },",
    "        await session.acknowledge(\n          submitted,\n          result.entry?.source ?? submitted,\n          result.sha,\n        )\n        if (isActiveAccount()) {\n          refreshContent(queryClient, coordinates)\n          await router.navigate({ href: afterDeleteHref, replace: true })\n        }\n      },",
  ],
  [
    "        await session.acknowledge(\n          submitted,\n          result.entry && result.entry.mode !== 'raw'\n            ? result.entry.content\n            : submitted,\n          result.sha,\n        )\n        if (isActiveAccount()) refreshContent(queryClient, coordinates)\n      },",
    "        await session.acknowledge(\n          submitted,\n          result.entry && result.entry.mode !== 'raw'\n            ? result.entry.content\n            : submitted,\n          result.sha,\n        )\n        if (isActiveAccount()) {\n          refreshContent(queryClient, coordinates)\n          await router.navigate({ href: afterDeleteHref, replace: true })\n        }\n      },",
  ],
  [
    "    <EntryPageHeader\n      collectionHref={collectionHref}\n      locale={activeLocale ?? initial.locale ?? undefined}\n      segments={segments}",
    "    <EntryPageHeader\n      backHref={\n        collectionHref ??\n        '/github/' +\n          encodeURIComponent(coordinates.owner) +\n          '/' +\n          encodeURIComponent(coordinates.repo) +\n          '/' +\n          encodeURIComponent(coordinates.branch)\n      }\n      collectionHref={collectionHref}\n      dirty={dirty}\n      locale={activeLocale ?? initial.locale ?? undefined}\n      onSave={onSave}\n      saving={saving}\n      segments={segments}",
  ],
])

patch('node_modules/pagescms/src/components/collection-entry-creator.tsx', [
  [
    "      <EntryPageHeader\n        collectionHref={collectionHref}\n        locale={locale || undefined}\n        segments={breadcrumb}\n        status={<DraftBadge draft={draft} busy={saving} />}",
    "      <EntryPageHeader\n        backHref={\n          collectionHref +\n          (locale ? '?locale=' + encodeURIComponent(locale) : '')\n        }\n        collectionHref={collectionHref}\n        dirty={draft.dirty}\n        locale={locale || undefined}\n        onSave={() => void createEntry()}\n        saving={saving}\n        segments={breadcrumb}\n        status={<DraftBadge draft={draft} busy={saving} />}",
  ],
  [
    "          if (isActiveAccount() && router.state.location.href === origin)\n            await router.navigate({\n              href: result.entry\n                ? `${collectionHref}/entry/${result.path.split('/').map(encodeURIComponent).join('/')}${locale ? '?locale=' + encodeURIComponent(locale) : ''}`\n                : collectionHref,\n            })",
    "          if (isActiveAccount() && router.state.location.href === origin)\n            await router.navigate({\n              href:\n                collectionHref +\n                (locale ? '?locale=' + encodeURIComponent(locale) : ''),\n            })",
  ],
  [
    "            <Button\n              aria-label={_t({ message: 'Cancel' })}\n              className=\"max-md:size-8 max-md:p-0\"\n              type=\"button\"\n              variant=\"outline\"",
    "            <Button\n              aria-label={_t({ message: 'Cancel' })}\n              className=\"hidden md:inline-flex\"\n              type=\"button\"\n              variant=\"outline\"",
  ],
])

patch('node_modules/pagescms/src/features/collections/collection-header.tsx', [
  [
    'className="-mt-4 space-y-4 md:-mt-6 md:space-y-6"',
    'className="collection-page -mt-4 space-y-4 md:-mt-6 md:space-y-6"',
  ],
])

patch('node_modules/pagescms/src/features/collections/collection-page.tsx', [
  [
    "import { CollectionHeader, CollectionLayout } from './collection-header'",
    "import { CollectionHeader, CollectionLayout } from './collection-header'\nimport { CollectionIntro } from './collection-intro'",
  ],
  [
    '      <RepositoryContentTop />\n      <Dialog',
    '      <RepositoryContentTop />\n      <CollectionIntro\n        name={data.collection.name}\n        label={data.collection.label}\n        path={data.collection.path}\n        count={data.contents.length}\n      />\n      <Dialog',
  ],
])

patch('node_modules/pagescms/src/features/collections/collection-table.tsx', [
  [
    `                  <UiTrans>No results.</UiTrans>`,
    `                  {search ? (\n                    <UiTrans>No results.</UiTrans>\n                  ) : (\n                    <div className="collection-empty">\n                      <span className="collection-empty-icon" aria-hidden="true">\n                        <svg\n                          width="22"\n                          height="22"\n                          viewBox="0 0 24 24"\n                          fill="none"\n                          stroke="currentColor"\n                          strokeWidth="1.6"\n                          strokeLinecap="round"\n                          strokeLinejoin="round"\n                        >\n                          <path d="M7 3.5h6.5L18 8v12H7z" />\n                          <path d="M13.5 3.5V8H18M10 12.5h5M10 16h3.5" />\n                        </svg>\n                      </span>\n                      <p className="collection-empty-title">这里还没有内容</p>\n                      <p className="collection-empty-desc">从右上角的「新条目」开始吧。</p>\n                    </div>\n                  )}`,
  ],
])

patch('node_modules/pagescms/src/components/content-entry-editor.tsx', [
  [
    '<FieldGroup ref={validation.root}>',
    '<FieldGroup ref={validation.root} className="entry-fields">',
  ],
])

patch('node_modules/pagescms/src/components/collection-entry-creator.tsx', [
  [
    '<div className="mx-auto max-w-3xl space-y-5 p-4 md:p-6">',
    '<div className="entry-editor-page mx-auto max-w-5xl space-y-5 p-4 md:p-6">',
  ],
  [
    '<FieldGroup ref={validation.root}>',
    '<FieldGroup ref={validation.root} className="entry-fields">',
  ],
])

patch('node_modules/pagescms/src/features/admin/collaborators-page.tsx', [
  [
    `                {query\n                  ? _t({ message: 'No matching collaborators.' })\n                  : _t({ message: 'No collaborators yet.' })}`,
    `                {query ? (\n                  _t({ message: 'No matching collaborators.' })\n                ) : (\n                  <div className="admin-empty">\n                    <span className="admin-empty-icon" aria-hidden="true">\n                      <HugeiconsIcon icon={UserPlus} />\n                    </span>\n                    <p className="admin-empty-title">还没有协作者</p>\n                    <p className="admin-empty-desc">点右上角「邀请协作者」把成员加进来。</p>\n                  </div>\n                )}`,
  ],
])

patch('node_modules/pagescms/src/features/drafts/draft-save-button.tsx', [
  ["  label = 'Save',", "  label = '保存',"],
])

patch('node_modules/pagescms/src/features/admin/configuration-page.tsx', [
  [
    'className="rounded-xl bg-card [&_.cm-editor]:px-4!',
    'className="pc-config-editor rounded-xl bg-card [&_.cm-editor]:px-4!',
  ],
])

patch('node_modules/pagescms/src/features/media/media-page.tsx', [
  [
    'className="-m-4 flex min-h-svh flex-col md:-m-6"',
    'className="media-page -m-4 flex min-h-svh flex-col md:-m-6"',
  ],
])

patch('node_modules/pagescms/src/features/repository/overview-shortcuts.tsx', [
  [
    '<Card role="region" aria-label={_t({ message: \'Quick links\' })}>',
    '<Card role="region" aria-label={_t({ message: \'Quick links\' })} className="overview-quick-links">',
  ],
])

// 修正 zh-CN 机翻：编辑器里的 Source 指 Markdown 源码，不是“来源”
patch('node_modules/pagescms/src/locales/zh-CN/messages.po', [
  [
    '#: ../components/structured-content-field.tsx\nmsgid "Editor"\nmsgstr "编辑器"',
    '#: ../components/structured-content-field.tsx\nmsgid "Editor"\nmsgstr "编辑"',
  ],
  [
    '#: ../components/structured-content-field.tsx\nmsgid "Source"\nmsgstr "来源"',
    '#: ../components/structured-content-field.tsx\nmsgid "Source"\nmsgstr "源码"',
  ],
])

patchUpgrade('node_modules/pagescms/src/components/sign-in-form.tsx', [
  [
    "type PendingMethod = SocialProvider | 'email' | 'otp' | null",
    "type PendingMethod = SocialProvider | 'email' | 'otp' | 'password' | null",
    "type PendingMethod = SocialProvider | 'email' | 'otp' | 'password' | 'register' | null",
  ],
  [
    `  const [pending, setPending] = useState<PendingMethod>(null)\n  const [validationError, setValidationError] = useState<string>()\n  const busy = pending !== null`,
    `  const [pending, setPending] = useState<PendingMethod>(null)\n  const [validationError, setValidationError] = useState<string>()\n  const [loginName, setLoginName] = useState('')\n  const [password, setPassword] = useState('')\n  const [passwordError, setPasswordError] = useState<string>()\n  const busy = pending !== null`,
    `  const [pending, setPending] = useState<PendingMethod>(null)\n  const [validationError, setValidationError] = useState<string>()\n  const [loginName, setLoginName] = useState('')\n  const [password, setPassword] = useState('')\n  const [confirmPassword, setConfirmPassword] = useState('')\n  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')\n  const [passwordError, setPasswordError] = useState<string>()\n  const busy = pending !== null`,
  ],
  [
    `  async function signInWithProvider(provider: SocialProvider) {`,
    `  async function signInWithPassword() {\n    if (busy) return\n    if (!loginName || !password) {\n      setPasswordError('请输入账号和密码')\n      return\n    }\n    setPasswordError(undefined)\n    setPending('password')\n    const controller = new AbortController()\n    const timeout = window.setTimeout(() => controller.abort(), 15_000)\n    let redirecting = false\n    try {\n      const response = await fetch('/__login', {\n        method: 'POST',\n        headers: { 'content-type': 'application/json' },\n        body: JSON.stringify({ username: loginName, password }),\n        signal: controller.signal,\n      })\n      if (!response.ok) {\n        setPasswordError(\n          response.status === 401\n            ? '账号或密码不正确'\n            : '登录失败，请稍后再试',\n        )\n        return\n      }\n      redirecting = true\n      window.location.assign(callbackUrl)\n    } catch {\n      setPasswordError('网络异常，请稍后再试')\n    } finally {\n      window.clearTimeout(timeout)\n      if (!redirecting) setPending(null)\n    }\n  }\n\n  async function signInWithProvider(provider: SocialProvider) {`,
    `  async function signInWithPassword() {\n    if (busy) return\n    if (!loginName || !password) {\n      setPasswordError('请输入账号和密码')\n      return\n    }\n    setPasswordError(undefined)\n    setPending('password')\n    const controller = new AbortController()\n    const timeout = window.setTimeout(() => controller.abort(), 15_000)\n    let redirecting = false\n    try {\n      const response = await fetch('/__login', {\n        method: 'POST',\n        headers: { 'content-type': 'application/json' },\n        body: JSON.stringify({ username: loginName, password }),\n        signal: controller.signal,\n      })\n      if (!response.ok) {\n        setPasswordError(\n          response.status === 401\n            ? '账号或密码不正确'\n            : '登录失败，请稍后再试',\n        )\n        return\n      }\n      redirecting = true\n      window.location.assign(callbackUrl)\n    } catch {\n      setPasswordError('网络异常，请稍后再试')\n    } finally {\n      window.clearTimeout(timeout)\n      if (!redirecting) setPending(null)\n    }\n  }\n\n  async function registerWithPassword() {\n    if (busy) return\n    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/.test(loginName)) {\n      setPasswordError('账号需为 3-32 位字母、数字、_ . -')\n      return\n    }\n    if (password.length < 8) {\n      setPasswordError('密码至少 8 位')\n      return\n    }\n    if (password !== confirmPassword) {\n      setPasswordError('两次输入的密码不一致')\n      return\n    }\n    setPasswordError(undefined)\n    setPending('register')\n    const controller = new AbortController()\n    const timeout = window.setTimeout(() => controller.abort(), 15_000)\n    let redirecting = false\n    try {\n      const response = await fetch('/__register', {\n        method: 'POST',\n        headers: { 'content-type': 'application/json' },\n        body: JSON.stringify({\n          username: loginName,\n          password,\n          confirmPassword,\n        }),\n        signal: controller.signal,\n      })\n      if (!response.ok) {\n        let message = '注册失败，请稍后再试'\n        try {\n          const data = await response.json()\n          if (typeof data?.message === 'string' && data.message) message = data.message\n        } catch {}\n        setPasswordError(message)\n        return\n      }\n      redirecting = true\n      window.location.assign(callbackUrl)\n    } catch {\n      setPasswordError('网络异常，请稍后再试')\n    } finally {\n      window.clearTimeout(timeout)\n      if (!redirecting) setPending(null)\n    }\n  }\n\n  async function signInWithProvider(provider: SocialProvider) {`,
  ],
  [
    `      <header className="space-y-2 text-center">\n        <h1 className="text-lg font-medium tracking-tight">\n          <UiTrans>Sign in to Pages CMS</UiTrans>\n        </h1>\n      </header>\n\n      {methods.github || methods.google ? (`,
    `      <header className="space-y-2 text-center">\n        <h1 className="text-lg font-medium tracking-tight">登录 Gravlens CMS</h1>\n        <p className="text-sm text-muted-foreground">仅限本人使用</p>\n      </header>\n\n      <form\n        className="space-y-2"\n        onSubmit={(event) => {\n          event.preventDefault()\n          void signInWithPassword()\n        }}\n      >\n        <Field data-invalid={Boolean(passwordError)}>\n          <Input\n            aria-invalid={Boolean(passwordError)}\n            aria-label="账号"\n            autoCapitalize="none"\n            autoComplete="username"\n            autoCorrect="off"\n            disabled={busy}\n            name="username"\n            placeholder="账号"\n            required\n            spellCheck={false}\n            type="text"\n            value={loginName}\n            onChange={(event) => {\n              setLoginName(event.target.value)\n              setPasswordError(undefined)\n            }}\n          />\n        </Field>\n        <Field data-invalid={Boolean(passwordError)}>\n          <Input\n            aria-invalid={Boolean(passwordError)}\n            aria-label="密码"\n            autoComplete="current-password"\n            disabled={busy}\n            name="password"\n            placeholder="密码"\n            required\n            type="password"\n            value={password}\n            onChange={(event) => {\n              setPassword(event.target.value)\n              setPasswordError(undefined)\n            }}\n          />\n          <FieldError>{passwordError}</FieldError>\n        </Field>\n        <Button\n          aria-busy={pending === 'password'}\n          className="w-full"\n          disabled={busy}\n          type="submit"\n        >\n          登录\n          {pending === 'password' ? (\n            <Spinner data-icon="inline-end" aria-hidden="true" />\n          ) : null}\n        </Button>\n      </form>\n\n      {methods.github || methods.google ? (`,
    `      <header className="space-y-2 text-center">\n        <h1 className="text-lg font-medium tracking-tight">\n          {authMode === 'login' ? '登录 Gravlens CMS' : '注册 Gravlens CMS'}\n        </h1>\n        <p className="text-sm text-muted-foreground">\n          {authMode === 'login' ? '使用账号密码或 GitHub 登录' : '注册后自动登录'}\n        </p>\n      </header>\n\n      <form\n        className="space-y-2"\n        onSubmit={(event) => {\n          event.preventDefault()\n          if (authMode === 'login') void signInWithPassword()\n          else void registerWithPassword()\n        }}\n      >\n        <Field data-invalid={Boolean(passwordError)}>\n          <Input\n            aria-invalid={Boolean(passwordError)}\n            aria-label="账号"\n            autoCapitalize="none"\n            autoComplete="username"\n            autoCorrect="off"\n            disabled={busy}\n            name="username"\n            placeholder={authMode === 'login' ? '账号' : '账号（3-32 位字母、数字、_ . -）'}\n            required\n            spellCheck={false}\n            type="text"\n            value={loginName}\n            onChange={(event) => {\n              setLoginName(event.target.value)\n              setPasswordError(undefined)\n            }}\n          />\n        </Field>\n        <Field data-invalid={Boolean(passwordError)}>\n          <Input\n            aria-invalid={Boolean(passwordError)}\n            aria-label="密码"\n            autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}\n            disabled={busy}\n            name="password"\n            placeholder={authMode === 'login' ? '密码' : '密码（至少 8 位）'}\n            required\n            type="password"\n            value={password}\n            onChange={(event) => {\n              setPassword(event.target.value)\n              setPasswordError(undefined)\n            }}\n          />\n        </Field>\n        {authMode === 'register' ? (\n          <Field data-invalid={Boolean(passwordError)}>\n            <Input\n              aria-invalid={Boolean(passwordError)}\n              aria-label="确认密码"\n              autoComplete="new-password"\n              disabled={busy}\n              name="confirmPassword"\n              placeholder="确认密码"\n              required\n              type="password"\n              value={confirmPassword}\n              onChange={(event) => {\n                setConfirmPassword(event.target.value)\n                setPasswordError(undefined)\n              }}\n            />\n          </Field>\n        ) : null}\n        <Field data-invalid={Boolean(passwordError)}>\n          <FieldError>{passwordError}</FieldError>\n        </Field>\n        <Button\n          aria-busy={pending === 'password' || pending === 'register'}\n          className="w-full"\n          disabled={busy}\n          type="submit"\n        >\n          {authMode === 'login' ? '登录' : '注册并登录'}\n          {pending === 'password' || pending === 'register' ? (\n            <Spinner data-icon="inline-end" aria-hidden="true" />\n          ) : null}\n        </Button>\n      </form>\n\n      <div className="text-center text-sm text-muted-foreground">\n        <button\n          className="underline underline-offset-4 disabled:opacity-50"\n          disabled={busy}\n          onClick={() => {\n            setAuthMode(authMode === 'login' ? 'register' : 'login')\n            setPasswordError(undefined)\n            setConfirmPassword('')\n          }}\n          type="button"\n        >\n          {authMode === 'login' ? '还没有账号？注册' : '已有账号？返回登录'}\n        </button>\n      </div>\n\n      {methods.github || methods.google ? (`,
  ],
])

patch('node_modules/pagescms/src/components/sign-in-form.tsx', [
  [
    "      {(methods.github || methods.google) && methods.email ? (",
    "      {methods.github || methods.google ? (",
  ],
  [
    "      {!methods.github && !methods.google && !methods.email ? (",
    "      {!methods.github && !methods.google && !methods.email && false ? (",
  ],
])

patch('node_modules/pagescms/src/features/settings/settings-navigation.ts', [
  [
    `import Login01Icon from '@hugeicons/core-free-icons/Login01Icon'`,
    `import Login01Icon from '@hugeicons/core-free-icons/Login01Icon'\nimport LockPasswordIcon from '@hugeicons/core-free-icons/LockPasswordIcon'`,
  ],
  [
    `    id: 'security',\n    label: msg\`Sign-in methods\`,\n  },\n  {\n    icon: () =>\n      createElement(HugeiconsIcon, {\n        icon: PreferenceHorizontalIcon,`,
    `    id: 'security',\n    label: msg\`Sign-in methods\`,\n  },\n  {\n    icon: () =>\n      createElement(HugeiconsIcon, {\n        icon: LockPasswordIcon,\n        'aria-hidden': true,\n      }),\n    id: 'password',\n    label: '账号密码',\n  },\n  {\n    icon: () =>\n      createElement(HugeiconsIcon, {\n        icon: PreferenceHorizontalIcon,`,
  ],
])

patch('node_modules/pagescms/src/routes/settings.tsx', [
  [
    "import { UserSettings } from '#/features/settings/user-settings'",
    "import { GravlensStandaloneSettings } from '#/features/settings/gravlens-settings-center'\nimport { authenticationQueryOptions } from '#/client/queries/session'\nimport { readRecentRepositories } from '#/features/dashboard/recent-repositories'",
  ],
  [
    "      await requireConfirmedProfile(context.queryClient, location.href)\n      void context.queryClient.prefetchQuery(accountSettingsQueryOptions())",
    "      await requireConfirmedProfile(context.queryClient, location.href)\n      void context.queryClient.prefetchQuery(accountSettingsQueryOptions())\n      if (typeof window !== 'undefined') {\n        const auth = context.queryClient.getQueryData(\n          authenticationQueryOptions().queryKey,\n        )\n        const recent = auth?.user\n          ? readRecentRepositories(auth.user.id)[0]\n          : undefined\n        if (recent)\n          throw redirect({\n            href: `/github/${encodeURIComponent(recent.owner)}/${encodeURIComponent(recent.repo)}/${encodeURIComponent(recent.branch)}/settings`,\n            replace: true,\n          })\n      }",
  ],
  ["component: UserSettings,", "component: GravlensStandaloneSettings,"],
])

patch('node_modules/pagescms/src/features/settings/user-settings.tsx', [
  [
    `import { ContentEditingPreferences } from '#/features/account/content-editing-preferences'`,
    `import { ContentEditingPreferences } from '#/features/account/content-editing-preferences'\nimport { GravlensPasswordSettings } from './gravlens-password-settings'`,
  ],
  [
    `      </section>\n\n      <div id="preferences" className="scroll-mt-6">\n        <ContentEditingPreferences accountId={user.id} />\n      </div>`,
    `      </section>\n\n      <div id="password" className="scroll-mt-6">\n        <GravlensPasswordSettings\n          user={{ id: user.id, name: user.name, email: user.email }}\n        />\n      </div>\n\n      <div id="preferences" className="scroll-mt-6">\n        <ContentEditingPreferences accountId={user.id} />\n      </div>`,
  ],
  [
    `                <p className="mt-0.5 truncate text-muted-foreground">\n                  {user.email}\n                </p>`,
    `                <p className="mt-0.5 truncate text-muted-foreground">\n                  {user.email.endsWith('@users.gravlens.local')\n                    ? '本地账号（用账号密码登录）'\n                    : user.email}\n                </p>`,
  ],
])

patch('node_modules/pagescms/src/features/settings/user-settings.tsx', [
  [
    "import { GravlensPasswordSettings } from './gravlens-password-settings'",
    "import { GravlensPasswordSettings } from './gravlens-password-settings'\nimport { GravlensDefaultRepositorySettings } from './gravlens-default-repository-settings'",
  ],
  [
    `      <div id="preferences" className="scroll-mt-6">\n        <ContentEditingPreferences accountId={user.id} />\n      </div>`,
    `      <div id="preferences" className="scroll-mt-6">\n        <ContentEditingPreferences accountId={user.id} />\n      </div>\n\n      <div id="default-repository" className="scroll-mt-6">\n        <GravlensDefaultRepositorySettings user={{ id: user.id }} />\n      </div>`,
  ],
])

patch('node_modules/pagescms/src/features/settings/settings-navigation.ts', [
  [
    `    id: 'preferences',\n    label: msg\`Preferences\`,\n  },`,
    `    id: 'preferences',\n    label: msg\`Preferences\`,\n  },\n  {\n    icon: () =>\n      createElement(HugeiconsIcon, {\n        icon: Folder01Icon,\n        'aria-hidden': true,\n      }),\n    id: 'default-repository',\n    label: '默认仓库',\n  },`,
  ],
])

appendOnce(
  'node_modules/pagescms/src/server/routes/account.ts',
  '/* pagescms-custom:default-repository-routes */',
  `/* pagescms-custom:default-repository-routes */
router.get('/api/account/default-repository', async (context) => {
  const services = context.env.getServices()
  const session = await services.getSession()
  if (!session?.user)
    return Response.json({ message: '请先登录' }, { status: 401 })
  const row = await first<{ owner: string | null; repo: string | null }>(
    services.database,
    "SELECT json_extract(preferences, '$.defaultRepository.owner') AS owner, json_extract(preferences, '$.defaultRepository.repo') AS repo FROM user WHERE id = ? LIMIT 1",
    [session.user.id],
  )
  const defaultRepository =
    typeof row?.owner === 'string' && typeof row?.repo === 'string' && row.owner && row.repo
      ? { owner: row.owner, repo: row.repo }
      : null
  return Response.json(
    { defaultRepository },
    { headers: { 'cache-control': 'no-store' } },
  )
})

router.post('/api/account/default-repository', async (context) => {
  if (!sameOriginRequest(context.req.raw, context.env.publicBaseUrl))
    return Response.json({ code: 'forbidden' }, { status: 403 })
  const services = context.env.getServices()
  const session = await services.getSession()
  if (!session?.user)
    return Response.json({ message: '请先登录' }, { status: 401 })
  let body: unknown
  try {
    body = await readRequestJson(context.req.raw)
  } catch (error) {
    if (error instanceof RequestTooLarge) throw error
    return Response.json({ message: '请求格式不正确' }, { status: 400 })
  }
  const input = (body ?? {}) as {
    defaultRepository?: unknown
    owner?: unknown
    repo?: unknown
  }
  if (input.defaultRepository === null) {
    await first(
      services.database,
      "UPDATE user SET preferences = json_remove(CASE WHEN json_valid(preferences) THEN preferences ELSE '{}' END, '$.defaultRepository') WHERE id = ? RETURNING id",
      [session.user.id],
    )
    return Response.json(
      { defaultRepository: null },
      { headers: { 'cache-control': 'no-store' } },
    )
  }
  const owner = typeof input.owner === 'string' ? input.owner.trim() : ''
  const repo = typeof input.repo === 'string' ? input.repo.trim() : ''
  if (
    !/^[A-Za-z0-9_.-]{1,100}$/.test(owner) ||
    !/^[A-Za-z0-9_.-]{1,100}$/.test(repo)
  )
    return Response.json({ message: '仓库格式不正确' }, { status: 400 })
  const value = JSON.stringify({ owner, repo })
  await first(
    services.database,
    "UPDATE user SET preferences = json_set(CASE WHEN json_valid(preferences) THEN preferences ELSE '{}' END, '$.defaultRepository', json(?)) WHERE id = ? RETURNING id",
    [value, session.user.id],
  )
  return Response.json(
    { defaultRepository: { owner, repo } },
    { headers: { 'cache-control': 'no-store' } },
  )
})`,
)

resetAppendedBlocks('node_modules/pagescms/src/styles.css')

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:motion */',
  `/* pagescms-custom:motion */
@media (max-width: 767px) {
  html {
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }

  body {
    overscroll-behavior-y: contain;
    -webkit-tap-highlight-color: transparent;
  }

  button,
  a,
  [role='button'],
  input,
  select,
  textarea {
    touch-action: manipulation;
  }

  /* 遮罩不做背景模糊：打开侧边栏/弹窗时不再整屏重算一次 backdrop-filter */
  [data-slot='sheet-overlay'],
  [data-slot='dialog-overlay'],
  [data-slot='alert-dialog-overlay'] {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
    background-color: rgb(0 0 0 / 0.28) !important;
  }

  .toaster[data-sonner-toaster] [data-sonner-toast] {
    font-size: 0.875rem;
  }
}

/* 主题切换：新主题从开关中心以圆形扩散到全屏；路由切换不再走整页截图过渡 */
@media (prefers-reduced-motion: no-preference) {
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation: none;
    mix-blend-mode: normal;
  }

  ::view-transition-new(root) {
    animation: pagescms-theme-reveal 560ms cubic-bezier(0.22, 0.61, 0.36, 1) both;
  }
}

@keyframes pagescms-theme-reveal {
  from {
    clip-path: circle(
      0px at var(--pagescms-theme-x, 50%) var(--pagescms-theme-y, 50%)
    );
  }
  to {
    clip-path: circle(
      var(--pagescms-theme-radius, 150vmax) at var(--pagescms-theme-x, 50%)
        var(--pagescms-theme-y, 50%)
    );
  }
}

@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation: none !important;
  }
}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:theme-toggle */',
  `/* pagescms-custom:theme-toggle */
.pagescms-theme-toggle {
  display: inline-flex;
  align-items: center;
  height: 2rem;
  padding: 0.2rem;
  border-radius: 999px;
  border: 1px solid var(--sidebar-border);
  background: color-mix(in oklab, var(--sidebar-foreground) 7%, transparent);
  color: var(--sidebar-foreground);
  cursor: pointer;
  transition:
    background-color 220ms var(--pc-ease-out),
    border-color 220ms var(--pc-ease-out);
  -webkit-tap-highlight-color: transparent;
}

.pagescms-theme-toggle:hover {
  background: color-mix(in oklab, var(--sidebar-foreground) 12%, transparent);
}

.pagescms-theme-toggle:focus-visible {
  outline: 2px solid var(--sidebar-ring);
  outline-offset: 2px;
}

.pagescms-theme-toggle-track {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 3.25rem;
  height: 1.55rem;
  padding: 0 0.42rem;
}

.pagescms-theme-toggle-icon {
  position: relative;
  z-index: 1;
  width: 0.85rem;
  height: 0.85rem;
  opacity: 0.45;
  transform: scale(0.86);
  transition:
    opacity 220ms var(--pc-ease-out),
    transform 240ms var(--pc-ease-out);
}

.pagescms-theme-toggle[aria-checked='false'] .pagescms-theme-toggle-icon-sun,
.pagescms-theme-toggle[aria-checked='true'] .pagescms-theme-toggle-icon-moon {
  opacity: 1;
  transform: scale(1);
}

.pagescms-theme-toggle-thumb {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  display: block;
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 999px;
  background: var(--sidebar);
  box-shadow:
    0 1px 2px rgb(0 0 0 / 0.14),
    0 2px 6px rgb(0 0 0 / 0.08);
  transform: translateX(0);
  transition:
    transform 280ms var(--pc-ease-out),
    background-color 220ms var(--pc-ease-out),
    box-shadow 220ms var(--pc-ease-out);
}

.pagescms-theme-toggle[aria-checked='true'] .pagescms-theme-toggle-thumb {
  transform: translateX(1.65rem);
}

@media (prefers-reduced-motion: reduce) {
  .pagescms-theme-toggle,
  .pagescms-theme-toggle * {
    transition-duration: 0.01ms !important;
  }
}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:obsidian-editor */',
  `/* pagescms-custom:obsidian-editor */
.obsidian-editor-wrap {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  background: var(--background);
  transition:
    border-color 160ms var(--pc-ease-out),
    box-shadow 160ms var(--pc-ease-out);
}

.obsidian-editor-wrap:focus-within {
  border-color: var(--ring);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 18%, transparent);
}

.obsidian-editor-wrap[data-disabled='true'] {
  opacity: 0.65;
}

.obsidian-editor-wrap .cm-editor {
  height: 100%;
  background: transparent;
  color: var(--foreground);
}

.obsidian-editor-wrap .cm-editor.cm-focused {
  outline: none;
}

.obsidian-editor-wrap .cm-scroller {
  min-height: 340px;
  max-height: 68vh;
  overflow: auto;
  padding: 18px 20px 64px;
  font-family:
    ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI',
    'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 16px;
  line-height: 1.75;
}

.obsidian-editor-wrap .cm-content {
  padding: 0;
  caret-color: var(--foreground);
}

/* CodeMirror 默认光标是黑色，暗色主题下会消失；统一用前景色并改成呼吸灯式闪烁 */
.obsidian-editor-wrap .cm-cursor,
.obsidian-editor-wrap .cm-dropCursor {
  border-left-color: var(--foreground) !important;
  border-left-width: 1.5px;
  margin-left: -0.75px;
}

.obsidian-editor-wrap .cm-editor.cm-focused > .cm-scroller > .cm-cursorLayer {
  animation-name: pagescms-cursor-breathe !important;
  animation-duration: 1.7s !important;
  animation-timing-function: ease-in-out !important;
}

@keyframes pagescms-cursor-breathe {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}

.obsidian-editor-wrap .cm-line {
  padding: 1px 0;
}

.obsidian-editor-wrap .cm-placeholder {
  color: var(--muted-foreground);
  opacity: 0.55;
}

.obsidian-editor-wrap .cm-selectionBackground,
.obsidian-editor-wrap .cm-focused .cm-selectionBackground {
  background: color-mix(in oklab, var(--chart-2) 26%, transparent) !important;
}

.obsidian-editor-wrap .cm-obs-mark {
  color: var(--muted-foreground);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.88em;
  opacity: 0.78;
}

.obsidian-editor-wrap .cm-obs-list-mark {
  color: var(--muted-foreground);
  opacity: 0.72;
}

.obsidian-editor-wrap .cm-obs-heading-line {
  font-weight: 700;
}

.obsidian-editor-wrap .cm-obs-heading-line .cm-obs-mark {
  font-size: 0.6em;
  font-weight: 500;
  vertical-align: 0.16em;
}

.obsidian-editor-wrap .cm-obs-h1 {
  font-size: 1.85em;
  line-height: 1.35;
}

.obsidian-editor-wrap .cm-obs-h2 {
  font-size: 1.5em;
  line-height: 1.4;
}

.obsidian-editor-wrap .cm-obs-h3 {
  font-size: 1.28em;
  line-height: 1.45;
}

.obsidian-editor-wrap .cm-obs-h4 {
  font-size: 1.12em;
}

.obsidian-editor-wrap .cm-obs-h5,
.obsidian-editor-wrap .cm-obs-h6 {
  font-size: 1em;
  color: var(--muted-foreground);
}

.obsidian-editor-wrap .cm-obs-strong {
  font-weight: 700;
}

.obsidian-editor-wrap .cm-obs-em {
  font-style: italic;
}

.obsidian-editor-wrap .cm-obs-strike {
  text-decoration: line-through;
  opacity: 0.65;
}

.obsidian-editor-wrap .cm-obs-inline-code {
  padding: 0.1em 0.35em;
  border-radius: 4px;
  background: color-mix(in oklab, var(--foreground) 8%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.9em;
}

.obsidian-editor-wrap .cm-obs-link {
  color: #2563eb;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.dark .obsidian-editor-wrap .cm-obs-link {
  color: #7bb8ff;
}

.obsidian-editor-wrap .cm-obs-quote-line {
  border-left: 3px solid color-mix(in oklab, var(--foreground) 22%, transparent);
  padding-left: 12px !important;
  color: var(--muted-foreground);
}

.obsidian-editor-wrap .cm-obs-active-line.cm-obs-quote-line {
  border-left-color: var(--chart-2);
}

.obsidian-editor-wrap .cm-obs-code-line {
  padding-right: 10px !important;
  padding-left: 10px !important;
  background: color-mix(in oklab, var(--foreground) 5%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.88em;
  line-height: 1.6;
}

.obsidian-editor-wrap .cm-obs-bullet {
  display: inline-block;
  width: 1.1em;
  color: var(--muted-foreground);
}

.obsidian-editor-wrap .cm-obs-task {
  display: inline-block;
  margin-right: 0.45em;
}

.obsidian-editor-wrap .cm-obs-checkbox {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border: 1.5px solid var(--muted-foreground);
  border-radius: 4px;
  vertical-align: -2px;
  cursor: pointer;
  transition:
    border-color 180ms var(--pc-ease-out),
    background-color 180ms var(--pc-ease-out);
}

.obsidian-editor-wrap .cm-obs-checkbox.is-checked {
  border-color: var(--chart-3);
  background: var(--chart-3);
}

.obsidian-editor-wrap .cm-obs-checkbox.is-checked::after {
  content: '✓';
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.obsidian-editor-wrap .cm-obs-image {
  display: inline-block;
  max-width: 100%;
  padding: 6px 0;
}

.obsidian-editor-wrap .cm-obs-image img {
  display: block;
  max-width: 100%;
  max-height: 360px;
  border-radius: 8px;
  object-fit: contain;
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.14);
}

.obsidian-editor-wrap .cm-obs-image.is-error {
  color: var(--muted-foreground);
  font-size: 0.9em;
}

.obsidian-editor-wrap .cm-obs-image-source {
  color: var(--muted-foreground);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86em;
  opacity: 0.72;
}

.obsidian-editor-wrap .cm-obs-hr {
  display: inline-block;
  width: 100%;
  height: 1px;
  vertical-align: middle;
  background: var(--border);
}

@media (max-width: 640px) {
  .obsidian-editor-wrap .cm-scroller {
    min-height: 300px;
    max-height: 60vh;
    padding: 14px 14px 48px;
  }

  .obsidian-editor-wrap .cm-obs-h1 {
    font-size: 1.65em;
  }

  .obsidian-editor-wrap .cm-obs-h2 {
    font-size: 1.38em;
  }
}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:theme-motion */',
  `/* pagescms-custom:theme-motion */
.pagescms-theme-toggle {
  border-color: color-mix(in oklab, var(--sidebar-foreground) 22%, transparent);
  background: color-mix(in oklab, var(--sidebar-foreground) 10%, transparent);
}

.pagescms-theme-toggle:hover {
  background: color-mix(in oklab, var(--sidebar-foreground) 16%, transparent);
}

.pagescms-theme-toggle-thumb {
  background: #ffffff;
  box-shadow:
    0 1px 3px rgb(0 0 0 / 0.28),
    0 2px 8px rgb(0 0 0 / 0.14);
}

.pagescms-theme-toggle-icon {
  color: color-mix(in oklab, var(--sidebar-foreground) 52%, transparent);
}

.pagescms-theme-toggle-icon-sun {
  transform: rotate(-35deg) scale(0.86);
}

.pagescms-theme-toggle-icon-moon {
  transform: rotate(35deg) scale(0.86);
}

.pagescms-theme-toggle[aria-checked='false'] .pagescms-theme-toggle-icon-sun,
.pagescms-theme-toggle[aria-checked='true'] .pagescms-theme-toggle-icon-moon {
  color: #17181c;
  transform: rotate(0deg) scale(1);
}
`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:heatmap */',
  `/* pagescms-custom:heatmap */
.writing-heatmap-scroll {
  width: 100%;
}

.writing-heatmap {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  grid-template-rows: repeat(7, auto);
  gap: 2px;
  width: 100%;
}

.writing-heatmap-cell {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  border-radius: 2px;
  background: color-mix(in oklab, var(--muted-foreground) 14%, transparent);
}

.writing-heatmap-cell[data-level='1'] {
  background: var(--chart-1);
}

.writing-heatmap-cell[data-level='2'] {
  background: var(--chart-2);
}

.writing-heatmap-cell[data-level='3'] {
  background: var(--chart-3);
}

.writing-heatmap-cell[data-level='4'] {
  background: var(--chart-4);
}

.writing-heatmap-legend .writing-heatmap-cell {
  flex: none;
  width: 10px;
  height: 10px;
  aspect-ratio: auto;
}

@media (max-width: 640px) {
  .writing-heatmap {
    gap: 1px;
  }

  .writing-heatmap-legend .writing-heatmap-cell {
    width: 9px;
    height: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .writing-heatmap-cell {
    transition: none;
  }
}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:mobile-layout */',
  `/* pagescms-custom:mobile-layout */\n${readFileSync(new URL('./mobile-layout.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:motion-all */',
  `/* pagescms-custom:motion-all */\n${readFileSync(new URL('./motion.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:catppuccin-mocha */',
  `/* pagescms-custom:catppuccin-mocha */\n${readFileSync(new URL('./catppuccin-mocha.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:picker-official */',
  `/* pagescms-custom:picker-official */\n${readFileSync(new URL('./picker-official.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:overview-dashboard */',
  `/* pagescms-custom:overview-dashboard */\n${readFileSync(new URL('./overview.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:pages-redesign */',
  `/* pagescms-custom:pages-redesign */\n${readFileSync(new URL('./pages.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:win11-loading */',
  `/* pagescms-custom:win11-loading */\n${readFileSync(new URL('./win11-loading.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:catppuccin-icons */',
  `/* pagescms-custom:catppuccin-icons */\n${readFileSync(new URL('./catppuccin-icons.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/src/styles.css',
  '/* pagescms-custom:catppuccin-editor */',
  `/* pagescms-custom:catppuccin-editor */\n${readFileSync(new URL('./catppuccin-editor.css', import.meta.url), 'utf8')}`,
)

appendOnce(
  'node_modules/pagescms/public/_headers',
  '# pagescms-custom:cache',
  `# pagescms-custom:cache
/configured-icons/*
  Cache-Control: public, max-age=604800

/images/*
  Cache-Control: public, max-age=604800`,
)

appendOnce(
  'node_modules/pagescms/public/_headers',
  '# pagescms-custom:favicon-cache',
  `# pagescms-custom:favicon-cache
/favicon.svg
  Cache-Control: public, max-age=3600, must-revalidate

/favicon.ico
  Cache-Control: public, max-age=3600, must-revalidate`,
)


if (readFileSync('node_modules/pagescms/src/features/dashboard/about-dialog.tsx', 'utf8').includes('<span className="flex size-6')) {
patch('node_modules/pagescms/src/features/dashboard/about-dialog.tsx', [
  [
    '          <div className="flex size-15 items-center justify-center rounded-2xl bg-[oklch(0.60_0.13_163)] text-[oklch(0.98_0.02_166)] dark:bg-[oklch(0.70_0.15_162)] dark:text-[oklch(0.26_0.05_173)]">\n            <PagesCmsGlyph className="size-10" />\n          </div>',
    '          <PagesCmsGlyph className="size-15 rounded-2xl" />',
  ],
  [
    'export function PagesCmsMark() {\n  return (\n    <span className="flex size-6 items-center justify-center rounded-md bg-muted-foreground/35 text-sidebar transition-colors duration-200 motion-reduce:transition-none group-hover/button:bg-[oklch(0.60_0.13_163)] group-hover/button:text-[oklch(0.98_0.02_166)] group-focus-visible/button:bg-[oklch(0.60_0.13_163)] group-focus-visible/button:text-[oklch(0.98_0.02_166)] dark:group-hover/button:bg-[oklch(0.70_0.15_162)] dark:group-hover/button:text-[oklch(0.26_0.05_173)] dark:group-focus-visible/button:bg-[oklch(0.70_0.15_162)] dark:group-focus-visible/button:text-[oklch(0.26_0.05_173)]">\n      <PagesCmsGlyph className="size-4" />\n    </span>\n  )\n}\n\nfunction PagesCmsGlyph({ className }: { className: string }) {\n  return (\n    <svg aria-hidden="true" className={className} viewBox="0 0 24 24">\n      <path\n        d="M0 4.8A4.8 4.8 0 0 1 4.8 0h7.212a4.8 4.8 0 0 1 3.394 1.406l7.188 7.188A4.8 4.8 0 0 1 24 11.988V19.2a4.8 4.8 0 0 1-4.8 4.8H4.8A4.8 4.8 0 0 1 0 19.2V4.8Z"\n        fill="currentColor"\n      />\n    </svg>\n  )\n}',
    'export function PagesCmsMark() {\n  return (\n    <PagesCmsGlyph className="size-6 rounded-md transition-transform duration-200 motion-reduce:transition-none group-hover/button:scale-[1.03]" />\n  )\n}\n\nfunction PagesCmsGlyph({ className }: { className: string }) {\n  return (\n    <img\n      alt=""\n      aria-hidden="true"\n      className={className}\n      src="/favicon.svg?v=2"\n    />\n  )\n}',
  ],
])
}


{
  const indexPath = 'node_modules/pagescms/index.html'
  let indexSource = readFileSync(indexPath, 'utf8')
  if (!indexSource.includes('/icon-gravlens.svg')) {
    indexSource = indexSource.replace(/\s*<link rel="icon"[^>]*>/g, '')
    indexSource = indexSource.replace(
      '</head>',
      '    <link rel="icon" type="image/svg+xml" href="/icon-gravlens.svg" />\n  </head>',
    )
    writeFileSync(indexPath, indexSource)
  }
  const aboutPath = 'node_modules/pagescms/src/features/dashboard/about-dialog.tsx'
  let aboutSource = readFileSync(aboutPath, 'utf8')
  if (!aboutSource.includes('/icon-gravlens.svg')) {
    aboutSource = aboutSource.replace(/\/favicon\.svg(\?v=\d+)?/g, '/icon-gravlens.svg')
    writeFileSync(aboutPath, aboutSource)
  }
}


// 未配置时区的日期字段按浏览器本地日期生成，避免 UTC 跨日错一天。
patch('node_modules/pagescms/src/lib/date-field.ts', [
  [
    `  const offset = zone ? tzOffset(zone, now) : 0
  const local = new Date(+now + offset * minute)`,
    `  const offset = zone ? tzOffset(zone, now) : -now.getTimezoneOffset()
  const local = new Date(+now + offset * minute)`,
  ],
])

// 表单校验错误使用字段中文标签，不再露英文 name。
patch('node_modules/pagescms/src/lib/field-values.ts', [
  [
    `function fieldIssues(
  field: Field,
  raw: JsonValue | undefined,
  path: string,
): FieldIssue[] {
  if (field.localized === true) {`,
    `function fieldIssues(
  field: Field,
  raw: JsonValue | undefined,
  path: string,
): FieldIssue[] {
  const label =
    typeof field.label === 'string' && field.label.trim()
      ? field.label.trim()
      : path
  if (field.localized === true) {`,
  ],
  [
    "  if (isEmpty(value) && field.required === true)\n    return issue(`${path} is required`)",
    "  if (isEmpty(value) && field.required === true)\n    return issue(`${label} is required`)",
  ],
  [
    "      errors.push(...issue(`${path} requires at least ${limits.min} items`))",
    "      errors.push(...issue(`${label} requires at least ${limits.min} items`))",
  ],
  [
    "      errors.push(...issue(`${path} allows at most ${limits.max} items`))",
    "      errors.push(...issue(`${label} allows at most ${limits.max} items`))",
  ],
  [
    "        ...issue(`${path} requires at least ${limits.min} selections`),",
    "        ...issue(`${label} requires at least ${limits.min} selections`),",
  ],
  [
    "      errors.push(...issue(`${path} allows at most ${limits.max} selections`))",
    "      errors.push(...issue(`${label} allows at most ${limits.max} selections`))",
  ],
  [
    "    if (!isRecord(value)) return issue(`${path} must be an object`)",
    "    if (!isRecord(value)) return issue(`${label} must be an object`)",
  ],
  [
    "      return issue(`${path} must select a block type`)",
    "      return issue(`${label} must select a block type`)",
  ],
])

// 性能：每个路由合并为一个懒加载块，减少首屏 JS 请求；同时停止构建数千个未使用的图标 JSON。
for (const file of readdirSync('node_modules/pagescms/dist/package')) {
  if (!/^vite-.*\.js$/.test(file)) continue
  const filePath = `node_modules/pagescms/dist/package/${file}`
  patch(filePath, [
    [
      '\t\t\tautoCodeSplitting: !0\n',
      '\t\t\tautoCodeSplitting: !0,\n\t\t\tcodeSplittingOptions: { defaultBehavior: [["component", "pendingComponent", "errorComponent", "notFoundComponent"]] }\n',
    ],
    ['\t\tT(),\n', '\t\t{ name: "pagescms:configured-icons" },\n'],
  ])
}

// 概览活动流里的配置操作显示中文。
patch('node_modules/pagescms/src/features/activity/activity-feed-item.tsx', [
  [
    `  const subject =
    item.area === 'permissions'
      ? remainingT({ message: 'collaborator permissions' })
      : item.title || item.path.split('/').at(-1) || item.path`,
    `  const subject =
    item.area === 'permissions'
      ? remainingT({ message: 'collaborator permissions' })
      : item.area === 'configuration' &&
          (!item.title || item.title === 'Configuration')
        ? remainingT({ message: 'Configuration' })
        : item.title || item.path.split('/').at(-1) || item.path`,
  ],
])

// 设置页安装账号的 GitHub 头像加首字母兜底，加载失败不出现裂图。
patch('node_modules/pagescms/src/features/settings/user-settings.tsx', [
  [
    `                          <img
                            alt=""
                            className="size-5 shrink-0 rounded"
                            height="20"
                            loading="lazy"
                            src={\`https://github.com/\${encodeURIComponent(account.login)}.png?size=48\`}
                            width="20"
                          />`,
    `                          <span className="relative grid size-5 shrink-0 place-items-center overflow-hidden rounded bg-primary/10 text-[10px] font-semibold text-primary">
                            <span aria-hidden="true">
                              {account.login.slice(0, 1).toUpperCase()}
                            </span>
                            <img
                              alt=""
                              className="absolute inset-0 size-5 rounded object-cover"
                              height="20"
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.style.display = 'none'
                              }}
                              src={\`https://github.com/\${encodeURIComponent(account.login)}.png?size=48\`}
                              width="20"
                            />
                          </span>`,
  ],
])

// 侧栏底部头像和关于按钮统一到 32px，点按更稳。
patch('node_modules/pagescms/src/features/account/account-menu.tsx', [
  [
    `          className="rounded-full"
          size="icon-sm"`,
    `          className="size-8 rounded-full"
          size="icon-sm"`,
  ],
])
patch('node_modules/pagescms/src/features/dashboard/about-dialog.tsx', [
  [
    `          className="size-6 rounded-md border-0 p-0 hover:bg-transparent aria-expanded:bg-transparent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar dark:hover:bg-transparent"`,
    `          className="size-8 rounded-lg border-0 p-0 hover:bg-transparent aria-expanded:bg-transparent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar dark:hover:bg-transparent"`,
  ],
])

// 设置入口进入当前仓库的嵌入式设置页，保留主侧栏（概览、文章、动态等）。
patch('node_modules/pagescms/src/features/account/account-menu.tsx', [
  [
    "import { Link } from '@tanstack/react-router'",
    "import { Link, useRouterState } from '@tanstack/react-router'",
  ],
  [
    "  const { t } = useUiMessages()\n  const queryClient = useQueryClient()",
    "  const { t } = useUiMessages()\n  const queryClient = useQueryClient()\n  const pathname = useRouterState({\n    select: (state) => state.location.pathname,\n  })\n  const repoMatch = pathname.match(/^\\/github\\/([^/]+)\\/([^/]+)\\/([^/]+)/)\n  const settingsParams = repoMatch\n    ? {\n        owner: decodeURIComponent(repoMatch[1]),\n        repo: decodeURIComponent(repoMatch[2]),\n        branch: decodeURIComponent(repoMatch[3]),\n      }\n    : null",
  ],
  [
    "          <Link to=\"/settings\">\n            <UiTrans>Account</UiTrans>\n          </Link>",
    "          {settingsParams ? (\n            <Link\n              params={settingsParams}\n              to=\"/github/$owner/$repo/$branch/settings\"\n            >\n              <UiTrans>Account</UiTrans>\n            </Link>\n          ) : (\n            <Link to=\"/settings\">\n              <UiTrans>Account</UiTrans>\n            </Link>\n          )}",
  ],
])

console.log('pagescms source customized')

// 移动端点击侧边栏导航项后自动收起侧栏
patch('node_modules/pagescms/src/components/repository-shell.tsx', [
  [
    "import { Fragment, useState } from 'react'",
    "import { Fragment, useEffect, useState } from 'react'",
  ],
  [
    "  SidebarTrigger,\n} from '#/components/ui/sidebar'",
    "  SidebarTrigger,\n  useSidebar,\n} from '#/components/ui/sidebar'",
  ],
  [
    `  const { ref, scrolled, showFooterBorder } = useSidebarScroll()

  return (
    <Sidebar collapsible="offcanvas">`,
    `  const { ref, scrolled, showFooterBorder } = useSidebarScroll()
  const { setOpenMobile } = useSidebar()

  useEffect(() => {
    const handleSidebarClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (!target.closest('[data-mobile="true"] a[href]')) return
      setOpenMobile(false)
    }
    document.addEventListener('click', handleSidebarClick, true)
    return () => document.removeEventListener('click', handleSidebarClick, true)
  }, [setOpenMobile])

  return (
    <Sidebar collapsible="offcanvas">`,
  ],
])

// 概览快捷入口只保留高频内容集合，减少按钮噪声
patch('node_modules/pagescms/src/features/repository/overview-shortcuts.tsx', [
  [
    '  const links = getConfigurationNavigation(configuration)',
    '  const links = getConfigurationNavigation(configuration)\n  const quickLinkNames = [\'posts\', \'dynamic\', \'projects\', \'friends\', \'announcement\', \'guestbook\']\n  const quickLinks = quickLinkNames.flatMap((name) =>\n    links.filter((node) => node.name === name),\n  )',
  ],
  [
    '  if (!links.length && !actions.length) return null',
    '  if (!quickLinks.length && !actions.length) return null',
  ],
  [
    '        {links.map((node) => {',
    '        {quickLinks.map((node) => {',
  ],
])
