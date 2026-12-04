import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  type ChevronProps,
  type DayButtonProps,
  DayPicker,
  type DayPickerProps,
  getDefaultClassNames,
} from 'react-day-picker';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * shadcn Calendar(react-day-picker)를 S-02 기간 선택에 맞게 줄였다.
 * 열린 달력의 Figma 시안이 없어 프로젝트 토큰으로 맞췄다: 시작·종료일 brand, 사이 날짜 brand/soft 띠,
 * 오늘 bg/muted, 비활성·바깥 날짜 text/tertiary. 날짜 모양은 날짜 버튼에서 modifiers로 한 번에 정한다.
 * 내부 컴포넌트는 모듈 수준에 둔다. 렌더링마다 새로 만들면 날짜 버튼이 다시 마운트되어 키보드 포커스를 잃는다.
 */
function Calendar({ className, classNames, showOutsideDays = true, ...props }: DayPickerProps) {
  const defaults = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-1 [--cell-size:--spacing(9)]', className)}
      classNames={{
        root: cn('w-fit', defaults.root),
        months: cn('relative flex flex-col', defaults.months),
        month: cn('flex w-full flex-col gap-3', defaults.month),
        nav: cn('absolute inset-x-0 top-0 flex items-center justify-between', defaults.nav),
        button_previous: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-(--cell-size) aria-disabled:opacity-40',
          defaults.button_previous,
        ),
        button_next: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-(--cell-size) aria-disabled:opacity-40',
          defaults.button_next,
        ),
        month_caption: cn(
          'flex h-(--cell-size) items-center justify-center px-(--cell-size)',
          defaults.month_caption,
        ),
        caption_label: cn(
          'text-body-md-strong text-foreground select-none',
          defaults.caption_label,
        ),
        month_grid: cn('w-full border-collapse', defaults.month_grid),
        weekdays: cn('flex', defaults.weekdays),
        weekday: cn(
          'w-(--cell-size) text-caption text-muted-foreground select-none',
          defaults.weekday,
        ),
        week: cn('mt-1 flex w-full', defaults.week),
        day: cn('size-(--cell-size) p-0 text-center', defaults.day),
        hidden: cn('invisible', defaults.hidden),
        ...classNames,
      }}
      components={{ Chevron: CalendarChevron, DayButton: CalendarDayButton }}
      {...props}
    />
  );
}

function CalendarChevron({ className, orientation, ...props }: ChevronProps) {
  const Icon = orientation === 'left' ? ChevronLeftIcon : ChevronRightIcon;
  return <Icon aria-hidden="true" className={cn('size-4', className)} {...props} />;
}

function CalendarDayButton({ className, day: _day, modifiers, ...props }: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  // 키보드로 날짜를 옮기면 react-day-picker가 focused를 바꾼다. 그 날짜 버튼에 실제 포커스를 준다.
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'flex size-(--cell-size) items-center justify-center rounded-md text-body-md text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
        modifiers.today && 'bg-muted',
        modifiers.outside && 'text-tertiary',
        modifiers.range_middle && 'rounded-none bg-accent text-foreground hover:bg-accent',
        modifiers.selected &&
          !modifiers.range_middle &&
          'bg-primary text-primary-foreground hover:bg-brand-600',
        modifiers.disabled && 'text-tertiary opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Calendar };
