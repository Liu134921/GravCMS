import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { getCollection } from '#/client/api/collections'
import { readEntry } from '#/client/api/entries'
import { Card, CardContent, CardHeader } from '#/components/ui/card'

type Coordinates = {
  owner: string
  repo: string
  branch: string
  repoId?: string
}

type ContentResource = {
  type: string
  name: string
}

type CollectionFile = {
  type: 'file'
  name: string
  path: string
  fields?: unknown
  sha?: string
}

type DayCell = {
  date: string
  words: number
  level: number
}

export type HeatmapStats = {
  totalWords: number
  entryCount: number
  writingDays: number
  collectionCounts: Record<string, number>
  cells: DayCell[]
  daily: Record<string, number>
  maxWords: number
}

type StoredHeatmap = {
  version: number
  savedAt: number
  stats: HeatmapStats
  entryWords?: Record<string, number>
}

type HeatmapFile = {
  collection: string
  path: string
  filename: string
  fields: Record<string, unknown>
  sha?: string
}

const STORAGE_VERSION = 4
const MAX_CONCURRENT_ENTRIES = 4

function stripFrontmatter(source: string) {
  return source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
}

function countWords(source: string) {
  let text = stripFrontmatter(source)
  text = text.replace(/```[\s\S]*?```/g, ' ')
  text = text.replace(/~~~[\s\S]*?~~~/g, ' ')
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  text = text.replace(/<[^>]+>/g, ' ')
  text = text.replace(/https?:\/\/\S+/g, ' ')
  const cjk = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0
  const latin =
    text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)?.length ?? 0
  return cjk + latin
}

function dateKey(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'string') {
    const match = /(\d{4}-\d{2}-\d{2})/.exec(value)
    if (match) return match[1]
  }
  return null
}

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date: Date, amount: number) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + amount)
  return next
}

function startOfWeek(date: Date) {
  const day = (date.getDay() + 6) % 7
  return addDays(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    -day,
  )
}

function levelFor(words: number, max: number) {
  if (words <= 0) return 0
  return Math.max(1, Math.min(4, Math.ceil((words / Math.max(1, max)) * 4)))
}

function fieldsRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function fileCacheKey(file: Pick<HeatmapFile, 'collection' | 'path' | 'sha'>) {
  return `${file.collection}\n${file.path}\n${file.sha ?? ''}`
}

function readStored(storageKey: string): StoredHeatmap | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredHeatmap
    if (
      !parsed ||
      parsed.version !== STORAGE_VERSION ||
      !parsed.stats ||
      !Array.isArray(parsed.stats.cells) ||
      !parsed.stats.daily ||
      typeof parsed.stats.daily !== 'object'
    )
      return null
    return parsed
  } catch {
    return null
  }
}

function writeStored(storageKey: string, value: StoredHeatmap) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value))
  } catch {
    // Storage is a cache only; quota or private mode failures are ignored.
  }
}

