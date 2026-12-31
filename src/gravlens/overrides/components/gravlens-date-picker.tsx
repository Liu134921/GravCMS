import { useMemo } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon'
import { DateTimePicker } from './shadcn-datetime-picker'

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

function parseParts(value: string | undefined): Parts | null {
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

function partsToDate(parts: Parts) {
  return new Date(parts.y, parts.m, parts.d, parts.hh, parts.mm, 0, 0)
}

function dateToValue(date: Date, time?: boolean) {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return time ? `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}` : day
}

function parseBound(value: string | undefined, endOfDay: boolean) {
  const parts = parseParts(value)
  if (!parts) return undefined
  const hasTime = /[T ]\d{2}:\d{2}/.test(value || '')
  return new Date(
    parts.y,
    parts.m,
    parts.d,
    hasTime ? parts.hh : 0,
    hasTime ? parts.mm : 0,
    hasTime ? 0 : endOfDay ? 59 : 0,
    hasTime ? 0 : endOfDay ? 999 : 0,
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
  const parsed = parseParts(value)
  const dateValue = useMemo(() => (parsed ? partsToDate(parsed) : undefined), [value])
  const minDate = useMemo(() => parseBound(min, false), [min])
  const maxDate = useMemo(() => parseBound(max, true), [max])
  const display = parsed
    ? `${parsed.y}年${parsed.m + 1}月${parsed.d}日${time ? ` ${pad(parsed.hh)}:${pad(parsed.mm)}` : ''}`
    : time
      ? '选择日期和时间'
      : '选择日期'
  const locked = Boolean(disabled || readOnly)

  return (
    <DateTimePicker
      disabled={locked}
      hideTime={!time}
      max={maxDate}
      min={minDate}
      onChange={(next) => {
        if (next) onChange(dateToValue(next, time))
      }}
      renderTrigger={() => (
        <button
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          className={`flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border bg-transparent px-3 text-left text-sm outline-none transition-[border-color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-70 ${
            invalid ? 'border-destructive' : 'border-input'
          } ${readOnly ? 'cursor-default opacity-70' : 'cursor-pointer hover:border-ring/60'}`}
          data-slot="input"
          disabled={locked}
          id={id}
          type="button"
        >
          <HugeiconsIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" icon={Calendar03Icon} />
          <span className={`min-w-0 flex-1 truncate ${parsed ? 'font-medium' : 'text-muted-foreground'}`}>{display}</span>
          <span aria-hidden="true" className="text-xs text-muted-foreground">▾</span>
        </button>
      )}
      timePicker={time ? { hour: true, minute: true, second: false } : undefined}
      use12HourFormat={false}
      value={dateValue}
    />
  )
}