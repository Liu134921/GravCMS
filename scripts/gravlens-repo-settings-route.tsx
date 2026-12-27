import { Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { pageTitle } from '#/lib/page-title'
import { accountSettingsQueryOptions } from '#/client/queries/session'
import { requireConfirmedProfile } from '#/features/account/require-profile'
import { GravlensSettingsCenter } from '#/features/settings/gravlens-settings-center'

export const Route = createFileRoute('/github/$owner/$repo/$branch/settings')({
  loader: async ({ context, location }) => {
    await requireConfirmedProfile(context.queryClient, location.href)
    void context.queryClient.prefetchQuery(accountSettingsQueryOptions())
  },
  component: SettingsRouteLayout,
  head: ({ params, match }) =>
    match.status === 'notFound' || match._notFound
      ? pageTitle('页面不存在', params)
      : pageTitle('设置', params),
})

function SettingsRouteLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  if (/\/settings\/?$/.test(pathname))
    return <GravlensSettingsCenter embedded />
  return <Outlet />
}
