import { createFileRoute } from '@tanstack/react-router'
import { GravlensSettingsCenter } from '#/features/settings/gravlens-settings-center'

export const Route = createFileRoute(
  '/github/$owner/$repo/$branch/settings/$',
)({
  component: () => <GravlensSettingsCenter embedded />,
})