function computeStats(files: HeatmapFile[], words: number[]): HeatmapStats {
  const daily = new Map<string, number>()
  const collectionCounts: Record<string, number> = {}
  let total = 0
  let count = 0

  files.forEach((file, index) => {
    const wordCount = words[index] ?? 0
    total += wordCount
    count += 1
    collectionCounts[file.collection] =
      (collectionCounts[file.collection] ?? 0) + 1
    const key =
      dateKey(file.fields.published) ??
      dateKey(file.fields.date) ??
      dateKey(file.fields.updated) ??
      dateKey(file.filename)
    if (key) daily.set(key, (daily.get(key) ?? 0) + wordCount)
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(today)
  start.setDate(start.getDate() - 364)
  start.setDate(start.getDate() - start.getDay())

  const max = Math.max(1, ...daily.values())
  const dayCells: DayCell[] = []
  for (
    const cursor = new Date(start);
    cursor <= today;
    cursor.setDate(cursor.getDate() + 1)
  ) {
    const date = localDateKey(cursor)
    const dayWords = daily.get(date) ?? 0
    dayCells.push({
      date,
      words: dayWords,
      level: levelFor(dayWords, max),
    })
  }

  return {
    totalWords: total,
    entryCount: count,
    writingDays: [...daily.values()].filter((value) => value > 0).length,
    collectionCounts,
    cells: dayCells,
    daily: Object.fromEntries(daily),
    maxWords: max,
  }
}

async function loadWritingStats(
  coordinates: Coordinates,
  collections: string[],
  storageKey: string,
): Promise<HeatmapStats> {
  const stored = readStored(storageKey)
  const entryWords: Record<string, number> = { ...(stored?.entryWords ?? {}) }

  const collectionContents = await Promise.all(
    collections.map(async (name) => ({
      name,
      data: await getCollection({ ...coordinates, name }),
    })),
  )

  const files: HeatmapFile[] = []
  for (const { name, data } of collectionContents) {
    for (const entry of (data.contents ?? []) as CollectionFile[]) {
      if (entry.type !== 'file') continue
      const fields = fieldsRecord(entry.fields)
      // 草稿不参与统计，直接跳过，不再浪费一次文件请求。
      if (fields.draft === true) continue
      files.push({
        collection: name,
        path: entry.path,
        filename: entry.name,
        fields,
        sha: entry.sha,
      })
    }
  }

  const words = new Array<number>(files.length).fill(0)
  let cursor = 0
  const worker = async () => {
    while (true) {
      const index = cursor++
      if (index >= files.length) return
      const file = files[index]
      const cacheKey = fileCacheKey(file)
      const cached = file.sha ? entryWords[cacheKey] : undefined
      if (typeof cached === 'number') {
        words[index] = cached
        continue
      }
      const entry = await readEntry({
        owner: coordinates.owner,
        repo: coordinates.repo,
        branch: coordinates.branch,
        repoId: coordinates.repoId,
        name: file.collection,
        path: file.path,
      })
      const source =
        typeof (entry as { source?: unknown } | undefined)?.source === 'string'
          ? ((entry as { source: string }).source ?? '')
          : ''
      const wordCount = countWords(source)
      words[index] = wordCount
      if (file.sha) entryWords[cacheKey] = wordCount
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(MAX_CONCURRENT_ENTRIES, files.length) },
      () => worker(),
    ),
  )

  const alive = new Set(
    files.filter((file) => file.sha).map((file) => fileCacheKey(file)),
  )
  for (const key of Object.keys(entryWords)) {
    if (!alive.has(key)) delete entryWords[key]
  }

  const stats = computeStats(files, words)
  writeStored(storageKey, {
    version: STORAGE_VERSION,
    savedAt: Date.now(),
    stats,
    entryWords,
  })
  return stats
}

export function useWritingStats(
  coordinates: Coordinates,
  resources: readonly ContentResource[],
) {
  const collections = useMemo(
    () =>
      [
        ...new Set(
          resources
            .filter((item) => item.type === 'collection')
            .map((item) => item.name),
        ),
      ].sort(),
    [resources],
  )
  const collectionsKey = collections.join(',')
  const storageKey = `pagescms:writing-heatmap:v${STORAGE_VERSION}:${coordinates.owner}/${coordinates.repo}/${coordinates.branch}`
  const cached = useMemo(() => readStored(storageKey), [storageKey])

  const query = useQuery({
    queryKey: [
      'writing-heatmap',
      coordinates.owner,
      coordinates.repo,
      coordinates.branch,
      coordinates.repoId ?? '',
      collectionsKey,
    ],
    queryFn: () => loadWritingStats(coordinates, collections, storageKey),
    enabled: collections.length > 0,
    initialData: cached?.stats,
    initialDataUpdatedAt: cached?.savedAt,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  })

  const stats = query.data
  return {
    collections,
    stats,
    loading: query.isPending && !stats,
    failed: query.isError && !stats,
  }
}

type HeatmapDay = {
  date: string
  words: number
  level: number
}

type RecentHeatmap = {
  cells: HeatmapDay[]
  total: number
  writingDays: number
  max: number
  peakDate: string | null
  start: Date
  end: Date
}

// GitHub 贡献图：固定 7 行（周一到周日），每列一周，只排到当天。
function buildRecentHeatmap(daily: Record<string, number>): RecentHeatmap {
  const now = new Date()
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = addDays(startOfWeek(end), -52 * 7)
  const raw: Array<{ date: string; words: number }> = []
  let cursor = new Date(start)
  while (cursor <= end) {
    const date = localDateKey(cursor)
    raw.push({ date, words: daily[date] ?? 0 })
    cursor = addDays(cursor, 1)
  }
  const max = Math.max(0, ...raw.map((day) => day.words))
  const cells = raw.map((day) => ({
    ...day,
    level: levelFor(day.words, Math.max(1, max)),
  }))
  const peak = cells.find((day) => day.words === max && max > 0)
  return {
    cells,
    total: cells.reduce((sum, day) => sum + day.words, 0),
    writingDays: cells.filter((day) => day.words > 0).length,
    max,
    peakDate: peak?.date ?? null,
    start,
    end,
  }
}

function formatDayTitle(date: string, words: number) {
  const [, month, day] = date.split('-').map(Number)
  return words > 0
    ? `${month}月${day}日：${words.toLocaleString('zh-CN')} 字`
    : `${month}月${day}日：未写`
}

function ContributionHeatmap({
  cells,
  label,
  variant,
}: {
  cells: HeatmapDay[]
  label: string
  variant: 'overview'
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [cells])

  return (
    <div className={`heatmap-contrib heatmap-contrib--${variant}`}>
      <div className="heatmap-scroll" ref={scrollRef}>
        <div aria-label={label} className="heatmap-grid" role="img">
          {cells.map((cell) => (
            <span
              aria-label={formatDayTitle(cell.date, cell.words)}
              className="heatmap-grid-cell"
              data-level={cell.level}
              key={cell.date}
              title={formatDayTitle(cell.date, cell.words)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export function WritingHeatmap({
  coordinates,
  resources,
}: {
  coordinates: Coordinates
  resources: readonly ContentResource[]
}) {
  const { collections, stats, loading, failed } = useWritingStats(
    coordinates,
    resources,
  )
  if (!collections.length) return null

  const summary = buildRecentHeatmap(stats?.daily ?? {})
  const entryCount = stats?.entryCount ?? 0

  return (
    <Card aria-label="写作热力图" className="gap-4" role="region">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <h2 className="text-base font-medium">写作热力图</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            近一年 · 写作 {summary.writingDays} 天
          </p>
        </div>
        <span className="overview-muted-pill shrink-0">共 {entryCount} 条</span>
      </CardHeader>
      <CardContent className="space-y-3">
        {failed ? (
          <p className="text-sm text-muted-foreground">写作统计加载失败。</p>
        ) : loading ? (
          <div
            aria-label="正在加载写作统计"
            className="h-[110px] w-full animate-pulse rounded-md bg-muted"
          />
        ) : (
          <ContributionHeatmap
            cells={summary.cells}
            label="近一年写作热力图"
            variant="overview"
          />
        )}
        <div className="writing-heatmap-footer">
          <div className="writing-heatmap-meta">
            <span>
              近一年 <strong>{summary.total.toLocaleString('zh-CN')}</strong> 字
            </span>
            <span>
              单日最多 <strong>{summary.max.toLocaleString('zh-CN')}</strong> 字
            </span>
          </div>
          <div className="writing-heatmap-legend flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
            <span>少</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span
                aria-hidden="true"
                className="writing-heatmap-cell"
                data-level={level}
                key={level}
              />
            ))}
            <span>多</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
