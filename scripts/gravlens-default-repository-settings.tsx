import { useEffect, useState } from 'react'
import { Spinner } from '#/components/ui/spinner'
import { Switch } from '#/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'

type DefaultRepository = { owner: string; repo: string }

type RepositoryOption = {
  owner: string
  repo: string
}

function repoKey(repository: { owner: string; repo: string }) {
  return `${repository.owner}/${repository.repo}`
}

function normalizeRepository(value: unknown): DefaultRepository | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Record<string, unknown>
  if (typeof candidate.owner !== 'string' || typeof candidate.repo !== 'string')
    return null
  const owner = candidate.owner.trim()
  const repo = candidate.repo.trim()
  return owner && repo ? { owner, repo } : null
}

async function readJson(url: string) {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return response.json() as Promise<unknown>
}

export function GravlensDefaultRepositorySettings({
  user,
}: {
  user: { id: string }
}) {
  const [loading, setLoading] = useState(true)
  const [reposLoading, setReposLoading] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [saved, setSaved] = useState<DefaultRepository | null>(null)
  const [selectedKey, setSelectedKey] = useState('')
  const [repos, setRepos] = useState<RepositoryOption[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setReposLoading(true)
    setError('')
    setMessage('')
    setSaved(null)
    setSelectedKey('')
    setEnabled(false)
    setRepos([])

    async function load() {
      let savedValue: DefaultRepository | null = null
      const settingsRequest = readJson('/api/account/default-repository')
        .then((data) => {
          const value = normalizeRepository(
            (data as { defaultRepository?: unknown })?.defaultRepository,
          )
          savedValue = value
          if (active) {
            setSaved(value)
            if (value) {
              setEnabled(true)
              setSelectedKey(repoKey(value))
            }
          }
        })
        .catch(() => {
          if (active) setError('暂时无法读取默认仓库设置')
        })
        .finally(() => {
          if (active) setLoading(false)
        })

      const reposRequest = (async () => {
        try {
          const dashboard = (await readJson('/api/dashboard')) as {
            accounts?: unknown
          }
          const accounts = Array.isArray(dashboard?.accounts)
            ? (dashboard.accounts as Record<string, unknown>[])
            : []
          const groups = await Promise.all(
            accounts.map(async (account) => {
              if (
                typeof account.login !== 'string' ||
                typeof account.installationId !== 'number'
              )
                return []
              const query = new URLSearchParams({
                login: account.login,
                type: typeof account.type === 'string' ? account.type : 'user',
                repositorySelection:
                  typeof account.repositorySelection === 'string'
                    ? account.repositorySelection
                    : 'selected',
                installationId: String(account.installationId),
                keyword: '',
              })
              try {
                const list = await readJson(`/api/repositories?${query}`)
                return Array.isArray(list)
                  ? (list as Record<string, unknown>[])
                  : []
              } catch {
                return []
              }
            }),
          )
          if (!active) return
          const seen = new Set<string>()
          const options: RepositoryOption[] = []
          const add = (candidate: { owner: string; repo: string }) => {
            const normalized = normalizeRepository(candidate)
            if (!normalized) return
            const key = repoKey(normalized)
            if (seen.has(key)) return
            seen.add(key)
            options.push(normalized)
          }
          for (const group of groups) {
            for (const row of group) {
              if (
                typeof row.owner === 'string' &&
                typeof row.repo === 'string'
              )
                add({ owner: row.owner, repo: row.repo })
            }
          }
          await settingsRequest
          // 已保存的仓库即使暂时不在列表里也保留为可选项。
          if (savedValue) add(savedValue)
          options.sort((left, right) =>
            repoKey(left).localeCompare(repoKey(right)),
          )
          setRepos(options)
        } catch {
          // 仓库列表读取失败时仍保留已保存设置。
        } finally {
          if (active) setReposLoading(false)
        }
      })()

      await Promise.all([settingsRequest, reposRequest])
    }

    void load()
    return () => {
      active = false
    }
  }, [user.id])

  async function persist(next: DefaultRepository | null) {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/account/default-repository', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
        },
        body: JSON.stringify(
          next
            ? { owner: next.owner, repo: next.repo }
            : { defaultRepository: null },
        ),
      })
      const data = (await response.json().catch(() => ({}))) as {
        message?: string
        defaultRepository?: unknown
      }
      if (!response.ok) {
        throw new Error(data.message || '保存失败，请稍后再试')
      }
      const savedValue = normalizeRepository(data.defaultRepository)
      setSaved(savedValue)
      setSelectedKey(savedValue ? repoKey(savedValue) : '')
      setMessage(savedValue ? '已保存，打开 CMS 时会直接进入这个仓库' : '已关闭默认仓库')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败，请稍后再试')
      setSelectedKey(saved ? repoKey(saved) : '')
      setEnabled(Boolean(saved))
    } finally {
      setSaving(false)
    }
  }

  function handleToggle(next: boolean) {
    setMessage('')
    setError('')
    if (next) {
      setEnabled(true)
      if (selectedKey) {
        const option = repos.find((repo) => repoKey(repo) === selectedKey)
        if (option) void persist(option)
      }
      return
    }
    setEnabled(false)
    setSelectedKey('')
    if (saved) void persist(null)
  }

  function handleSelect(key: string) {
    setSelectedKey(key)
    const option = repos.find((repo) => repoKey(repo) === key)
    if (option) void persist(option)
  }

  return (
    <section className="space-y-3" aria-labelledby="default-repository-title">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 id="default-repository-title" className="text-base font-medium">
          默认仓库
        </h2>
        {loading ? <Spinner aria-label="读取默认仓库设置" /> : null}
      </div>
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">打开 CMS 时直接进入仓库</p>
            <p className="text-xs leading-5 text-muted-foreground">
              开启并指定仓库后，登录或访问根地址会跳过仓库列表，直接进入该仓库的概览。关闭后显示仓库列表。
            </p>
          </div>
          <Switch
            aria-label="启用默认仓库"
            checked={enabled}
            disabled={loading || saving}
            onCheckedChange={handleToggle}
          />
        </div>

        {enabled ? (
          <div className="space-y-2 border-t pt-4">
            <label
              className="text-sm font-medium"
              htmlFor="default-repository-select"
            >
              默认显示的仓库
            </label>
            {reposLoading ? (
              <div className="flex h-9 items-center gap-2 text-sm text-muted-foreground">
                <Spinner aria-hidden="true" />
                正在读取可访问的仓库…
              </div>
            ) : repos.length ? (
              <Select
                disabled={saving}
                onValueChange={handleSelect}
                value={selectedKey}
              >
                <SelectTrigger className="w-full" id="default-repository-select">
                  <SelectValue placeholder="选择一个仓库" />
                </SelectTrigger>
                <SelectContent>
                  {repos.map((repo) => {
                    const key = repoKey(repo)
                    return (
                      <SelectItem key={key} value={key}>
                        {repo.owner} / {repo.repo}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm leading-5 text-muted-foreground">
                还没有可访问的仓库。先绑定 GitHub 账号并授权仓库，或加入一个协作项目后再回来设置。
              </p>
            )}
            {enabled && !selectedKey && repos.length ? (
              <p className="text-xs text-muted-foreground">
                选择一个仓库并保存后生效。
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-[var(--chart-1)]" role="status">
            {message}
          </p>
        ) : null}
        {saving ? (
          <p className="text-xs text-muted-foreground" role="status">
            正在保存…
          </p>
        ) : null}
      </div>
    </section>
  )
}