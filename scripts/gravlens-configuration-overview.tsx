import { Link } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import FileStackIcon from '@hugeicons/core-free-icons/FileStackIcon'
import FileTextIcon from '@hugeicons/core-free-icons/FileTextIcon'
import { ContentIcon } from '#/components/content-icon'
import { Button } from '#/components/ui/button'
import { readYamlSource } from '#/shared/configuration-yaml'

type ConfigField = { name?: unknown; label?: unknown }
type ConfigContent = {
  name?: unknown
  label?: unknown
  type?: unknown
  path?: unknown
  icon?: unknown
  fields?: unknown
}
type ConfigMedia = {
  name?: unknown
  label?: unknown
  input?: unknown
  output?: unknown
}

export function GravlensConfigurationOverview({
  owner,
  repo,
  branch,
  source,
  onOpenAdvanced,
}: {
  owner: string
  repo: string
  branch: string
  source: string
  onOpenAdvanced: () => void
}) {
  const parsed = readYamlSource(source)
  const config = (parsed.configuration ?? {}) as {
    content?: unknown
    media?: unknown
  }
  const hasError = parsed.diagnostics.some((item) => item.severity === 'error')
  const content = (Array.isArray(config.content) ? config.content : []).filter(
    (item): item is ConfigContent => Boolean(item && typeof item === 'object'),
  )
  const media = (Array.isArray(config.media) ? config.media : []).filter(
    (item): item is ConfigMedia => Boolean(item && typeof item === 'object'),
  )

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              简单模式
            </p>
            <h2 className="mt-1 text-xl font-medium tracking-tight">
              不用改代码，日常内容已经配好
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
              写文章、发动态、改项目或页面内容，直接打开下面的栏目就行。只有调整栏目结构、路径或字段时，才需要高级 YAML。
            </p>
          </div>
          <span
            className="shrink-0 rounded-full border px-2.5 py-1 text-xs text-muted-foreground"
            data-state={hasError ? 'error' : 'ok'}
          >
            {hasError ? '配置有错误' : '配置正常'}
          </span>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="config-content-title">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="config-content-title" className="text-base font-medium">
              内容栏目
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              平时编辑内容从这里进入。
            </p>
          </div>
          <span className="shrink-0 text-sm text-muted-foreground">
            {content.length} 个
          </span>
        </div>

        {content.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {content.map((item, index) => {
              const name =
                typeof item.name === 'string' && item.name
                  ? item.name
                  : `content-${index + 1}`
              const label =
                typeof item.label === 'string' && item.label
                  ? item.label
                  : name
              const isFile = item.type === 'file'
              const fields = (
                Array.isArray(item.fields) ? item.fields : []
              ).filter(
                (field): field is ConfigField =>
                  Boolean(field && typeof field === 'object'),
              )
              const fieldLabels = fields
                .map((field) =>
                  typeof field.label === 'string' && field.label
                    ? field.label
                    : typeof field.name === 'string'
                      ? field.name
                      : '',
                )
                .filter(Boolean)

              return (
                <article
                  className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4"
                  key={`${name}-${index}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/60 text-foreground/80">
                      {typeof item.icon === 'string' && item.icon ? (
                        <ContentIcon
                          className="size-[18px]"
                          fallback={isFile ? FileTextIcon : FileStackIcon}
                          name={item.icon}
                        />
                      ) : (
                        <HugeiconsIcon
                          aria-hidden="true"
                          className="size-[18px]"
                          icon={isFile ? FileTextIcon : FileStackIcon}
                        />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-medium">{label}</h3>
                        <span className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">
                          {isFile ? '固定页面' : '内容合集'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {isFile
                          ? '单独一个页面，直接编辑页面内容和字段。'
                          : '可以持续新建、编辑和整理内容。'}
                      </p>
                    </div>
                  </div>

                  {fieldLabels.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {fieldLabels.slice(0, 6).map((fieldLabel) => (
                        <span
                          className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                          key={fieldLabel}
                        >
                          {fieldLabel}
                        </span>
                      ))}
                      {fieldLabels.length > 6 ? (
                        <span className="px-1 py-0.5 text-xs text-muted-foreground">
                          +{fieldLabels.length - 6}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-auto flex justify-end pt-1">
                    <Button asChild size="sm" variant="outline">
                      <Link
                        params={{ owner, repo, branch, name }}
                        to={
                          isFile
                            ? '/github/$owner/$repo/$branch/file/$name'
                            : '/github/$owner/$repo/$branch/collection/$name'
                        }
                      >
                        打开{label}
                      </Link>
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            还没有内容栏目。需要时可以打开高级配置添加。
          </div>
        )}
      </section>

      {media.length ? (
        <section className="space-y-3" aria-labelledby="config-media-title">
          <div>
            <h2 id="config-media-title" className="text-base font-medium">
              图片存放位置
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              上传图片时会自动放到这些位置，一般不用改。
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            {media.map((item, index) => {
              const name =
                typeof item.name === 'string' && item.name
                  ? item.name
                  : `media-${index + 1}`
              const label =
                typeof item.label === 'string' && item.label
                  ? item.label
                  : name
              const input = typeof item.input === 'string' ? item.input : ''
              const output = typeof item.output === 'string' ? item.output : ''
              return (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 text-sm last:border-b-0"
                  key={`${name}-${index}`}
                >
                  <span className="font-medium">{label}</span>
                  <span className="min-w-0 break-all text-right text-xs text-muted-foreground">
                    {input}
                    {output ? ` → ${output}` : ''}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3 rounded-xl border border-dashed bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-medium">高级 YAML 配置</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            只有改栏目路径、字段或高级选项时才需要，平时不用打开。
          </p>
        </div>
        <Button
          className="shrink-0"
          onClick={onOpenAdvanced}
          size="sm"
          type="button"
          variant="outline"
        >
          打开高级配置
        </Button>
      </section>
    </div>
  )
}
