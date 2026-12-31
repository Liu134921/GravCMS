import { useEffect, useMemo, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon'
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon'
import Delete02Icon from '@hugeicons/core-free-icons/Delete02Icon'
import Download02Icon from '@hugeicons/core-free-icons/Download02Icon'
import Folder01Icon from '@hugeicons/core-free-icons/Folder01Icon'
import FolderShared01Icon from '@hugeicons/core-free-icons/FolderShared01Icon'
import GithubIcon from '@hugeicons/core-free-icons/GithubIcon'
import LockPasswordIcon from '@hugeicons/core-free-icons/LockPasswordIcon'
import Login01Icon from '@hugeicons/core-free-icons/Login01Icon'
import PaintBrush04Icon from '@hugeicons/core-free-icons/PaintBrush04Icon'
import PreferenceHorizontalIcon from '@hugeicons/core-free-icons/PreferenceHorizontalIcon'
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon'
import Shield02Icon from '@hugeicons/core-free-icons/Shield02Icon'
import UserAccountIcon from '@hugeicons/core-free-icons/UserAccountIcon'
import { LoadError } from '#/components/operation-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Spinner } from '#/components/ui/spinner'
import { settingsRowClassName } from '#/components/settings-row'
import {
  RepositoryPageHeader,
  RepositoryPageTitle,
} from '#/components/repository-page-header'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from '#/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { ProfileSettings } from '#/features/account/profile-settings'
import { DeleteAccount } from '#/features/account/delete-account'
import { LanguagePreference } from '#/features/account/language-preference'
import { ThemePreference } from '#/features/account/theme-preference'
import { useConnectGithub } from '#/features/account/use-connect-github'
import { useAccountPreferences } from '#/features/account/use-account-preferences'
import { authClient } from '#/client/api/auth'
import {
  accountSettingsQueryOptions,
  authenticationQueryOptions,
} from '#/client/queries/session'
import { queryKeys } from '#/client/queries/keys'
import { GravlensPasswordSettings } from './gravlens-password-settings'
import { GravlensDefaultRepositorySettings } from './gravlens-default-repository-settings'
import { SharedProjects } from './shared-projects'
import type { CurrentUser } from '#/lib/authentication'
import type { readSettings as getAccountSettings } from '#/server/services/account'

type SettingsData = Awaited<ReturnType<typeof getAccountSettings>>

type SettingsLeaf = {
  id: string
  title: string
  description: string
  keywords?: string
  icon: typeof UserAccountIcon
  view: string
  destructive?: boolean
  requiresGithub?: boolean
  hiddenInList?: boolean
}

type SettingsCategory = {
  id: string
  title: string
  description: string
  icon: typeof UserAccountIcon
  children: SettingsLeaf[]
}

const CATEGORIES: SettingsCategory[] = [
  {
    id: 'account',
    title: '账号与安全',
    description: '个人资料、登录方式和账号密码',
    icon: Shield02Icon,
    children: [
      {
        id: 'profile',
        title: '个人资料',
        description: '头像、显示名称和邮箱',
        keywords: 'profile 头像 昵称 名称 邮箱',
        icon: UserAccountIcon,
        view: 'profile',
      },
      {
        id: 'sign-in',
        title: '登录方式',
        description: '邮箱登录和 GitHub 账号绑定',
        keywords: 'github 绑定 解绑 登录 邮箱',
        icon: Login01Icon,
        view: 'sign-in',
      },
      {
        id: 'password',
        title: '账号密码',
        description: '设置或修改账号密码',
        keywords: '密码 修改 设置 password',
        icon: LockPasswordIcon,
        view: 'password',
      },
      {
        id: 'password-change',
        title: '修改密码',
        description: '更新账号密码',
        icon: LockPasswordIcon,
        view: 'password-change',
        hiddenInList: true,
      },
      {
        id: 'delete',
        title: '删除账号',
        description: '永久删除账号和账号数据',
        keywords: '注销 删除 危险',
        icon: Delete02Icon,
        view: 'delete',
        destructive: true,
      },
    ],
  },
  {
    id: 'appearance',
    title: '外观与编辑',
    description: '主题、语言、动效和编辑习惯',
    icon: PaintBrush04Icon,
    children: [
      {
        id: 'interface',
        title: '界面与主题',
        description: '颜色模式、界面语言、动效和编辑器字号',
        keywords: '主题 颜色 暗色 亮色 语言 动效 动画 字号 字体',
        icon: PaintBrush04Icon,
        view: 'interface',
      },
      {
        id: 'editing',
        title: '编辑习惯',
        description: '新建翻译时的默认内容',
        keywords: '编辑 翻译 内容 默认',
        icon: PreferenceHorizontalIcon,
        view: 'editing',
      },
    ],
  },
  {
    id: 'workspace',
    title: '仓库与协作',
    description: '默认仓库、GitHub 安装和共享项目',
    icon: Folder01Icon,
    children: [
      {
        id: 'default-repository',
        title: '默认仓库',
        description: '打开 CMS 时直接进入指定仓库',
        keywords: '默认 仓库 repository 首页',
        icon: Folder01Icon,
        view: 'default-repository',
      },
      {
        id: 'installations',
        title: 'GitHub 安装',
        description: '管理博客 CMS 可访问的仓库',
        keywords: 'github 安装 仓库 权限',
        icon: Download02Icon,
        view: 'installations',
        requiresGithub: true,
      },
      {
        id: 'shared-projects',
        title: '共享项目',
        description: '别人共享给你的协作仓库',
        keywords: '共享 协作 项目 collaborator',
        icon: FolderShared01Icon,
        view: 'shared-projects',
      },
    ],
  },
]

function isGithubVisible(leaf: SettingsLeaf, data?: SettingsData) {
  return !leaf.requiresGithub || data?.githubConnected === true
}

function readLocalSetting(key: string, fallback: string) {
  try {
    return window.localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function writeLocalSetting(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Local-only preference; keep the in-memory value when storage is blocked.
  }
}

export function GravlensStandaloneSettings() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[808px] p-4 pb-12 md:p-6">
        <GravlensSettingsCenter />
      </div>
    </main>
  )
}

