import { useMemo, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon'
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon'
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'

type Props = {
  id?: string
  value?: string
  time?: boolean
  min?: string
  max?: string
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  invalid?: boolean
  describedBy?: string
  onChange: (value: string) => void
}

type Parts = { y: number; m: number; d: number; hh: number; mm: number }

const pad = (n: number) => String(n).padStart(2, '0')
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 60 }, (_, i) => i)

function todayParts(): Parts {
  const now = new Date()
  return {
    y: now.getFullYear(),
    m: now.getMonth(),
    d: now.getDate(),
    hh: now.getHours(),
    mm: now.getMinutes(),
  }
}

function parse(value: string | undefined): Parts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value || '')
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2]) - 1
  const d = Number(match[3])
  const date = new Date(y, m, d)
  if (date.getFullYear() !== y || date.getMonth() !== m || date.getDate() !== d) return null
  return {
    y,
    m,
    d,
    hh: match[4] !== undefined ? Number(match[4]) : 0,
    mm: match[4] !== undefined ? Number(match[5]) : 0,
  }
}

function format(parts: Parts, time?: boolean) {
  const day = `${parts.y}-${pad(parts.m + 1)}-${pad(parts.d)}`
  return time ? `${day}T${pad(parts.hh)}:${pad(parts.mm)}` : day
}

