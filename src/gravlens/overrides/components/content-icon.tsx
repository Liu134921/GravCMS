import { HugeiconsIcon } from '@hugeicons/react'
import { loadContentIconSync } from '#/lib/content-icon-loader'
import type { IconSvgElement } from '@hugeicons/react'

/** Site content icons are bundled locally so navigation paints without extra requests. */
export function ContentIcon({
  name,
  fallback: Fallback,
  className,
  'data-icon': position,
}: {
  name?: string
  fallback: IconSvgElement
  className?: string
  'data-icon'?: 'inline-start' | 'inline-end'
}) {
  const icon = name ? loadContentIconSync(name) : undefined
  return (
    <HugeiconsIcon
      icon={icon && icon.length > 0 ? icon : Fallback}
      className={className}
      data-icon={position}
      aria-hidden="true"
    />
  )
}