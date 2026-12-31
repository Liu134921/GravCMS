import { accountTitle } from '#/features/account/account-messages'
import { translateMessage } from '#/i18n/message'
import { GravlensStandaloneSettings } from '#/features/settings/gravlens-settings-center'
import { authenticationQueryOptions } from '#/client/queries/session'
import { readRecentRepositories } from '#/features/dashboard/recent-repositories'
import { pageTitle } from '#/lib/page-title'
import {
  createFileRoute,
  redirect,
  lazyRouteComponent,
} from '@tanstack/react-router'

import { accountSettingsQueryOptions } from '#/client/queries/session'
import { requireConfirmedProfile } from '#/features/account/require-profile'

export const Route = createFileRoute('/settings')({
  loader: async ({ context, location }) => {
    try {
      await requireConfirmedProfile(context.queryClient, location.href)
      void context.queryClient.prefetchQuery(accountSettingsQueryOptions())
      if (typeof window !== 'undefined') {
        const auth = context.queryClient.getQueryData(
          authenticationQueryOptions().queryKey,
        )
        const recent = auth?.user
          ? readRecentRepositories(auth.user.id)[0]
          : undefined
        if (recent)
          throw redirect({
            href: `/github/${encodeURIComponent(recent.owner)}/${encodeURIComponent(recent.repo)}/${encodeURIComponent(recent.branch)}/settings`,
            replace: true,
          })
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'Authentication required'
      ) {
        throw redirect({
          href: `/sign-in?redirect=${encodeURIComponent(location.href)}`,
        })
      }
      throw error
    }
  },
  pendingMs: 100,
  pendingComponent: lazyRouteComponent(
    () => import('#/features/settings/user-settings-skeleton'),
    'UserSettingsSkeleton',
  ),
  component: GravlensStandaloneSettings,
  head: ({ matches }) =>
    pageTitle(translateMessage(matches[0].context.i18n, accountTitle)),
})
