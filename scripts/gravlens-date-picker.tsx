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

function draftNumber(text: string, fallback: number, max: number) {
  const trimmed = text.trim()
  if (!/^\d{1,2}$/.test(trimmed)) return fallback
  return Math.min(max, Math.max(0, Number(trimmed)))
}

function StepChevron({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 12 12">
      <path d={direction === 'up' ? 'M2.5 7.5 6 4l3.5 3.5' : 'M2.5 4.5 6 8l3.5-3.5'} />
    </svg>
  )
}

function TimeUnitField({
  id,
  label,
  value,
  disabled,
  onChange,
  onCommit,
  onStep,
}: {
  id: string
  label: string
  value: string
  disabled?: boolean
  onChange: (text: string) => void
  onCommit: () => void
  onStep: (delta: number) => void
}) {
  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor={id}>
        {label}
      </label>
      <div className="flex h-11 overflow-hidden rounded-lg border border-input bg-background transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
        <input
          aria-label={label}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent pl-3 pr-1 text-lg font-semibold tabular-nums outline-none placeholder:text-muted-foreground/50"
          disabled={disabled}
          id={id}
          inputMode="numeric"
          maxLength={2}
          onBlur={onCommit}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              onCommit()
              event.currentTarget.blur()
            }
          }}
          pattern="[0-9]*"
          type="text"
          value={value}
        />
        <div className="flex w-8 shrink-0 flex-col border-l border-border/70 bg-muted/30">
          <button
            aria-label={`${label}加一`}
            className="flex flex-1 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            disabled={disabled}
            onClick={() => onStep(1)}
            type="button"
          >
            <StepChevron direction="up" />
          </button>
          <button
            aria-label={`${label}减一`}
            className="flex flex-1 items-center justify-center border-t border-border/50 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            disabled={disabled}
            onClick={() => onStep(-1)}
            type="button"
          >
            <StepChevron direction="down" />
          </button>
        </div>
      </div>
    </div>
  )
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
  const [hourDraft, setHourDraft] = useState(() => pad(today.hh))
  const [minuteDraft, setMinuteDraft] = useState(() => pad(today.mm))

  const minDay = typeof min === 'string' ? min.slice(0, 10) : ''
  const maxDay = typeof max === 'string' ? max.slice(0, 10) : ''
  const display = parsed
    ? `${parsed.y}年${parsed.m + 1}月${parsed.d}日${time ? ` ${pad(parsed.hh)}:${pad(parsed.mm)}` : ''}`
    : time
      ? '选择日期和时间'
      : '选择日期'

  function syncDrafts(parts: Pick<Parts, 'hh' | 'mm'>) {
    setHourDraft(pad(parts.hh))
    setMinuteDraft(pad(parts.mm))
  }

  function setTime(hh: number, mm: number) {
    const base = parsed ?? todayParts()
    const next = { ...base, hh, mm }
    syncDrafts(next)
    onChange(format(next, true))
  }

  function stepHour(delta: number) {
    const base = parsed ?? todayParts()
    const hh = draftNumber(hourDraft, base.hh, 23)
    const mm = draftNumber(minuteDraft, base.mm, 59)
    setTime((hh + delta + 24) % 24, mm)
  }

  function stepMinute(delta: number) {
    const base = parsed ?? todayParts()
    const hh = draftNumber(hourDraft, base.hh, 23)
    const mm = draftNumber(minuteDraft, base.mm, 59)
    const total = (hh * 60 + mm + delta + 1440) % 1440
    setTime(Math.floor(total / 60), total % 60)
  }

  function commitTimeDrafts() {
    const base = parsed ?? todayParts()
    const hh = draftNumber(hourDraft, base.hh, 23)
    const mm = draftNumber(minuteDraft, base.mm, 59)
    setTime(hh, mm)
  }

  function updateHour(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, 2)
    setHourDraft(digits)
    if (digits.length === 2) {
      const hh = Number(digits)
      if (hh <= 23) {
        const base = parsed ?? todayParts()
        setTime(hh, draftNumber(minuteDraft, base.mm, 59))
      }
    }
  }

  function updateMinute(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, 2)
    setMinuteDraft(digits)
    if (digits.length === 2) {
      const mm = Number(digits)
      if (mm <= 59) {
        const base = parsed ?? todayParts()
        setTime(draftNumber(hourDraft, base.hh, 23), mm)
      }
    }
  }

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
    const hh = time ? draftNumber(hourDraft, base.hh, 23) : base.hh
    const mm = time ? draftNumber(minuteDraft, base.mm, 59) : base.mm
    const next = { ...base, y: view.y, m: view.m, d: day, hh, mm }
    if (time) syncDrafts(next)
    onChange(format(next, time))
    if (!time) setOpen(false)
  }

  function pickToday() {
    const base = todayParts()
    syncDrafts(base)
    onChange(format(base, time))
    if (!time) setOpen(false)
  }

  function finish() {
    commitTimeDrafts()
    setOpen(false)
  }

  const selectedBase = parsed ?? today

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const start = parsed ?? todayParts()
          setView({ y: start.y, m: start.m })
          syncDrafts(start)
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
          className={`flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border bg-transparent px-3 text-left text-sm outline-none transition-[border-color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 ${
            invalid ? 'border-destructive' : 'border-input'
          } ${readOnly ? 'cursor-default opacity-70' : 'cursor-pointer hover:border-ring/60'}`}
          data-slot="input"
          disabled={disabled || readOnly}
          id={id}
          type="button"
        >
          <HugeiconsIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" icon={Calendar03Icon} />
          <span className={`min-w-0 flex-1 truncate ${parsed ? 'font-medium' : 'text-muted-foreground'}`}>{display}</span>
          <span aria-hidden="true" className="text-xs text-muted-foreground">▾</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        sideOffset={8}
        className="gravlens-date-popover w-[20rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border/70 bg-popover p-3 text-popover-foreground shadow-xl"
      >
        <div className="flex items-center justify-between">
          <button
            aria-label="上个月"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => shiftMonth(1)}
            type="button"
          >
            <HugeiconsIcon aria-hidden="true" className="size-4" icon={ArrowRight01Icon} />
          </button>
        </div>

        <div className="mt-2 grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium text-muted-foreground">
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
                className={`gravlens-date-day grid h-9 place-items-center rounded-lg text-sm tabular-nums transition-colors ${
                  selected
                    ? 'bg-primary font-semibold text-primary-foreground shadow-sm'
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
          <div aria-label="时间" className="mt-3 rounded-xl border border-border/70 bg-muted/35 p-3" role="group">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">时间</span>
              <span className="text-[11px] tabular-nums text-muted-foreground">24 小时制</span>
            </div>
            <div className="flex items-end gap-2">
              <TimeUnitField
                disabled={disabled}
                id={`${id || 'gravlens-date'}-hour`}
                label="小时"
                onChange={updateHour}
                onCommit={commitTimeDrafts}
                onStep={stepHour}
                value={hourDraft}
              />
              <span aria-hidden="true" className="flex h-11 items-center px-0.5 text-lg font-semibold text-muted-foreground">:</span>
              <TimeUnitField
                disabled={disabled}
                id={`${id || 'gravlens-date'}-minute`}
                label="分钟"
                onChange={updateMinute}
                onCommit={commitTimeDrafts}
                onStep={stepMinute}
                value={minuteDraft}
              />
            </div>
          </div>
        ) : null}

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <button
            className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={pickToday}
            type="button"
          >
            {time ? '此刻' : '今天'}
          </button>
          {time ? (
            <button
              className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              onClick={finish}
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