import { ICON_NAME_PATTERN } from '#/lib/icon-name'
import type { IconSvgElement } from '@hugeicons/react'
import Activity01Icon from '@hugeicons/core-free-icons/Activity01Icon'
import FolderKanbanIcon from '@hugeicons/core-free-icons/FolderKanbanIcon'
import Home01Icon from '@hugeicons/core-free-icons/Home01Icon'
import Image01Icon from '@hugeicons/core-free-icons/Image01Icon'
import ImagesIcon from '@hugeicons/core-free-icons/ImagesIcon'
import Link02Icon from '@hugeicons/core-free-icons/Link02Icon'
import Megaphone01Icon from '@hugeicons/core-free-icons/Megaphone01Icon'
import Message01Icon from '@hugeicons/core-free-icons/Message01Icon'
import News01Icon from '@hugeicons/core-free-icons/News01Icon'
import Settings02Icon from '@hugeicons/core-free-icons/Settings02Icon'
import UserCircleIcon from '@hugeicons/core-free-icons/UserCircleIcon'

const icons: Record<string, IconSvgElement> = {
  Activity01Icon,
  FolderKanbanIcon,
  Home01Icon,
  Image01Icon,
  ImagesIcon,
  Link02Icon,
  Megaphone01Icon,
  Message01Icon,
  News01Icon,
  Settings02Icon,
  UserCircleIcon,
}

const aliases: Record<string, string> = {
  'book-open': 'BookOpen01Icon',
  'folder-open': 'Folder02Icon',
}

function resolveName(name: string) {
  const title = name.replace(
    /(^|-)([a-z])/g,
    (_match, _separator: string, letter: string) => letter.toUpperCase(),
  )
  const canonical = Object.hasOwn(aliases, name) ? aliases[name] : title
  return canonical.endsWith('Icon') ? canonical : `${canonical}Icon`
}

export function loadContentIconSync(
  name: string,
): IconSvgElement | undefined {
  if (!ICON_NAME_PATTERN.test(name)) return undefined
  return icons[resolveName(name)]
}

export function loadContentIcon(
  name: string,
): Promise<IconSvgElement | undefined> {
  return Promise.resolve(loadContentIconSync(name))
}