export function GravlensSettingsCenter({
  embedded = false,
}: {
  embedded?: boolean
}) {
  const query = useQuery(accountSettingsQueryOptions())
  const { data: auth } = useQuery(authenticationQueryOptions())
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const match = pathname.match(/^(.*\/settings)(?:\/(.*))?$/)
  const basePath = match?.[1] ?? '/settings'
  const segments = (match?.[2] ?? '')
    .split('/')
    .map((segment) => decodeURIComponent(segment))
    .filter(Boolean)
  const data = query.data
  const user = data?.user ?? auth?.user

  if (!user) {
    return query.error ? (
      <LoadError
        error={query.error}
        message="无法读取设置"
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    ) : (
      <div
        className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <Spinner aria-hidden="true" />
        正在读取设置…
      </div>
    )
  }

  const content =
    segments.length === 0 ? (
      <SettingsHub basePath={basePath} data={data} user={user} />
    ) : (
      <SettingsDetail
        basePath={basePath}
        data={data}
        segments={segments}
        user={user}
      />
    )

  if (!embedded) return <div className="space-y-6">{content}</div>

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 md:hidden">
        <RepositoryPageHeader>
          <RepositoryPageTitle>设置</RepositoryPageTitle>
        </RepositoryPageHeader>
      </div>
      <div className="space-y-5">{content}</div>
    </>
  )
}

