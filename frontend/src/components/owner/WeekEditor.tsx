// Редактор Доступности по прототипу #22: семь дней недели с интервалами
// «HH:MM», Пояс календарь, одно атомарное сохранение недели кнопкой
// «Сохранить Доступность» (ADR-0002). Пересечения и недопустимые границы —
// инлайн-ошибки. Живое предупреждение о накрытых Встречах здесь намеренно
// отсутствует — Встреч ещё не существует (появится с Предстоящими встречами).

import { useState } from "react";

import { ApiError, putAvailability, type AvailabilityDto } from "@/lib/api";
import {
  fieldErrorsToRecord,
  validateAvailability,
  WEEKDAY_KEYS,
  type AvailabilityInput,
  type FieldError,
  type IntervalInput,
  type WeekdayKey,
} from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Варианты Пояса календаря; интервалы — локальные времена в этом поясе. */
const TIME_ZONE_OPTIONS = [
  "Europe/Moscow",
  "Europe/Kaliningrad",
  "Asia/Yekaterinburg",
  "Europe/London",
  "America/New_York",
  "UTC",
];

type Draft = { timezone: string; days: IntervalInput[][] };

function dtoToDraft(dto: AvailabilityDto): Draft {
  return {
    timezone: dto.timezone,
    days: WEEKDAY_KEYS.map((key) => dto[key].map((interval) => ({ ...interval }))),
  };
}

function draftToInput(draft: Draft): AvailabilityInput {
  return {
    timezone: draft.timezone,
    ...WEEKDAY_KEYS.reduce<Record<WeekdayKey, IntervalInput[]>>(
      (acc, key, dayIndex) => ({ ...acc, [key]: draft.days[dayIndex] }),
      {} as Record<WeekdayKey, IntervalInput[]>,
    ),
  };
}

type WeekEditorProps = {
  initial: AvailabilityDto;
};

export function WeekEditor({ initial }: WeekEditorProps) {
  const [draft, setDraft] = useState<Draft>(() => dtoToDraft(initial));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const setIntervalField = (
    dayIndex: number,
    intervalIndex: number,
    field: "start" | "end",
    value: string,
  ): void => {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((day, di) =>
        di !== dayIndex
          ? day
          : day.map((interval, ii) =>
              ii !== intervalIndex ? interval : { ...interval, [field]: value },
            ),
      ),
    }));
  };

  const addInterval = (dayIndex: number): void => {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((day, di) => (di !== dayIndex ? day : [...day, { start: "", end: "" }])),
    }));
  };

  const removeInterval = (dayIndex: number, intervalIndex: number): void => {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((day, di) =>
        di !== dayIndex ? day : day.filter((_, ii) => ii !== intervalIndex),
      ),
    }));
  };

  const rowError = (dayIndex: number, intervalIndex: number): string | undefined => {
    const key = WEEKDAY_KEYS[dayIndex];
    const messages = [
      errors[`${key}[${intervalIndex}]`],
      errors[`${key}[${intervalIndex}].start`],
      errors[`${key}[${intervalIndex}].end`],
    ].filter((message): message is string => message !== undefined);
    return messages.length > 0 ? messages.join("; ") : undefined;
  };

  const handleSave = async (): Promise<void> => {
    if (saving) {
      return;
    }
    setSaved(false);
    const input = draftToInput(draft);
    // Зеркало правил клиента — сообщаем об ошибке до полёта запроса
    const clientErrors: FieldError[] = validateAvailability(input);
    if (clientErrors.length > 0) {
      setErrors(fieldErrorsToRecord(clientErrors));
      return;
    }
    setSaving(true);
    try {
      await putAvailability(input);
      setErrors({});
      setSaved(true);
    } catch (error) {
      // Подстраховка: серверные ошибки полей — инлайн
      if (error instanceof ApiError && error.status === 400 && error.errors !== undefined) {
        setErrors(fieldErrorsToRecord(error.errors));
      }
    } finally {
      setSaving(false);
    }
  };

  const intervalInputClass = (invalid: boolean): string =>
    cn(
      "h-8 w-20 rounded-lg border bg-background px-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      invalid ? "border-destructive" : "border-input",
    );

  return (
    <div className="grid max-w-2xl gap-4">
      <label className="grid gap-1.5 text-sm font-medium">
        Пояс календаря
        <select
          value={draft.timezone}
          onChange={(event) => setDraft((prev) => ({ ...prev, timezone: event.target.value }))}
          className="h-9 w-full max-w-xs rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {TIME_ZONE_OPTIONS.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
        {errors.timezone !== undefined && (
          <span className="text-xs font-normal text-destructive">{errors.timezone}</span>
        )}
        <span className="text-xs font-normal text-muted-foreground">
          Интервалы — локальные времена в этом поясе; смена пояса не пересчитывает их.
        </span>
      </label>

      <div className="grid gap-3">
        {DAY_LABELS.map((label, dayIndex) => {
          const key = WEEKDAY_KEYS[dayIndex];
          return (
            <div key={key} className="grid gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{label}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => addInterval(dayIndex)}
                  aria-label={`Добавить интервал (${label})`}
                >
                  + Интервал
                </Button>
              </div>
              {draft.days[dayIndex].length === 0 && (
                <p className="text-xs text-muted-foreground">День недоступен для записи.</p>
              )}
              {draft.days[dayIndex].map((interval, intervalIndex) => {
                const error = rowError(dayIndex, intervalIndex);
                return (
                  <div key={intervalIndex} className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="09:00"
                        maxLength={5}
                        value={interval.start}
                        aria-label={`${label}, интервал ${intervalIndex + 1}, начало`}
                        aria-invalid={error === undefined ? undefined : true}
                        className={intervalInputClass(error !== undefined)}
                        onChange={(event) =>
                          setIntervalField(dayIndex, intervalIndex, "start", event.target.value)
                        }
                      />
                      <span className="text-muted-foreground">–</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="17:00"
                        maxLength={5}
                        value={interval.end}
                        aria-label={`${label}, интервал ${intervalIndex + 1}, конец`}
                        aria-invalid={error === undefined ? undefined : true}
                        className={intervalInputClass(error !== undefined)}
                        onChange={(event) =>
                          setIntervalField(dayIndex, intervalIndex, "end", event.target.value)
                        }
                      />
                      <button
                        type="button"
                        aria-label={`Удалить интервал ${intervalIndex + 1} (${label})`}
                        onClick={() => removeInterval(dayIndex, intervalIndex)}
                        className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        ×
                      </button>
                    </div>
                    {error !== undefined && (
                      <span className="text-xs text-destructive">{error}</span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" disabled={saving} onClick={() => void handleSave()}>
          {saving ? "Сохраняем…" : "Сохранить Доступность"}
        </Button>
        {saved && <span className="text-sm text-muted-foreground">Доступность сохранена.</span>}
      </div>
    </div>
  );
}
