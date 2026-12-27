/* eslint-disable */
/** biome-ignore-all lint: third-party component */
'use client';

import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon';
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import Clock01Icon from '@hugeicons/core-free-icons/Clock01Icon';
import {
  addMonths,
  endOfMonth,
  endOfYear,
  format,
  getMonth,
  getYear,
  setHours,
  setMilliseconds,
  setMinutes,
  setMonth as setMonthFns,
  setSeconds,
  setYear,
  startOfMonth,
  startOfYear,
  subMonths,
} from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { DayPicker, type Matcher, TZDate } from 'react-day-picker';

import { cn } from '#/lib/cn';
import { Button, buttonVariants } from '#/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover';
import { ScrollArea } from '#/components/ui/scroll-area';

function CalendarIcon({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={Calendar03Icon} />;
}
function XCircle({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={Cancel01Icon} />;
}
function Clock({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={Clock01Icon} />;
}
function ChevronDownIcon({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={ArrowDown01Icon} />;
}
function ChevronLeftIcon({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={ArrowLeft01Icon} />;
}
function ChevronRightIcon({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={ArrowRight01Icon} />;
}

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export type CalendarProps = Omit<React.ComponentProps<typeof DayPicker>, 'mode'>;

export type DateTimePickerProps = {
  /**
   * The modality of the popover. When set to true, interaction with outside elements will be disabled and only popover content will be visible to screen readers.
   * If you want to use the datetime picker inside a dialog, you should set this to true.
   * @default false
   */
  modal?: boolean;
  /**
   * The datetime value to display and control.
   */
  value: Date | undefined;
  /**
   * Callback function to handle datetime changes.
   */
  onChange: (date: Date | undefined) => void;
  /**
   * The minimum datetime value allowed.
   * @default undefined
   */
  min?: Date;
  /**
   * The maximum datetime value allowed.
   */
  max?: Date;
  /**
   * The timezone to display the datetime in, based on the date-fns.
   * For a complete list of valid time zone identifiers, refer to:
   * @default undefined
   */
  timezone?: string;
  /**
   * Whether the datetime picker is disabled.
   * @default false
   */
  disabled?: boolean;
  /**
   * Whether to show the time picker.
   * @default false
   */
  hideTime?: boolean;
  /**
   * Whether to use 12-hour format.
   * @default false
   */
  use12HourFormat?: boolean;
  /**
   * Whether to show the clear button.
   * @default false
   */
  clearable?: boolean;
  /**
   * Custom class names for the component.
   */
  classNames?: {
    /**
     * Custom class names for the trigger (the button that opens the picker).
     */
    trigger?: string;
  };
  timePicker?: {
    hour?: boolean;
    minute?: boolean;
    second?: boolean;
  };
  /**
   * Custom render function for the trigger.
   */
  renderTrigger?: (props: DateTimeRenderTriggerProps) => React.ReactNode;
};

export type DateTimeRenderTriggerProps = {
  value: Date | undefined;
  open: boolean;
  timezone?: string;
  disabled?: boolean;
  use12HourFormat?: boolean;
  setOpen: (open: boolean) => void;
};

/**
 * Shadcn Datetime Picker — timezone-aware, keyboard-first date and time picker for shadcn/ui.
 *
 * Source: https://github.com/huybuidac/shadcn-datetime-picker (MIT)
 */
export function DateTimePicker({
  value,
  onChange,
  renderTrigger,
  min,
  max,
  timezone,
  hideTime,
  use12HourFormat,
  disabled,
  clearable,
  classNames,
  timePicker,
  modal = false,
  ...props
}: DateTimePickerProps & CalendarProps) {
  const [requestedOpen, setRequestedOpen] = useState(false);
  const open = requestedOpen && !disabled;
  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen || !disabled) setRequestedOpen(nextOpen);
    },
    [disabled]
  );

  useEffect(() => {
    if (disabled) setRequestedOpen(false);
  }, [disabled]);
  const [monthYearPicker, setMonthYearPicker] = useState<'month' | 'year' | false>(false);
  const [monthDirection, setMonthDirection] = useState<'prev' | 'next' | 'none'>('none');
  const initDate = useMemo(() => new TZDate(value || new Date(), timezone), [value, timezone]);

  const [month, setMonth] = useState<Date>(initDate);
  const [date, setDate] = useState<Date>(initDate);
  const [calendarNode, setCalendarNode] = useState<HTMLDivElement | null>(null);
  const [selectedBox, setSelectedBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    monthKey: string;
  } | null>(null);
  const monthKey = `${month.getFullYear()}-${month.getMonth()}`;
  const selectedDayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

  useLayoutEffect(() => {
    const root = calendarNode;
    if (!root || !open) {
      setSelectedBox(null);
      return;
    }
    const button = root.querySelector<HTMLElement>('td[aria-selected="true"] button');
    if (!button) {
      setSelectedBox(null);
      return;
    }
    const rootRect = root.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    const scaleX = root.offsetWidth && rootRect.width ? rootRect.width / root.offsetWidth : 1;
    const scaleY = root.offsetHeight && rootRect.height ? rootRect.height / root.offsetHeight : 1;
    const next = {
      x: (rect.left - rootRect.left) / scaleX,
      y: (rect.top - rootRect.top) / scaleY,
      width: rect.width / scaleX,
      height: rect.height / scaleY,
      monthKey,
    };
    setSelectedBox((prev) =>
      prev &&
      prev.monthKey === next.monthKey &&
      Math.abs(prev.x - next.x) < 0.1 &&
      Math.abs(prev.y - next.y) < 0.1 &&
      Math.abs(prev.width - next.width) < 0.1 &&
      Math.abs(prev.height - next.height) < 0.1
        ? prev
        : next
    );
  }, [calendarNode, open, monthKey, selectedDayKey]);

  const endMonth = useMemo(() => {
    return setYear(month, getYear(month) + 1);
  }, [month]);
  const minDate = useMemo(() => (min ? new TZDate(min, timezone) : undefined), [min, timezone]);
  const maxDate = useMemo(() => (max ? new TZDate(max, timezone) : undefined), [max, timezone]);

  const onDayChanged = useCallback(
    (d: Date) => {
      d.setHours(date.getHours(), date.getMinutes(), date.getSeconds());
      if (min && d < min) {
        d.setHours(min.getHours(), min.getMinutes(), min.getSeconds());
      }
      if (max && d > max) {
        d.setHours(max.getHours(), max.getMinutes(), max.getSeconds());
      }
      setDate(d);
      if (hideTime) {
        onChange(new Date(d));
        setOpen(false);
      }
    },
    [date, hideTime, max, min, onChange, setDate, setOpen]
  );
  const onSubmit = useCallback(() => {
    onChange(new Date(date));
    setOpen(false);
  }, [date, onChange, setOpen]);

  const onMonthYearChanged = useCallback(
    (d: Date, mode: 'month' | 'year') => {
      setMonthDirection('none');
      setMonth(d);
      if (mode === 'year') {
        setMonthYearPicker('month');
      } else {
        setMonthYearPicker(false);
      }
    },
    [setMonth, setMonthYearPicker]
  );
  const onNextMonth = useCallback(() => {
    setMonthDirection('next');
    setMonth(addMonths(month, 1));
  }, [month]);
  const onPrevMonth = useCallback(() => {
    setMonthDirection('prev');
    setMonth(subMonths(month, 1));
  }, [month]);
  const onMonthChanged = useCallback(
    (nextMonth: Date) => {
      setMonthDirection('none');
      setMonth(nextMonth);
    },
    [setMonth]
  );

  useEffect(() => {
    if (open) {
      setDate(initDate);
      setMonth(initDate);
      setMonthYearPicker(false);
      setMonthDirection('none');
    }
  }, [open, initDate]);

  const displayValue = useMemo(() => {
    if (!open && !value) return value;
    return open ? date : initDate;
  }, [date, value, open]);

  const dislayFormat = useMemo(() => {
    if (!displayValue) return hideTime ? '选择日期' : '选择日期和时间';
    return format(
      displayValue,
      hideTime ? 'yyyy年M月d日' : use12HourFormat ? 'yyyy年M月d日 hh:mm a' : 'yyyy年M月d日 HH:mm'
    );
  }, [displayValue, hideTime, use12HourFormat]);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={modal}>
      <PopoverTrigger asChild>
        {renderTrigger ? (
          renderTrigger({ value: displayValue, open, timezone, disabled, use12HourFormat, setOpen })
        ) : (
          <div
            className={cn(
              'flex w-full cursor-pointer items-center h-9 ps-3 pe-1 font-normal border border-input rounded-md text-sm shadow-sm',
              !displayValue && 'text-muted-foreground',
              (!clearable || !value) && 'pe-3',
              disabled && 'opacity-50 cursor-not-allowed',
              classNames?.trigger
            )}
            aria-disabled={disabled}
            tabIndex={disabled ? -1 : 0}
          >
            <div className="flex-grow flex items-center">
              <CalendarIcon className="mr-2 size-4" />
              {dislayFormat}
            </div>
            {clearable && value && (
              <Button
                disabled={disabled}
                variant="ghost"
                size="sm"
                role="button"
                aria-label="Clear date"
                className="size-6 p-1 ms-1"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange(undefined);
                  setOpen(false);
                }}
              >
                <XCircle className="size-4" />
              </Button>
            )}
          </div>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-[var(--radix-popover-content-available-height)] w-[17rem] max-w-[calc(100vw-1.5rem)] gap-0 overflow-y-auto overscroll-contain p-1.5"
        collisionPadding={10}
        hidden={disabled}
        sideOffset={6}
      >
        <div className="flex shrink-0 items-center justify-between">
          <Button
            className="h-7 gap-1 px-1.5 text-sm font-semibold"
            onClick={() => setMonthYearPicker(monthYearPicker ? false : 'year')}
            type="button"
            variant="ghost"
          >
            {format(month, 'yyyy年M月')}
            <ChevronDownIcon
              className={cn(
                'size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                monthYearPicker && 'rotate-180'
              )}
            />
          </Button>
          <div className={cn('flex items-center gap-1', monthYearPicker ? 'hidden' : '')}>
            <Button aria-label="上个月" className="size-7" variant="ghost" size="icon" type="button" onClick={onPrevMonth}>
              <ChevronLeftIcon />
            </Button>
            <Button aria-label="下个月" className="size-7" variant="ghost" size="icon" type="button" onClick={onNextMonth}>
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
        <div className="relative shrink-0 overflow-hidden">
          <div
            className={cn(
              'animate-in fade-in-0 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none',
              monthDirection === 'next' && 'slide-in-from-right-2',
              monthDirection === 'prev' && 'slide-in-from-left-2'
            )}
            key={monthKey}
          >
            <div className="relative" ref={setCalendarNode}>
              {selectedBox ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 z-0 rounded-md bg-primary shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  key={selectedBox.monthKey}
                  style={{
                    width: selectedBox.width,
                    height: selectedBox.height,
                    transform: `translate3d(${selectedBox.x}px, ${selectedBox.y}px, 0)`,
                  }}
                />
              ) : null}
              <div className="relative z-10">
                <DayPicker
                  timeZone={timezone}
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && onDayChanged(d)}
                  month={month}
                  endMonth={endMonth}
                  disabled={[max ? { after: max } : null, min ? { before: min } : null].filter(Boolean) as Matcher[]}
                  formatters={{ formatWeekdayName: (day: Date) => WEEKDAY_LABELS[day.getDay()] ?? '' }}
                  locale={zhCN}
                  onMonthChange={onMonthChanged}
                  weekStartsOn={1}
                  classNames={{
                    dropdowns: 'flex w-full gap-2',
                    months: 'flex w-full h-fit',
                    month: 'flex flex-col w-full',
                    month_caption: 'hidden',
                    button_previous: 'hidden',
                    button_next: 'hidden',
                    month_grid: 'w-full border-collapse',
                    weekdays: 'mt-1 flex justify-between',
                    weekday: 'w-8 rounded-md text-center text-[0.8rem] font-normal text-muted-foreground',
                    week: 'mt-0.5 flex w-full justify-between',
                    day: 'relative flex h-8 w-8 items-center justify-center rounded-md p-0 text-center text-sm transition-colors duration-200 [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20',
                    day_button: cn(
                      buttonVariants({ variant: 'ghost' }),
                      'size-8 rounded-md p-0 font-normal transition-[background-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[selected=true]:bg-transparent! group-data-[selected=true]:text-primary-foreground! group-data-[selected=true]:hover:bg-transparent! group-data-[selected=true]:hover:text-primary-foreground! group-data-[selected=true]:focus-visible:bg-transparent! group-data-[selected=true]:active:translate-y-0 group-data-[selected=true]:active:scale-100 active:scale-95 motion-reduce:transition-none'
                    ),
                    range_end: 'day-range-end',
                    selected:
                      'group rounded-md bg-transparent! text-primary-foreground hover:bg-transparent! focus:bg-transparent!',
                    today: 'rounded-md bg-accent text-accent-foreground',
                    outside:
                      'day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30',
                    disabled: 'text-muted-foreground opacity-50',
                    range_middle: 'aria-selected:bg-accent aria-selected:text-accent-foreground',
                    hidden: 'invisible',
                  }}
                  showOutsideDays={true}
                  {...props}
                />
              </div>
            </div>
          </div>
          {monthYearPicker ? (
            <div className="absolute inset-0 z-10 bg-popover">
              <div
                className="h-full animate-in fade-in-0 zoom-in-95 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
                key={monthYearPicker}
              >
                <MonthYearPicker
                  value={month}
                  mode={monthYearPicker}
                  onChange={onMonthYearChanged}
                  minDate={minDate}
                  maxDate={maxDate}
                  className="h-full"
                />
              </div>
            </div>
          ) : null}
        </div>
        {!hideTime && (
          <div className="mt-0.5 flex shrink-0 items-center gap-2 border-t border-border/60 pt-1">
            <TimeWheel className="min-w-0 flex-1" value={date} onChange={setDate} min={minDate} max={maxDate} />
            <Button className="h-9 shrink-0 px-3.5" onClick={onSubmit} type="button">
              完成
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function MonthYearPicker({
  value,
  minDate,
  maxDate,
  mode = 'month',
  onChange,
  className,
}: {
  value: Date;
  mode: 'month' | 'year';
  minDate?: Date;
  maxDate?: Date;
  onChange: (value: Date, mode: 'month' | 'year') => void;
  className?: string;
}) {
  const yearRef = useRef<HTMLDivElement>(null);
  const years = useMemo(() => {
    const years: TimeOption[] = [];
    for (let i = 1912; i < 2100; i++) {
      let disabled = false;
      const startY = startOfYear(setYear(value, i));
      const endY = endOfYear(setYear(value, i));
      if (minDate && endY < minDate) disabled = true;
      if (maxDate && startY > maxDate) disabled = true;
      years.push({ value: i, label: i.toString(), disabled });
    }
    return years;
  }, [value]);
  const months = useMemo(() => {
    const months: TimeOption[] = [];
    for (let i = 0; i < 12; i++) {
      let disabled = false;
      const startM = startOfMonth(setMonthFns(value, i));
      const endM = endOfMonth(setMonthFns(value, i));
      if (minDate && endM < minDate) disabled = true;
      if (maxDate && startM > maxDate) disabled = true;
      months.push({ value: i, label: `${i + 1}月`, disabled });
    }
    return months;
  }, [value]);

  const onYearChange = useCallback(
    (v: TimeOption) => {
      let newDate = setYear(value, v.value);
      if (minDate && newDate < minDate) {
        newDate = setMonthFns(newDate, getMonth(minDate));
      }
      if (maxDate && newDate > maxDate) {
        newDate = setMonthFns(newDate, getMonth(maxDate));
      }
      onChange(newDate, 'year');
    },
    [onChange, value, minDate, maxDate]
  );

  useEffect(() => {
    if (mode === 'year') {
      yearRef.current?.scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  }, [mode, value]);
  return (
    <div className={cn(className)}>
      <ScrollArea className="h-full">
        {mode === 'year' && (
          <div className="grid grid-cols-4">
            {years.map((year) => (
              <div key={year.value} ref={year.value === getYear(value) ? yearRef : undefined}>
                <Button
                  disabled={year.disabled}
                  variant={getYear(value) === year.value ? 'default' : 'ghost'}
                  className="rounded-full"
                  onClick={() => onYearChange(year)}
                  type="button"
                >
                  {year.label}
                </Button>
              </div>
            ))}
          </div>
        )}
        {mode === 'month' && (
          <div className="flex h-full items-center justify-center">
            <div className="grid w-full grid-cols-3 gap-3">
              {months.map((month) => (
                <Button
                  key={month.value}
                  size="lg"
                  disabled={month.disabled}
                  variant={getMonth(value) === month.value ? 'default' : 'ghost'}
                  className="rounded-full"
                  onClick={() => onChange(setMonthFns(value, month.value), 'month')}
                  type="button"
                >
                  {month.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

interface TimeOption {
  value: number;
  label: string;
  disabled: boolean;
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

const WHEEL_ITEM_HEIGHT = 28;
const WHEEL_FADE_STYLE: React.CSSProperties = {
  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 17%, #000 83%, transparent 100%)',
  maskImage: 'linear-gradient(to bottom, transparent 0%, #000 17%, #000 83%, transparent 100%)',
};

function WheelColumn({
  label,
  count,
  value,
  onChange,
}: {
  label: string;
  count: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const programmaticRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const clearSettleTimer = () => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = valueRef.current * WHEEL_ITEM_HEIGHT;
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || programmaticRef.current !== null) return;
    const index = Math.round(el.scrollTop / WHEEL_ITEM_HEIGHT);
    if (index !== value) {
      el.scrollTop = value * WHEEL_ITEM_HEIGHT;
    }
  }, [value]);

  useEffect(() => {
    return () => clearSettleTimer();
  }, []);

  const handleScroll = () => {
    if (programmaticRef.current !== null) return;
    const el = scrollRef.current;
    if (!el) return;
    const next = Math.min(count - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_ITEM_HEIGHT)));
    if (next !== valueRef.current) onChange(next);
  };

  const cancelProgrammatic = () => {
    if (programmaticRef.current === null) return;
    programmaticRef.current = null;
    clearSettleTimer();
  };

  const pick = (next: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.min(count - 1, Math.max(0, next));
    if (clamped === valueRef.current) {
      el.scrollTo({ top: clamped * WHEEL_ITEM_HEIGHT, behavior: 'smooth' });
      return;
    }
    clearSettleTimer();
    programmaticRef.current = clamped;
    onChange(clamped);
    el.scrollTo({ top: clamped * WHEEL_ITEM_HEIGHT, behavior: 'smooth' });
    settleTimerRef.current = window.setTimeout(() => {
      programmaticRef.current = null;
      settleTimerRef.current = null;
      const current = scrollRef.current;
      if (!current) return;
      const index = Math.round(current.scrollTop / WHEEL_ITEM_HEIGHT);
      if (index !== valueRef.current) {
        current.scrollTo({ top: valueRef.current * WHEEL_ITEM_HEIGHT, behavior: 'smooth' });
      }
    }, 420);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? -1 : 1;
    pick((index + delta + count) % count);
  };

  return (
    <div
      aria-label={label}
      className="relative h-full snap-y snap-mandatory overflow-y-auto overscroll-contain py-[28px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onPointerDown={cancelProgrammatic}
      onScroll={handleScroll}
      onTouchStart={cancelProgrammatic}
      onWheel={cancelProgrammatic}
      ref={scrollRef}
      role="listbox"
      style={WHEEL_FADE_STYLE}
      tabIndex={-1}
    >
      {Array.from({ length: count }, (_, index) => {
        const selected = index === value;
        return (
          <button
            aria-label={`${label} ${pad2(index)}`}
            aria-selected={selected}
            className={cn(
              'flex h-[28px] w-full shrink-0 snap-center items-center justify-center rounded-md bg-transparent text-sm tabular-nums outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none',
              selected
                ? 'font-semibold text-foreground'
                : 'text-foreground/65 hover:text-foreground'
            )}
            key={index}
            onClick={() => pick(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
            role="option"
            tabIndex={selected ? 0 : -1}
            type="button"
          >
            {pad2(index)}
          </button>
        );
      })}
    </div>
  );
}

function TimeWheel({
  value,
  onChange,
  min,
  max,
  className,
}: {
  value: Date;
  onChange: (date: Date) => void;
  min?: Date;
  max?: Date;
  className?: string;
}) {
  const applyTime = useCallback(
    (hh: number, mm: number) => {
      let next = setMilliseconds(setSeconds(setMinutes(setHours(value, hh), mm), 0), 0);
      if (min && next < min) next = new Date(min.getTime());
      if (max && next > max) next = new Date(max.getTime());
      onChange(next);
    },
    [max, min, onChange, value]
  );

  const onHourChange = useCallback(
    (hh: number) => applyTime(hh, value.getMinutes()),
    [applyTime, value]
  );
  const onMinuteChange = useCallback(
    (mm: number) => applyTime(value.getHours(), mm),
    [applyTime, value]
  );

  return (
    <div
      className={cn(
        'select-none rounded-xl border border-border/60 bg-muted/25 p-1',
        className
      )}
    >
      <div className="mx-auto mb-0.5 grid w-36 grid-cols-2 text-center text-xs leading-4 text-muted-foreground">
        <span>时</span>
        <span>分</span>
      </div>
      <div className="relative mx-auto h-[84px] w-36 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-1/2 z-0 h-[28px] -translate-y-1/2 rounded-lg bg-background shadow-[0_1px_3px_rgba(0,0,0,0.06)] ring-1 ring-border/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground"
        >
          :
        </div>
        <div className="relative z-20 grid h-full grid-cols-2">
          <WheelColumn label="小时" count={24} value={value.getHours()} onChange={onHourChange} />
          <WheelColumn label="分钟" count={60} value={value.getMinutes()} onChange={onMinuteChange} />
        </div>
      </div>
    </div>
  );
}
