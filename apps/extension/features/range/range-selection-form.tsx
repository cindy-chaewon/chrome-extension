import { getKstToday } from '@previously-on/shared';
import { type ReactNode, useId } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { RoomContext } from '@/features/room/room-context';
import { cn } from '@/lib/utils';
import { DateRangeField } from './date-range-field';
import {
  RANGE_SELECTION_ERROR_MESSAGES,
  type RangeSelection,
  type RangeSelectionErrorCode,
  validateRangeSelection,
} from './range-selection';
import { getRangeSelectionDisplay } from './range-selection-display';

interface RangeSelectionFormProps {
  room: Extract<RoomContext, { status: 'READY' }>;
  selection: RangeSelection;
  rangeError: RangeSelectionErrorCode | null;
  onChange: (selection: RangeSelection) => void;
}

/**
 * S-02 만들기 탭 본문: 안내 → 범위 선택 카드 2개(처음부터 지금까지 / 직접 날짜 선택).
 * 직접 날짜 선택을 고르면 카드 안에 시작일·종료일과 오류 문구가 펼쳐진다(S-02-B·C).
 * 날짜 정보를 확인할 수 없으면 직접 날짜 선택을 비활성화하고 이유를 보인다(S-02-C 노트).
 */
export function RangeSelectionForm({
  room,
  selection,
  rangeError,
  onChange,
}: RangeSelectionFormProps) {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  const today = getKstToday();
  const dateUnavailable = room.dateSelection === 'UNAVAILABLE';
  const result = validateRangeSelection(selection, {
    dateSelection: room.dateSelection,
    firstPlayDate: room.firstPlayDate,
    today,
  });
  const display = getRangeSelectionDisplay(selection, result, rangeError);
  const custom = selection.mode === 'CUSTOM' ? selection : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-title-lg text-foreground">어떤 이야기를 돌아볼까요?</h2>
        <p className="text-body-sm text-muted-foreground">
          함께 만들어 온 이야기를 한 편의 에피소드로 만나보세요.
        </p>
      </div>

      <RadioGroup
        aria-label="이야기 범위"
        value={selection.mode}
        onValueChange={(mode) =>
          onChange(
            mode === 'ALL' ? { mode: 'ALL' } : { mode: 'CUSTOM', startDate: null, endDate: null },
          )
        }
      >
        <RangeOptionCard
          id={`${baseId}-all`}
          value="ALL"
          checked={selection.mode === 'ALL'}
          title="처음부터 지금까지"
          description="함께 만들어 온 전체 이야기를 만나보세요."
        />
        <RangeOptionCard
          id={`${baseId}-custom`}
          value="CUSTOM"
          checked={selection.mode === 'CUSTOM'}
          disabled={dateUnavailable}
          title="직접 날짜 선택"
          description={
            dateUnavailable
              ? RANGE_SELECTION_ERROR_MESSAGES.DATE_SELECTION_UNAVAILABLE
              : '다시 만나고 싶은 기간의 이야기를 골라보세요.'
          }
        >
          {custom && (
            <>
              <DateRangeField
                id={baseId}
                value={{ startDate: custom.startDate, endDate: custom.endDate }}
                onChange={(range) => onChange({ mode: 'CUSTOM', ...range })}
                today={today}
                minDate={room.firstPlayDate}
                invalidFields={display.invalidFields}
                errorId={errorId}
              />
              {display.message && (
                <p id={errorId} role="alert" className="text-caption-strong text-destructive">
                  {display.message}
                </p>
              )}
            </>
          )}
        </RangeOptionCard>
      </RadioGroup>
    </div>
  );
}

interface RangeOptionCardProps {
  id: string;
  value: RangeSelection['mode'];
  checked: boolean;
  disabled?: boolean;
  title: string;
  description: string;
  /** 선택했을 때 카드 안에 펼칠 내용 */
  children?: ReactNode;
}

/** Figma RadioGroupItem(Label 카드). 선택하면 brand/soft 배경 + brand 1.5px 테두리. */
function RangeOptionCard({
  id,
  value,
  checked,
  disabled = false,
  title,
  description,
  children,
}: RangeOptionCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-4',
        checked ? 'border-[1.5px] border-primary bg-accent' : 'border-border bg-card',
        disabled && 'opacity-60',
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          'flex items-start gap-2.5',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
      >
        <RadioGroupItem id={id} value={value} disabled={disabled} className="mt-0.5" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-body-md-strong text-foreground">{title}</span>
          <span className="text-caption text-muted-foreground">{description}</span>
        </span>
      </label>
      {children}
    </div>
  );
}
