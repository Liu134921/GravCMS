import { HugeiconsIcon } from '@hugeicons/react'
import News01 from '@hugeicons/core-free-icons/News01Icon'
import Activity01 from '@hugeicons/core-free-icons/Activity01Icon'
import FolderKanban from '@hugeicons/core-free-icons/FolderKanbanIcon'
import FileStack from '@hugeicons/core-free-icons/FileStackIcon'

type IntroMeta = {
  icon: typeof News01
  tone: 'blue' | 'green' | 'peach' | 'mauve'
  description: string
}

const META: Record<string, IntroMeta> = {
  posts: {
    icon: News01,
    tone: 'blue',
    description: '写下完整的文章。发布后会出现在博客的文章列表中。',
  },
  dynamic: {
    icon: Activity01,
    tone: 'green',
    description: '随手记下的短动态，会按时间出现在博客里。',
  },
  projects: {
    icon: FolderKanban,
    tone: 'peach',
    description: '展示作品与进展，记录状态、链接和介绍。',
  },
}

export function CollectionIntro({
  name,
  label,
  path,
  count,
}: {
  name: string
  label: string
  path?: string
  count: number
}) {
  const meta = META[name] ?? {
    icon: FileStack,
    tone: 'mauve' as const,
    description: '管理这个合集下的所有条目。',
  }

  return (
    <section
      className={`collection-intro collection-intro--${meta.tone}`}
      aria-label={label}
    >
      <div className="collection-intro-icon">
        <HugeiconsIcon icon={meta.icon} aria-hidden="true" />
      </div>
      <div className="collection-intro-main">
        <h2>{label}</h2>
        <p>{meta.description}</p>
      </div>
      <div className="collection-intro-meta">
        <span className="collection-intro-count">
          <strong>{count}</strong> 个条目
        </span>
        {path ? (
          <span className="collection-intro-path">{path}</span>
        ) : null}
      </div>
    </section>
  )
}