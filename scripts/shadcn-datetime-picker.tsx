/* eslint-disable */
/** biome-ignore-all lint: third-party component */
'use client';

import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon';
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowUp01Icon from '@hugeicons/core-free-icons/ArrowUp01Icon';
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
import { WheelPicker, WheelPickerWrapper, type WheelPickerOption } from '@ncdai/react-wheel-picker';
import '@ncdai/react-wheel-picker/style.css';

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
function ChevronUpIcon({ className }: { className?: string }) {
  return <HugeiconsIcon aria-hidden="true" className={className ?? 'size-4'} icon={ArrowUp01Icon} />;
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
  modal?: boolean;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  min?: Date;
  max?: Date;
  timezone?: string;
  disabled?: boolean;
  hideTime?: boolean;
  use12HourFormat?: boolean;
  clearable?: boolean;
  classNames?: {
    trigger?: string;
  };
  timePicker?: {
    hour?: boolean;
    minute?: boolean;
    second?: boolean;
  };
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
 * Shadcn Datetime Picker — official upstream look and interaction.
 *
 * Source: https://github.com/huybuidac/shadcn-datetime-picker (MIT)
 * Local adaptations: Chinese locale, Monday week start, Hugeicons, 24h default,
 * date-only fields commit on selection, and the picker keeps its own neutral
 * shadcn palette instead of inheriting the CMS theme.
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
    if (!displayValue) return '选择日期';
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
                aria-label="清除日期"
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
        className="gravlens-picker max-h-[var(--radix-popover-content-available-height)] w-auto overflow-y-auto overscroll-contain p-2"
        collisionPadding={8}
        hidden={disabled}
      >
        <div className="flex items-center justify-between">
          <div className="text-md font-bold ms-2 flex items-center cursor-pointer">
            <div>
              <span onClick={() => setMonthYearPicker(monthYearPicker === 'month' ? false : 'month')}>
                {format(month, 'MMMM', { locale: zhCN })}
              </span>
              <span className="ms-1" onClick={() => setMonthYearPicker(monthYearPicker === 'year' ? false : 'year')}>
                {format(month, 'yyyy')}
              </span>
            </div>
            <Button
              aria-label="切换年月"
              variant="ghost"
              size="icon"
              type="button"
              onClick={() => setMonthYearPicker(monthYearPicker ? false : 'year')}
            >
              {monthYearPicker ? <ChevronUpIcon /> : <ChevronDownIcon />}
            </Button>
          </div>
          <div className={cn('flex space-x-2', monthYearPicker ? 'hidden' : '')}>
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
                    weekdays: 'flex justify-between mt-2',
                    weekday: 'text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]',
                    week: 'flex w-full justify-between mt-2',
                    day: 'h-9 w-9 text-center text-sm p-0 relative flex items-center justify-center [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20 group',
                    day_button: cn(
                      buttonVariants({ variant: 'ghost' }),
                      'size-9 rounded-md p-0 font-normal aria-selected:opacity-100 transition-[background-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[selected=true]:bg-transparent! group-data-[selected=true]:text-primary-foreground! group-data-[selected=true]:hover:bg-transparent! group-data-[selected=true]:hover:text-primary-foreground! group-data-[selected=true]:focus-visible:bg-transparent! active:scale-95 motion-reduce:transition-none'
                    ),
                    range_end: 'day-range-end',
                    selected:
                      'group rounded-md bg-transparent! text-primary-foreground hover:bg-transparent! focus:bg-transparent!',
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
        <div className="flex flex-col gap-2">
          {!hideTime && (
            <TimePicker
              timePicker={timePicker}
              value={date}
              onChange={setDate}
              use12HourFormat={use12HourFormat}
              min={minDate}
              max={maxDate}
            />
          )}
          {!hideTime && (
            <div className="flex flex-row-reverse items-center justify-between">
              <Button className="ms-2 h-7 px-2" onClick={onSubmit} type="button">
                完成
              </Button>
              {timezone && (
                <div className="text-sm">
                  <span>时区：</span>
                  <span className="font-semibold ms-1">{timezone}</span>
                </div>
              )}
            </div>
          )}
        </div>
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
  }, [value, minDate, maxDate]);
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
  }, [value, minDate, maxDate]);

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
                  type="button"
                  onClick={() => onYearChange(year)}
                >
                  {year.label}
                </Button>
              </div>
            ))}
          </div>
        )}
        {mode === 'month' && (
          <div className="grid grid-cols-3 gap-4">
            {months.map((month) => (
              <Button
                key={month.value}
                size="lg"
                disabled={month.disabled}
                variant={getMonth(value) === month.value ? 'default' : 'ghost'}
                className="rounded-full"
                type="button"
                onClick={() => onChange(setMonthFns(value, month.value), 'month')}
              >
                {month.label}
              </Button>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

function TimePicker({
  value,
  onChange,
  timePicker,
  min,
  max,
}: {
  use12HourFormat?: boolean;
  value: Date;
  onChange: (date: Date) => void;
  min?: Date;
  max?: Date;
  timePicker?: DateTimePickerProps['timePicker'];
}) {
  const [open, setOpen] = useState(false);
  const currentHour = value.getHours();
  const currentMinute = value.getMinutes();
  const showHour = !timePicker || timePicker.hour;
  const showMinute = !timePicker || timePicker.minute;

  const hourOptions = useMemo<WheelPickerOption<number>[]>(() => {
    if (!showHour) return [];
    return Array.from({ length: 24 }, (_, hour) => {
      const start = setHours(setMinutes(setSeconds(new Date(value), 0), 0), hour);
      const end = setHours(setMinutes(setSeconds(new Date(value), 59), 59), hour);
      const disabled = (!!min && end < min) || (!!max && start > max);
      return {
        value: hour,
        label: hour.toString().padStart(2, '0'),
        disabled,
      };
    });
  }, [showHour, value, min, max]);

  const minuteOptions = useMemo<WheelPickerOption<number>[]>(() => {
    if (!showMinute) return [];
    return Array.from({ length: 60 }, (_, minute) => {
      const candidate = setHours(setMinutes(setSeconds(new Date(value), 0), minute), currentHour);
      const disabled = (!!min && candidate < min) || (!!max && candidate > max);
      return {
        value: minute,
        label: minute.toString().padStart(2, '0'),
        disabled,
      };
    });
  }, [showMinute, value, currentHour, min, max]);

  const commitTime = useCallback(
    (nextHour: number, nextMinute: number) => {
      let next = setHours(setMinutes(setSeconds(new Date(value), 0), nextMinute), nextHour);
      if (min && next < min) next = new Date(min);
      if (max && next > max) next = new Date(max);
      onChange(next);
    },
    [value, min, max, onChange]
  );

  const display = useMemo(() => {
    const parts: string[] = [];
    if (showHour) parts.push('HH');
    if (showMinute) parts.push('mm');
    if (!timePicker || timePicker.second) parts.push('ss');
    return format(value, parts.join(':'));
  }, [value, showHour, showMinute, timePicker]);

  const wheelClassNames = {
    optionItem: 'text-muted-foreground',
    highlightWrapper: 'bg-accent text-accent-foreground',
    highlightItem: 'font-semibold text-foreground',
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="justify-between font-normal"
        >
          <Clock className="mr-2 size-4" />
          {display}
          <ChevronDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="gravlens-picker w-60 p-2" side="top" collisionPadding={8}>
        <WheelPickerWrapper className="w-full px-1">
          {showHour && (
            <WheelPicker
              classNames={wheelClassNames}
              optionItemHeight={32}
              options={hourOptions}
              value={currentHour}
              visibleCount={12}
              onValueChange={(nextHour) => commitTime(nextHour, currentMinute)}
            />
          )}
          {showMinute && (
            <WheelPicker
              classNames={wheelClassNames}
              optionItemHeight={32}
              options={minuteOptions}
              value={currentMinute}
              visibleCount={12}
              onValueChange={(nextMinute) => commitTime(currentHour, nextMinute)}
            />
          )}
        </WheelPickerWrapper>
      </PopoverContent>
    </Popover>
  );
}
