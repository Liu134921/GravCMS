import { readAvatar } from '#/server/account/avatar'
import { RequestTooLarge } from '#/server/request-body'
import { Hono } from 'hono/quick'
import type { ApiEnvironment } from './shared'
import { validatedRead, validatedWrite, readRequestJson } from './shared'
import { localAccountsRequest } from '#/shared/requests/local-account'
import { deletedLocalAccounts } from '#/server/services/local-account-data'
import {
  parseProfileMutation,
  parseAccountDeletion,
  parseAccountId,
  parseSharedProjectLeave,
} from '#/shared/requests/account'
import { parsePreferencesUpdate } from '#/shared/account-preferences'
import {
  readSettings,
  saveProfile,
  deleteAccount,
  readPreferences,
  savePreferences,
  readSharedProjects,
  leaveProject,
} from '#/server/services/account'
import { parseLanguageUpdate } from '#/shared/requests/ui-language'
import { saveAccountLanguage } from '#/server/services/account-language'
import { sameOriginRequest } from '#/server/csrf'
import { first } from '#/server/db/sql'

const router = new Hono<ApiEnvironment>()

router.get('/api/avatars/:version', async (context) => {
  const services = context.env.getServices()
  const session = await services.getSession()
  const avatar =
    session?.user &&
    (await readAvatar(
      services,
      session.user.id,
      context.req.param('version'),
      context.req.query('grant'),
    ))
  if (!avatar)
    return new Response(null, {
      status: session?.user ? 404 : 401,
      headers: { 'cache-control': 'no-store' },
    })
  return new Response(avatar.bytes, {
    headers: {
      'content-type': avatar.type,
      'cache-control': 'private, max-age=60, must-revalidate',
      vary: 'Cookie',
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  })
})

router.get(
  '/api/account/settings',
  validatedRead(() => undefined, readSettings),
)

router.get(
  '/api/account/shared-projects',
  validatedRead(parseAccountId, readSharedProjects),
)

router.delete(
  '/api/account/shared-projects',
  validatedWrite(parseSharedProjectLeave, leaveProject),
)

router.patch(
  '/api/account',
  validatedWrite(parseProfileMutation, saveProfile, true),
)

router.delete(
  '/api/account',
  validatedWrite(parseAccountDeletion, deleteAccount),
)

router.get(
  '/api/account/preferences',
  validatedRead(parseAccountId, readPreferences),
)

router.patch(
  '/api/account/preferences',
  validatedWrite(parsePreferencesUpdate, savePreferences, true),
)

router.post('/api/account/deleted-local', async (context) => {
  if (!sameOriginRequest(context.req.raw, context.env.publicBaseUrl))
    return Response.json({ code: 'forbidden' }, { status: 403 })
  const parsed = localAccountsRequest.safeParse(
    await readRequestJson(context.req.raw).catch((error: unknown) => {
      if (error instanceof RequestTooLarge) throw error
      return null
    }),
  )
  if (!parsed.success)
    return Response.json({ code: 'invalid_request' }, { status: 400 })
  const services = context.env.getServices()
  return Response.json(
    await deletedLocalAccounts(
      services.database,
      services.configuration.auth.secret,
      parsed.data.receipts,
    ),
    { headers: { 'cache-control': 'no-store' } },
  )
})

router.patch('/api/account/language', async (context) => {
  if (!sameOriginRequest(context.req.raw, context.env.publicBaseUrl))
    return Response.json({ code: 'forbidden' }, { status: 403 })
  let input: ReturnType<typeof parseLanguageUpdate>
  try {
    input = parseLanguageUpdate(await readRequestJson(context.req.raw))
  } catch (error) {
    if (error instanceof RequestTooLarge) throw error
    return Response.json({ code: 'invalid_request' }, { status: 400 })
  }
  const services = context.env.getServices()
  const session = await services.getSession()
  if (!session?.user || session.user.id !== input.accountId)
    return Response.json({ code: 'account_changed' }, { status: 409 })
  const result = await saveAccountLanguage(services, input)
  await services.refreshSession()
  return Response.json(result, {
    headers: { 'cache-control': 'no-store' },
  })
})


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

export default router

/* pagescms-custom:default-repository-routes */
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
})