function SettingsHub({
  basePath,
  data,
  user,
}: {
  basePath: string
  data?: SettingsData
  user: CurrentUser
}) {
  const [query, setQuery] = useState('')
  const normalized = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (!normalized) return []
    const matches: Array<{
      category: SettingsCategory
      leaf: SettingsLeaf
    }> = []
    for (const category of CATEGORIES) {
      for (const leaf of category.children) {
        if (leaf.hiddenInList || !isGithubVisible(leaf, data)) continue
        const haystack =
          `${category.title} ${leaf.title} ${leaf.description} ${leaf.keywords ?? ''}`.toLowerCase()
        if (haystack.includes(normalized)) matches.push({ category, leaf })
      }
    }
    return matches
  }, [normalized, data])

  return (
    <>
      <header className="space-y-1">
        <h1 className="text-2xl font-medium tracking-tight">设置</h1>
        <p className="text-sm text-muted-foreground">
          {user.name || user.githubUsername || user.email}
          {user.email ? ` · ${user.email}` : ''}
        </p>
      </header>

      <label className="relative block">
        <span className="sr-only">搜索设置</span>
        <HugeiconsIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          icon={Search01Icon}
        />
        <Input
          className="h-10 bg-card pl-9"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索设置，例如：密码、主题、默认仓库"
          type="search"
          value={query}
        />
      </label>

      {normalized ? (
        <section className="space-y-2" aria-label="搜索结果">
          {results.length ? (
            <div className="overflow-hidden rounded-xl border bg-card">
              {results.map(({ category, leaf }) => (
                <Link
                  className="flex items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0 hover:bg-muted/50"
                  key={`${category.id}/${leaf.id}`}
                  hash={leaf.id}
                  to={`${basePath}/${category.id}`}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                    icon={leaf.icon}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{leaf.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {category.title} · {leaf.description}
                    </span>
                  </span>
                  <HugeiconsIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                    icon={ArrowRight01Icon}
                  />
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              没有找到匹配的设置
            </p>
          )}
        </section>
      ) : (
        <div className="space-y-5">
          {CATEGORIES.map((category) => (
            <section className="space-y-2" key={category.id}>
              <h2 className="px-1 text-xs font-medium text-muted-foreground">
                {category.title}
              </h2>
              <div className="overflow-hidden rounded-xl border bg-card">
                <Link
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50"
                  to={`${basePath}/${category.id}`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <HugeiconsIcon
                      aria-hidden="true"
                      className="size-4"
                      icon={category.icon}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {category.title}
                    </span>
                    <span className="block text-xs leading-5 text-muted-foreground">
                      {category.description}
                    </span>
                  </span>
                  <HugeiconsIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                    icon={ArrowRight01Icon}
                  />
                </Link>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

function SettingsDetail({
  basePath,
  data,
  segments,
  user,
}: {
  basePath: string
  data?: SettingsData
  segments: string[]
  user: CurrentUser
}) {
  const category = CATEGORIES.find((item) => item.id === segments[0])
  if (!category) return <SettingsNotFound basePath={basePath} />

  // 设置只保留两级：设置首页 → 分类页，分类内直接展示全部设置。
  return (
    <SettingsCategoryPage
      basePath={basePath}
      category={category}
      data={data}
      user={user}
    />
  )
}

function SettingsCategoryPage({
  basePath,
  category,
  data,
  user,
}: {
  basePath: string
  category: SettingsCategory
  data?: SettingsData
  user: CurrentUser
}) {
  const items = category.children.filter(
    (leaf) => !leaf.hiddenInList && isGithubVisible(leaf, data),
  )
  return (
    <>
      <SettingsDetailHeader
        backHref={basePath}
        crumbs={[{ label: '设置', href: basePath }, { label: category.title }]}
        title={category.title}
      />
      <div className="space-y-8">
        {items.map((leaf) => (
          <div className="scroll-mt-20" id={leaf.id} key={leaf.id}>
            {renderSettingsLeaf(leaf.view, data, user)}
          </div>
        ))}
      </div>
    </>
  )
}

function renderSettingsLeaf(
  view: string,
  data: SettingsData | undefined,
  user: CurrentUser,
) {
  switch (view) {
    case 'profile':
      return <ProfileSettings user={user} />
    case 'sign-in':
      return <GravlensSignInMethods data={data} user={user} />
    case 'password':
      return (
        <GravlensPasswordSettings
          user={{ id: user.id, name: user.name, email: user.email }}
        />
      )
    case 'delete':
      return <DeleteAccount user={user} />
    case 'interface':
      return <GravlensInterfacePreferences accountId={user.id} />
    case 'editing':
      return <GravlensEditingPreferences accountId={user.id} />
    case 'default-repository':
      return <GravlensDefaultRepositorySettings user={{ id: user.id }} />
    case 'installations':
      return <GravlensInstallations data={data} user={user} />
    case 'shared-projects':
      return <SharedProjects accountId={user.id} />
    default:
      return null
  }
}

function SettingsDetailHeader({
  backHref,
  crumbs,
  title,
}: {
  backHref: string
  crumbs: Array<{ label: string; href?: string }>
  title: string
}) {
  return (
    <header className="space-y-3">
      <Link
        className="inline-flex h-8 items-center gap-1.5 rounded-lg pr-2 text-sm text-muted-foreground hover:text-foreground"
        to={backHref}
      >
        <HugeiconsIcon
          aria-hidden="true"
          className="size-4"
          icon={ArrowLeft01Icon}
        />
        返回
      </Link>
      <nav
        aria-label="设置路径"
        className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground"
      >
        {crumbs.map((crumb, index) => (
          <span className="inline-flex items-center gap-1" key={crumb.label}>
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {crumb.href ? (
              <Link className="hover:text-foreground" to={crumb.href}>
                {crumb.label}
              </Link>
            ) : (
              <span>{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>
      <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
    </header>
  )
}

function SettingsNotFound({ basePath }: { basePath: string }) {
  return (
    <div className="space-y-4">
      <SettingsDetailHeader
        backHref={basePath}
        crumbs={[{ label: '设置', href: basePath }, { label: '页面不存在' }]}
        title="没有找到这个设置"
      />
      <Button asChild size="sm" variant="outline">
        <Link to={basePath}>回到设置</Link>
      </Button>
    </div>
  )
}

function GravlensSignInMethods({
  data,
  user,
}: {
  data?: SettingsData
  user: CurrentUser
}) {
  const queryClient = useQueryClient()
  const [disconnecting, setDisconnecting] = useState(false)
  const pathname =
    typeof window === 'undefined' ? '/settings' : window.location.pathname
  const { connecting, connectGithub } = useConnectGithub(user.id, pathname)

  async function disconnectGithub() {
    if (!window.confirm('确定要解除 GitHub 账号绑定吗？')) return
    if (!data?.githubAccountId) return
    setDisconnecting(true)
    try {
      const result = await authClient.unlinkAccount({
        accountId: data.githubAccountId,
      })
      if (result.error) throw result.error
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard() })
    } catch {
      window.alert('解除 GitHub 绑定失败，请稍后再试')
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="sign-in-methods-title">
      <h2 id="sign-in-methods-title" className="text-base font-medium">
        登录方式
      </h2>
      <div className="overflow-hidden rounded-xl border bg-card px-4">
        <div className={`${settingsRowClassName} border-b py-4`}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">邮箱</p>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {user.email.endsWith('@users.gravlens.local')
                ? '本地账号（用账号密码登录）'
                : user.email}
            </p>
          </div>
        </div>
        <div className={`${settingsRowClassName} py-4`}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">GitHub</p>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {data?.githubConnected
                ? user.githubUsername
                  ? `@${user.githubUsername}`
                  : '已连接'
                : '连接后可以访问你的 GitHub 仓库'}
            </p>
          </div>
          {data?.githubConnected ? (
            <div className="ml-auto flex items-center gap-1.5">
              {data.githubManageUrl ? (
                <Button asChild size="sm" variant="outline">
                  <a href={data.githubManageUrl} rel="noreferrer" target="_blank">
                    管理
                  </a>
                </Button>
              ) : null}
              <Button
                aria-busy={disconnecting}
                disabled={disconnecting}
                onClick={() => void disconnectGithub()}
                size="sm"
                variant="outline"
              >
                {disconnecting ? <Spinner aria-hidden="true" /> : null}
                解除绑定
              </Button>
            </div>
          ) : data?.githubAvailable ? (
            <Button
              aria-busy={connecting}
              className="ml-auto"
              disabled={connecting}
              onClick={() => void connectGithub()}
              size="sm"
              variant="outline"
            >
              {connecting ? <Spinner aria-hidden="true" /> : null}
              连接 GitHub
            </Button>
          ) : (
            <span className="ml-auto text-sm text-muted-foreground">
              暂不可用
            </span>
          )}
        </div>
      </div>
    </section>
  )
}

function GravlensInterfacePreferences({ accountId }: { accountId: string }) {
  const [motion, setMotion] = useState(() =>
    readLocalSetting('gravlens:motion', 'full'),
  )
  const [editorFont, setEditorFont] = useState(() =>
    readLocalSetting('gravlens:editor-font', 'medium'),
  )

  useEffect(() => {
    document.documentElement.classList.toggle(
      'gl-reduce-motion',
      motion === 'reduced',
    )
    writeLocalSetting('gravlens:motion', motion)
  }, [motion])

  useEffect(() => {
    if (editorFont === 'medium')
      document.documentElement.removeAttribute('data-gl-editor-font')
    else document.documentElement.dataset.glEditorFont = editorFont
    writeLocalSetting('gravlens:editor-font', editorFont)
  }, [editorFont])

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-labelledby="interface-theme-title">
        <h2 id="interface-theme-title" className="text-base font-medium">
          界面与主题
        </h2>
        <div className="divide-y overflow-hidden rounded-xl border bg-card px-4">
          <LanguagePreference accountId={accountId} />
          <ThemePreference />
          <Field
            className={`${settingsRowClassName} border-b py-4`}
            orientation="horizontal"
          >
            <FieldContent>
              <FieldLabel htmlFor="gravlens-motion">界面动效</FieldLabel>
              <FieldDescription id="gravlens-motion-description">
                精简模式会关闭大部分过渡和动画，仅在此浏览器生效。
              </FieldDescription>
            </FieldContent>
            <Select onValueChange={setMotion} value={motion}>
              <SelectTrigger
                aria-describedby="gravlens-motion-description"
                className="w-full justify-self-end"
                id="gravlens-motion"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="full">完整动效</SelectItem>
                <SelectItem value="reduced">精简动效</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field
            className={`${settingsRowClassName} py-4`}
            orientation="horizontal"
          >
            <FieldContent>
              <FieldLabel htmlFor="gravlens-editor-font">编辑器字号</FieldLabel>
              <FieldDescription id="gravlens-editor-font-description">
                调整正文编辑器和输入框里的字号，仅在此浏览器生效。
              </FieldDescription>
            </FieldContent>
            <Select onValueChange={setEditorFont} value={editorFont}>
              <SelectTrigger
                aria-describedby="gravlens-editor-font-description"
                className="w-full justify-self-end"
                id="gravlens-editor-font"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="small">小</SelectItem>
                <SelectItem value="medium">标准</SelectItem>
                <SelectItem value="large">大</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </section>
      <p className="px-1 text-xs text-muted-foreground">
        动效和编辑器字号只保存在当前浏览器。
      </p>
    </div>
  )
}

function GravlensEditingPreferences({ accountId }: { accountId: string }) {
  const preferences = useAccountPreferences(accountId)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 2400)
    return () => window.clearTimeout(timer)
  }, [message])
  return (
    <section className="space-y-3" aria-labelledby="editing-preferences-title">
      <h2 id="editing-preferences-title" className="text-base font-medium">
        编辑习惯
      </h2>
      <div className="overflow-hidden rounded-xl border bg-card px-4">
        <Field
          className={`${settingsRowClassName} py-4`}
          orientation="horizontal"
        >
          <FieldContent>
            <FieldLabel htmlFor="editing-translation">
              新翻译内容
            </FieldLabel>
            <FieldDescription id="editing-translation-description">
              创建另一种语言版本时，空白开始还是复制当前草稿。
            </FieldDescription>
          </FieldContent>
          <Select
            aria-busy={preferences.busy}
            disabled={!preferences.canSave || preferences.busy}
            onValueChange={(value) => {
              if (value !== 'ask' && value !== 'blank' && value !== 'copy')
                return
              void preferences.save({ newTranslations: value }).then((ok) => {
                if (ok) setMessage('已保存')
              })
            }}
            value={
              preferences.ready ? preferences.editing.newTranslations : ''
            }
          >
            <SelectTrigger
              aria-describedby="editing-translation-description"
              className="w-full justify-self-end"
              id="editing-translation"
            >
              <SelectValue
                placeholder={
                  preferences.error
                    ? '暂不可用'
                    : preferences.ready
                      ? undefined
                      : '正在读取…'
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ask">每次询问</SelectItem>
              <SelectItem value="blank">从空白开始</SelectItem>
              <SelectItem value="copy">复制当前语言</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>
      {preferences.error ? (
        <p className="px-1 text-sm text-destructive">无法读取编辑偏好</p>
      ) : null}
      {message ? (
        <p className="px-1 text-sm text-emerald-600 dark:text-emerald-400">
          {message}
        </p>
      ) : null}
    </section>
  )
}

function installationUrl(account: SettingsData['accounts'][number]) {
  return account.type === 'org'
    ? `https://github.com/organizations/${encodeURIComponent(account.login)}/settings/installations/${account.installationId}`
    : `https://github.com/settings/installations/${account.installationId}`
}

function GravlensInstallations({
  data,
  user,
}: {
  data?: SettingsData
  user: CurrentUser
}) {
  if (!data?.githubConnected) {
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        连接 GitHub 后才能查看 GitHub 安装。
      </div>
    )
  }
  const accounts = data.accounts ?? []
  return (
    <section className="space-y-3" aria-labelledby="installations-title">
      <h2 id="installations-title" className="text-base font-medium">
        GitHub 安装
      </h2>
      <div className="overflow-hidden rounded-xl border bg-card">
        {accounts.length ? (
          accounts.map((account) => (
            <div
              className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0"
              key={`${account.login}:${account.installationId}`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                {account.login.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{account.login}</p>
                <p className="text-xs text-muted-foreground">
                  {account.type === 'org' ? '组织' : '个人'}
                </p>
              </div>
              <Button asChild size="xs" variant="outline">
                <a
                  href={installationUrl(account)}
                  rel="noreferrer"
                  target="_blank"
                >
                  管理
                </a>
              </Button>
            </div>
          ))
        ) : (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            还没有 GitHub 安装。
          </div>
        )}
      </div>
      {data.githubAppInstallAvailable ? (
        <Button asChild size="sm" variant="outline">
          <a href="/api/github-app/install" rel="noreferrer" target="_blank">
            安装到另一个账号
          </a>
        </Button>
      ) : null}
      <p className="px-1 text-xs text-muted-foreground">
        当前账号：{user.name || user.email}
      </p>
    </section>
  )
}