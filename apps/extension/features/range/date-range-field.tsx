import { Calendar as CalendarIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Matcher } from 'react-day-picker';
import { ko } from 'react-day-picker/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { calendarDateToDate, dateToCalendarDate, formatDateInput } from './range-selection-display';
import { nextRangeOnDayClick } from './range-selection-pick';

interface DateRangeValue {
  /** 'YYYY-MM-DD' 또는 null */
  startDate: string | null;
  endDate: string | null;
}

interface DateRangeFieldProps {
  id: string;
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  /** KST 오늘. 이후 날짜는 달력에서 고를 수 없다 */
  today: string;
  /** 확인된 최초 플레이일. 있으면 그 이전 날짜를 고를 수 없다 (S-02-B 노트) */
  minDate: string | null;
  invalidFields: { startDate: boolean; endDate: boolean };
  /** 오류 문구 요소 id (aria-describedby) */
  errorId?: string;
}

/**
 * 시작일 ~ 종료일 입력 (Figma DateInput 2개). 두 칸 중 어느 쪽을 눌러도 같은 기간 달력이 열린다.
 * 달력에서 첫 클릭은 시작일, 두 번째 클릭은 종료일이 되고 달력이 닫힌다. 고른 날짜는 바로 위 칸에 보인다.
 */
export function DateRangeField({
  id,
  value,
  onChange,
  today,
  minDate,
  invalidFields,
  errorId,
}: DateRangeFieldProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const todayDate = calendarDateToDate(today);
  const minDateValue = minDate ? calendarDateToDate(minDate) : undefined;
  const from = value.startDate ? calendarDateToDate(value.startDate) : undefined;
  const to = value.endDate ? calendarDateToDate(value.endDate) : undefined;
  const disabled: Matcher[] = [{ after: todayDate }];
  if (minDateValue) disabled.push({ before: minDateValue });

  const openFrom = (button: HTMLButtonElement) => {
    openerRef.current = button;
    setOpen(true);
  };

  const field = (key: keyof DateRangeValue, label: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={`${id}-${key}`} className="text-caption-strong text-muted-foreground">
        {label}
      </label>
      <button
        id={`${id}-${key}`}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalidFields[key] || undefined}
        aria-describedby={invalidFields[key] ? errorId : undefined}
        onClick={(event) => openFrom(event.currentTarget)}
        className={cn(
          'flex h-10.5 w-full items-center gap-1.5 rounded-md border border-input bg-popover px-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
          invalidFields[key] && 'border-[1.5px] border-destructive',
        )}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-body-md',
            value[key] ? 'text-foreground' : 'text-tertiary',
          )}
        >
          {value[key] ? formatDateInput(value[key]) : '날짜 선택'}
        </span>
        <CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="flex items-end gap-2">
          {field('startDate', '시작일')}
          <span aria-hidden="true" className="pb-2.5 text-body-sm text-muted-foreground">
            ~
          </span>
          {field('endDate', '종료일')}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-auto"
        aria-label="기간 선택 달력"
        // 열리면 달력이 시작일(없으면 오늘)에 포커스를 준다. 키보드로 바로 날짜를 옮길 수 있다
        onOpenAutoFocus={(event) => event.preventDefault()}
        // 날짜 칸을 다시 눌러도 닫혔다 열리지 않게, 두 칸 영역은 바깥 클릭으로 보지 않는다
        onInteractOutside={(event) => {
          if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
        }}
        // Trigger 없이 열었으므로 닫힐 때 연 칸으로 포커스를 돌려준다
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
      >
        <Calendar
          autoFocus
          mode="range"
          locale={ko}
          selected={from ? { from, to } : undefined}
          defaultMonth={from ?? todayDate}
          startMonth={minDateValue}
          endMonth={todayDate}
          disabled={disabled}
          onSelect={(_range, day) => {
            const next = nextRangeOnDayClick(value, dateToCalendarDate(day));
            onChange(next);
            if (next.endDate) setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