function dayKey(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`
}

export function GravlensDatePicker({
  id,
  value = '',
  time = false,
  min,
  max,
  disabled,
  readOnly,
  required,
  invalid,
  describedBy,
  onChange,
}: Props) {
  const parsed = parse(value)
  const today = todayParts()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => {
    const start = parsed ?? today
    return { y: start.y, m: start.m }
  })

  const minDay = typeof min === 'string' ? min.slice(0, 10) : ''
  const maxDay = typeof max === 'string' ? max.slice(0, 10) : ''
  const display = parsed
    ? `${parsed.y}年${parsed.m + 1}月${parsed.d}日${time ? ` ${pad(parsed.hh)}:${pad(parsed.mm)}` : ''}`
    : time
      ? '选择日期和时间'
      : '选择日期'

  const cells = useMemo(() => {
    const firstWeekday = (new Date(view.y, view.m, 1).getDay() + 6) % 7
    const total = new Date(view.y, view.m + 1, 0).getDate()
    const result: Array<number | null> = []
    for (let i = 0; i < firstWeekday; i += 1) result.push(null)
    for (let d = 1; d <= total; d += 1) result.push(d)
    while (result.length % 7 !== 0) result.push(null)
    return result
  }, [view.y, view.m])

  function shiftMonth(delta: number) {
    const next = new Date(view.y, view.m + delta, 1)
    setView({ y: next.getFullYear(), m: next.getMonth() })
  }

  function isDayDisabled(day: number) {
    const key = dayKey(view.y, view.m, day)
    return (minDay && key < minDay) || (maxDay && key > maxDay)
  }

  function pickDay(day: number) {
    if (isDayDisabled(day)) return
    const base = parsed ?? today
    const next = { ...base, y: view.y, m: view.m, d: day }
    onChange(format(next, time))
    if (!time) setOpen(false)
  }

  function setTime(hh: number, mm: number) {
    const base = parsed ?? { ...today, y: view.y, m: view.m, d: 1 }
    onChange(format({ ...base, hh, mm }, true))
  }

  function pickToday() {
    onChange(format(today, time))
    if (!time) setOpen(false)
  }

  const selectedBase = parsed ?? today

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const start = parsed ?? today
          setView({ y: start.y, m: start.m })
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <button
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          className={`flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border bg-transparent px-3 text-left text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 ${
            invalid ? 'border-destructive' : 'border-input'
          } ${readOnly ? 'cursor-default opacity-70' : 'cursor-pointer hover:border-ring/60'}`}
          data-slot="input"
          disabled={disabled || readOnly}
          id={id}
          type="button"
        >
          <HugeiconsIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" icon={Calendar03Icon} />
          <span className={`min-w-0 flex-1 truncate ${parsed ? '' : 'text-muted-foreground'}`}>{display}</span>
          <span aria-hidden="true" className="text-xs text-muted-foreground">▾</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        sideOffset={8}
        className="gravlens-date-popover w-[19.5rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border/70 bg-popover p-3 text-popover-foreground shadow-xl"
      >
        <div className="flex items-center justify-between">
          <button
            aria-label="上个月"
            className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => shiftMonth(-1)}
            type="button"
          >
            <HugeiconsIcon aria-hidden="true" className="size-4" icon={ArrowLeft01Icon} />
          </button>
          <div className="text-sm font-semibold tracking-tight">
            {view.y}年{view.m + 1}月
          </div>
          <button
            aria-label="下个月"
            className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => shiftMonth(1)}
            type="button"
          >
            <HugeiconsIcon aria-hidden="true" className="size-4" icon={ArrowRight01Icon} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] text-muted-foreground">
          {WEEKDAYS.map((label) => (
            <div className="py-1" key={label}>{label}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((day, index) => {
            if (day === null) return <span key={`blank-${index}`} />
            const selected =
              parsed && parsed.y === view.y && parsed.m === view.m && parsed.d === day
            const isToday =
              today.y === view.y && today.m === view.m && today.d === day
            const unavailable = isDayDisabled(day)
            return (
              <button
                aria-label={`${view.y}年${view.m + 1}月${day}日`}
                aria-pressed={selected || undefined}
                className={`gravlens-date-day grid h-10 place-items-center rounded-lg text-sm transition-colors ${
                  selected
                    ? 'bg-primary font-medium text-primary-foreground shadow-sm'
                    : unavailable
                      ? 'cursor-not-allowed text-muted-foreground/35'
                      : isToday
                        ? 'bg-muted font-medium text-foreground ring-1 ring-inset ring-primary/35 hover:bg-muted/80'
                        : 'text-foreground hover:bg-muted'
                }`}
                disabled={unavailable}
                key={day}
                onClick={() => pickDay(day)}
                type="button"
              >
                {day}
              </button>
            )
          })}
        </div>

        {time ? (
          <div className="border-t border-border/60 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>时间</span>
              <span className="tabular-nums text-foreground">
                {pad(parsed?.hh ?? today.hh)}:{pad(parsed?.mm ?? today.mm)}
              </span>
            </div>
            <div className="flex gap-2">
              <div className="grid max-h-32 flex-1 grid-cols-4 gap-1 overflow-y-auto rounded-lg bg-muted/40 p-1">
                {HOURS.map((hour) => (
                  <button
                    aria-label={`${hour}时`}
                    aria-pressed={(parsed?.hh ?? today.hh) === hour || undefined}
                    className={`h-7 rounded-md text-xs tabular-nums transition-colors ${
                      (parsed?.hh ?? today.hh) === hour
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }`}
                    key={hour}
                    onClick={() => setTime(hour, parsed?.mm ?? today.mm)}
                    type="button"
                  >
                    {pad(hour)}
                  </button>
                ))}
              </div>
              <div className="grid max-h-32 flex-1 grid-cols-4 gap-1 overflow-y-auto rounded-lg bg-muted/40 p-1">
                {MINUTES.map((minute) => (
                  <button
                    aria-label={`${minute}分`}
                    aria-pressed={(parsed?.mm ?? today.mm) === minute || undefined}
                    className={`h-7 rounded-md text-xs tabular-nums transition-colors ${
                      (parsed?.mm ?? today.mm) === minute
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }`}
                    key={minute}
                    onClick={() => setTime(parsed?.hh ?? today.hh, minute)}
                    type="button"
                  >
                    {pad(minute)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <button
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={pickToday}
            type="button"
          >
            今天
          </button>
          {time ? (
            <button
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
              onClick={() => setOpen(false)}
              type="button"
            >
              完成
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {selectedBase.y}年{selectedBase.m + 1}月{selectedBase.d}日
            </span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
