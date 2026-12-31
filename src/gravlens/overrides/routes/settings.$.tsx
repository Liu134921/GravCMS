import { createFileRoute } from '@tanstack/react-router'
import { GravlensStandaloneSettings } from '#/features/settings/gravlens-settings-center'

export const Route = createFileRoute('/settings/$')({
  component: GravlensStandaloneSettings,
})
