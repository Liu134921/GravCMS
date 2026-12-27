/* eslint-disable */
/** biome-ignore-all lint: third-party component */
'use client';

import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
        className="w-[18.5rem] max-w-[calc(100vw-1.5rem)] p-3"
        collisionPadding={12}
        hidden={disabled}
        sideOffset={8}
      >
        <div className="flex items-center justify-between">
          <Button
            className="h-8 gap-1 px-2 text-sm font-semibold"
            onClick={() => setMonthYearPicker(monthYearPicker ? false : 'year')}
            type="button"
            variant="ghost"
          >
            {format(month, 'yyyy年M月')}
            <ChevronDownIcon
              className={cn(
                'size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none',
                monthYearPicker && 'rotate-180'
              )}
            />
          </Button>
          <div className={cn('flex items-center gap-1', monthYearPicker ? 'hidden' : '')}>
            <Button aria-label="上个月" variant="ghost" size="icon" type="button" onClick={onPrevMonth}>
              <ChevronLeftIcon />
            </Button>
            <Button aria-label="下个月" variant="ghost" size="icon" type="button" onClick={onNextMonth}>
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
        <div className="relative overflow-hidden">
          <div
            className={cn(
              'animate-in fade-in-0 duration-200 ease-out motion-reduce:animate-none',
              monthDirection === 'next' && 'slide-in-from-right-3',
              monthDirection === 'prev' && 'slide-in-from-left-3'
            )}
            key={`${month.getFullYear()}-${month.getMonth()}`}
          >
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
                weekdays: 'flex justify-between mt-2',
                weekday: 'text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]',
                week: 'flex w-full justify-between mt-2',
                day: 'h-9 w-9 text-center text-sm p-0 relative flex items-center justify-center [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20 rounded-1 transition-[background-color,color] duration-150',
                day_button: cn(
                  buttonVariants({ variant: 'ghost' }),
                  'size-9 rounded-md p-0 font-normal transition-[background-color,color,transform,box-shadow] duration-150 ease-out active:scale-90 aria-selected:scale-105 aria-selected:opacity-100 motion-reduce:transition-none'
                ),
                range_end: 'day-range-end',
                selected:
                  'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-l-md rounded-r-md',
                today: 'bg-accent text-accent-foreground',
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
          {monthYearPicker ? (
            <div className="absolute inset-0 z-10 bg-popover">
              <div
                className="h-full animate-in fade-in-0 zoom-in-95 duration-150 ease-out motion-reduce:animate-none"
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
          <div className="mt-1 flex items-center gap-2">
            <TimeInput value={date} onChange={setDate} min={minDate} max={maxDate} />
            <Button className="h-10 px-4" onClick={onSubmit} type="button">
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

function numberFromDraft(text: string, fallback: number, max: number) {
  const trimmed = text.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return fallback;
  return Math.min(max, Math.max(0, Number(trimmed)));
}

function TimeInput({
  value,
  onChange,
  min,
  max,
}: {
  value: Date;
  onChange: (date: Date) => void;
  min?: Date;
  max?: Date;
}) {
  const [hourText, setHourText] = useState(() => pad2(value.getHours()));
  const [minuteText, setMinuteText] = useState(() => pad2(value.getMinutes()));
  const hourRef = useRef<HTMLInputElement>(null);
  const minuteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHourText(pad2(value.getHours()));
    setMinuteText(pad2(value.getMinutes()));
  }, [value]);

  const applyTime = useCallback(
    (hh: number, mm: number) => {
      let next = setMilliseconds(setSeconds(setMinutes(setHours(value, hh), mm), 0), 0);
      if (min && next < min) next = new Date(min.getTime());
      if (max && next > max) next = new Date(max.getTime());
      onChange(next);
    },
    [max, min, onChange, value]
  );

  const commitDraft = useCallback(() => {
    const hh = numberFromDraft(hourText, value.getHours(), 23);
    const mm = numberFromDraft(minuteText, value.getMinutes(), 59);
    setHourText(pad2(hh));
    setMinuteText(pad2(mm));
    if (hh !== value.getHours() || mm !== value.getMinutes()) {
      applyTime(hh, mm);
    }
  }, [applyTime, hourText, minuteText, value]);

  const onHourChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHourText(digits);
    if (digits.length === 2) {
      const hh = Number(digits);
      if (hh <= 23) {
        const mm = numberFromDraft(minuteText, value.getMinutes(), 59);
        applyTime(hh, mm);
        requestAnimationFrame(() => {
          minuteRef.current?.focus();
          minuteRef.current?.select();
        });
      }
    }
  };

  const onMinuteChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteText(digits);
    if (digits.length === 2) {
      const mm = Number(digits);
      if (mm <= 59) {
        const hh = numberFromDraft(hourText, value.getHours(), 23);
        applyTime(hh, mm);
      }
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, field: 'hour' | 'minute') => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? 1 : -1;
      const hh = numberFromDraft(hourText, value.getHours(), 23);
      const mm = numberFromDraft(minuteText, value.getMinutes(), 59);
      if (field === 'hour') {
        applyTime((hh + delta + 24) % 24, mm);
      } else {
        const total = (hh * 60 + mm + delta + 1440) % 1440;
        applyTime(Math.floor(total / 60), total % 60);
      }
      event.currentTarget.select();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
      event.currentTarget.blur();
      return;
    }
    if (event.key === ':' && field === 'hour') {
      event.preventDefault();
      minuteRef.current?.focus();
      minuteRef.current?.select();
    }
  };

  return (
    <div className="flex h-10 min-w-0 flex-1 items-center gap-1 rounded-lg border border-input bg-background px-2.5 shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
      <Clock className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      <input
        ref={hourRef}
        aria-label="小时"
        autoComplete="off"
        className="h-full w-8 min-w-0 bg-transparent p-0 text-center text-sm font-semibold tabular-nums outline-none placeholder:text-muted-foreground/60"
        inputMode="numeric"
        maxLength={2}
        onBlur={commitDraft}
        onChange={(event) => onHourChange(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => onKeyDown(event, 'hour')}
        pattern="[0-9]*"
        placeholder="时"
        type="text"
        value={hourText}
      />
      <span aria-hidden="true" className="pointer-events-none text-sm font-semibold text-muted-foreground">
        :
      </span>
      <input
        ref={minuteRef}
        aria-label="分钟"
        autoComplete="off"
        className="h-full w-8 min-w-0 bg-transparent p-0 text-center text-sm font-semibold tabular-nums outline-none placeholder:text-muted-foreground/60"
        inputMode="numeric"
        maxLength={2}
        onBlur={commitDraft}
        onChange={(event) => onMinuteChange(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => onKeyDown(event, 'minute')}
        pattern="[0-9]*"
        placeholder="分"
        type="text"
        value={minuteText}
      />
      <span className="pointer-events-none ml-auto text-[11px] text-muted-foreground">24 小时制</span>
    </div>
  );
}
