import { useEffect, useState } from 'react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Spinner } from '#/components/ui/spinner'

export function GravlensPasswordSettings({
  user,
}: {
  user: { id: string; name: string; email: string }
}) {
  const [hasPassword, setHasPassword] = useState<boolean | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    void fetch('/api/account/password-state', {
      headers: { accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('load failed')
        const data = (await response.json()) as { hasPassword?: boolean }
        if (active) setHasPassword(Boolean(data.hasPassword))
      })
      .catch(() => {
        if (active) {
          setHasPassword(false)
          setError('暂时无法读取密码状态，请刷新后重试')
        }
      })
    return () => {
      active = false
    }
  }, [user.id])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy || hasPassword === null) return
    setError('')
    setSuccess('')
    if (hasPassword && !currentPassword) {
      setError('请输入当前密码')
      return
    }
    if (newPassword.length < 8) {
      setError('新密码至少 8 位')
      return
    }
    if (newPassword.length > 128) {
      setError('新密码不能超过 128 位')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的密码不一致')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          ...(hasPassword ? { currentPassword } : {}),
          newPassword,
          confirmPassword,
        }),
      })
      let data: { message?: string } = {}
      try {
        data = (await response.json()) as { message?: string }
      } catch {
        // ignore malformed error body
      }
      if (!response.ok) {
        setError(data.message || '密码修改失败，请稍后再试')
        return
      }
      setHasPassword(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('密码已更新')
    } catch {
      setError('网络异常，请稍后再试')
    } finally {
      setBusy(false)
    }
  }

  const username = user.name || user.email

  return (
    <section className="space-y-3" aria-labelledby="password-title">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 id="password-title" className="text-base font-medium">
          账号密码
        </h2>
      </div>
      <form
        className="space-y-4 overflow-hidden rounded-xl border bg-card p-4"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">当前账号</p>
            <p className="mt-0.5 truncate font-medium">{username}</p>
          </div>
          {hasPassword === null ? (
            <Spinner aria-label="读取密码状态" />
          ) : (
            <span className="shrink-0 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              {hasPassword ? '已设置密码' : '尚未设置密码'}
            </span>
          )}
        </div>

        {hasPassword ? (
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">当前密码</span>
            <Input
              autoComplete="current-password"
              disabled={busy}
              name="currentPassword"
              onChange={(event) => {
                setCurrentPassword(event.target.value)
                setError('')
                setSuccess('')
              }}
              placeholder="输入当前密码"
              type="password"
              value={currentPassword}
            />
          </label>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">
              {hasPassword ? '新密码' : '设置密码'}
            </span>
            <Input
              autoComplete="new-password"
              disabled={busy || hasPassword === null}
              name="newPassword"
              onChange={(event) => {
                setNewPassword(event.target.value)
                setError('')
                setSuccess('')
              }}
              placeholder="至少 8 位"
              type="password"
              value={newPassword}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">确认新密码</span>
            <Input
              autoComplete="new-password"
              disabled={busy || hasPassword === null}
              name="confirmPassword"
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                setError('')
                setSuccess('')
              }}
              placeholder="再输入一遍"
              type="password"
              value={confirmPassword}
            />
          </label>
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="text-sm text-[var(--chart-1)]" role="status">
            {success}
          </p>
        ) : null}

        <div className="flex justify-end">
          <Button
            disabled={busy || hasPassword === null}
            size="sm"
            type="submit"
          >
            {busy ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
            {hasPassword ? '修改密码' : '设置密码'}
          </Button>
        </div>
      </form>
    </section>
  )
}
