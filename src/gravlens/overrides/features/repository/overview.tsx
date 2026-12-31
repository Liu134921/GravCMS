import { RepositoryContentTop } from '#/components/repository-content-top'
import {
  Trans as UiTrans,
  useLingui as useUiMessages,
} from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import Activity01 from '@hugeicons/core-free-icons/Activity01Icon'
import BookOpenText from '@hugeicons/core-free-icons/BookOpenTextIcon'
import FolderKanban from '@hugeicons/core-free-icons/FolderKanbanIcon'
import News01 from '@hugeicons/core-free-icons/News01Icon'
import Plus from '@hugeicons/core-free-icons/PlusIcon'
import QuillWrite02 from '@hugeicons/core-free-icons/QuillWrite02Icon'
import { TooltipProvider } from '#/components/ui/tooltip'
import { Button } from '#/components/ui/button'
import {
  RepositoryPageHeader,
  RepositoryPageTitle,
} from '#/components/repository-page-header'
import { OperationError } from '#/components/operation-error'
import { ActivityFeed } from '#/features/activity/activity-feed'
import { authenticationQueryOptions } from '#/client/queries/session'
import { repositoryQueryOptions } from '#/client/queries/repository'
import { getConfigurationNavigation } from '#/shared/configuration-navigation'
import { OverviewShortcuts } from './overview-shortcuts'
import { WritingHeatmap, useWritingStats } from './writing-heatmap'
import { OverviewLocalFiles } from './overview-local-files'
import { useOverviewFiles } from './use-overview-files'

function greetingForNow() {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '早上好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function RepositoryOverview({
  coordinates,
}: {
  coordinates: { owner: string; repo: string; branch: string }
}) {
  const { t: _t } = useUiMessages()

  const { data: auth } = useQuery(authenticationQueryOptions())
  const { data: workspace } = useQuery(repositoryQueryOptions(coordinates))
  const account = auth?.user?.id
  const local = useOverviewFiles(account, workspace?.source, coordinates)
  const configuration = workspace?.configuration?.object
  const navigation = configuration
    ? getConfigurationNavigation(configuration)
    : []
  const scope = JSON.stringify([account, workspace?.source, coordinates])
  const { stats } = useWritingStats(coordinates, navigation)
  const counts = stats?.collectionCounts ?? {}
  const displayName = auth?.user?.name ?? 'Grav'

  const now = new Date()
  const dateLabel = `${new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
  }).format(now)} · ${new Intl.DateTimeFormat('zh-CN', {
    weekday: 'long',
  }).format(now)}`

  const valueOrDash = (value: number | undefined) =>
    stats ? (value ?? 0).toLocaleString('zh-CN') : '—'

  const statCards = [
    {
      key: 'posts',
      label: '文章',
      hint: '已发布',
      value: valueOrDash(counts.posts),
      icon: News01,
      tone: 'blue',
      to: '/github/$owner/$repo/$branch/collection/$name' as const,
      name: 'posts',
    },
    {
      key: 'dynamic',
      label: '动态',
      hint: '短记录',
      value: valueOrDash(counts.dynamic),
      icon: Activity01,
      tone: 'green',
      to: '/github/$owner/$repo/$branch/collection/$name' as const,
      name: 'dynamic',
    },
    {
      key: 'projects',
      label: '项目',
      hint: '个作品',
      value: valueOrDash(counts.projects),
      icon: FolderKanban,
      tone: 'peach',
      to: '/github/$owner/$repo/$branch/collection/$name' as const,
      name: 'projects',
    },
    {
      key: 'words',
      label: '总字数',
      hint: stats ? `${stats.writingDays} 个写作日` : '累计写作',
      value: valueOrDash(stats?.totalWords),
      icon: BookOpenText,
      tone: 'mauve',
    },
  ]

  return (
    <div className="-m-4 md:-m-6">
      <RepositoryPageHeader>
        <RepositoryPageTitle>
          <UiTrans>Overview</UiTrans>
        </RepositoryPageTitle>
      </RepositoryPageHeader>
      <TooltipProvider>
        <div className="overview-page mx-auto max-w-5xl space-y-4 p-4 md:p-6">
          <RepositoryContentTop />
          <OperationError
            error={local.error}
            onRetry={() => void local.refetch()}
            retrying={local.isFetching}
            fallback={_t({
              message:
                'Local drafts could not be loaded. Keep any open editor tabs until you can save.',
            })}
          />

          <section className="overview-hero" aria-label="欢迎">
            <div className="overview-hero-main">
              <p className="overview-hero-eyebrow">{dateLabel}</p>
              <h2 className="overview-hero-title">
                {greetingForNow()}，{displayName}
              </h2>
              <p className="overview-hero-desc">
                继续写点什么，或者接着上次的内容看看。
              </p>
            </div>
            <div className="overview-hero-actions">
              <Button asChild size="sm">
                <Link
                  to="/github/$owner/$repo/$branch/collection/$name/new"
                  params={{ ...coordinates, name: 'posts' }}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={QuillWrite02}
                    className="size-4"
                    data-icon="inline-start"
                  />
                  写文章
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link
                  to="/github/$owner/$repo/$branch/collection/$name/new"
                  params={{ ...coordinates, name: 'dynamic' }}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={Plus}
                    className="size-4"
                    data-icon="inline-start"
                  />
                  发动态
                </Link>
              </Button>
            </div>
          </section>

          <section aria-label="内容概览" className="overview-stats">
            {statCards.map((stat) => {
              const Icon = stat.icon
              const content = (
                <>
                  <div className="overview-stat-top">
                    <span className="overview-stat-label">{stat.label}</span>
                    <span className="overview-stat-icon">
                      <HugeiconsIcon aria-hidden="true" icon={Icon} />
                    </span>
                  </div>
                  <div className="overview-stat-value">{stat.value}</div>
                  <div className="overview-stat-hint">{stat.hint}</div>
                </>
              )
              return stat.to ? (
                <Link
                  key={stat.key}
                  className={`overview-stat overview-stat--${stat.tone}`}
                  to={stat.to}
                  params={{ ...coordinates, name: stat.name }}
                  aria-label={`查看${stat.label}`}
                >
                  {content}
                </Link>
              ) : (
                <div
                  key={stat.key}
                  className={`overview-stat overview-stat--${stat.tone}`}
                >
                  {content}
                </div>
              )
            })}
          </section>

          <div className="overview-layout">
            <div className="overview-area overview-area-heatmap">
              <WritingHeatmap coordinates={coordinates} resources={navigation} />
            </div>
            <div className="overview-area overview-area-quick">
              {configuration ? (
                <OverviewShortcuts
                  configuration={configuration}
                  coordinates={coordinates}
                  runnableActions={workspace.runnableRepositoryActions}
                />
              ) : null}
            </div>
            <div className="overview-area overview-area-activity">
              <div className="overview-panel">
                <ActivityFeed
                  key={scope}
                  account={account}
                  coordinates={coordinates}
                  resources={navigation}
                  hideWhenEmpty={!configuration}
                />
              </div>
            </div>
            <div className="overview-area overview-area-local">
              {configuration ? (
                <section
                  className="overview-local-files"
                  aria-label={_t({ message: 'Recently visited and drafts' })}
                >
                  <OverviewLocalFiles
                    key={scope}
                    configuration={configuration}
                    resources={navigation}
                    visits={local.data?.visits ?? []}
                    drafts={local.data?.drafts ?? []}
                    loading={local.isPending}
                    failed={local.isError}
                  />
                </section>
              ) : null}
            </div>
          </div>
        </div>
      </TooltipProvider>
    </div>
  )
}
