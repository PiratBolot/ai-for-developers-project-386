// Экран записи гостя по прототипу #21: список Типов встреч → после выбора
// карточка типа слева, справа лента из 14 дней Окна записи (ADR-0004) →
// Слоты выбранного дня. Форма Данных гостя и подтверждение Записи — тикет #28.
// Время показано только в Поясе календаря; пояс браузера не используется.

import { useCallback, useEffect, useRef, useState } from "react";

import { getAvailability, listMeetingTypes, listSlots, type MeetingTypeDto } from "@/lib/api";
import { bookingWindow, timeZoneLabel } from "@/lib/time";
import { DayStrip, type DayStripDay } from "@/components/book/DayStrip";
import { MeetingTypeList } from "@/components/book/MeetingTypeList";
import { SlotPicker } from "@/components/book/SlotPicker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type TypesState = { status: "loading" } | { status: "ready"; types: MeetingTypeDto[] };

export function BookPage() {
  const [typesState, setTypesState] = useState<TypesState>({ status: "loading" });
  const [calendarZone, setCalendarZone] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selectedType, setSelectedType] = useState<MeetingTypeDto | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [slotsByDate, setSlotsByDate] = useState<Record<string, string[]>>({});
  const [daysLoading, setDaysLoading] = useState(false);
  const refreshSeq = useRef(0);

  // Шаг 1 — Типы встреч (ADR-0005: сортирует сервер) и Пояс календаря из
  // Доступности (ADR-0004): по нему строится Окно записи и метки времени.
  useEffect(() => {
    let cancelled = false;
    Promise.all([listMeetingTypes(), getAvailability()])
      .then(([types, availability]) => {
        if (cancelled) {
          return;
        }
        setTypesState({ status: "ready", types });
        setCalendarZone(availability.timezone);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Занятость всех 14 дней Окна записи для выбранного Типа (advisory-превью,
   *  ADR-0006): список Слотов — снапшот, истина — POST /meetings. */
  const refreshDays = useCallback(async (type: MeetingTypeDto, timeZone: string): Promise<void> => {
    const seq = refreshSeq.current + 1;
    refreshSeq.current = seq;
    const dates = bookingWindow(timeZone);
    const responses = await Promise.all(dates.map((date) => listSlots(type.id, date)));
    if (seq !== refreshSeq.current) {
      return;
    }
    const byDate: Record<string, string[]> = {};
    for (const response of responses) {
      byDate[response.date] = response.starts;
    }
    setSlotsByDate(byDate);
    setDaysLoading(false);
    setSelectedSlot(null);
    // Первый день с Слотами выбирается сам; если таких нет — день не выбран
    setSelectedDate(dates.find((date) => byDate[date].length > 0) ?? null);
  }, []);

  useEffect(() => {
    if (selectedType === null || calendarZone === null) {
      return;
    }
    void refreshDays(selectedType, calendarZone);
  }, [selectedType, calendarZone, refreshDays]);

  const handleSelectType = (type: MeetingTypeDto): void => {
    setSelectedType(type);
    setSelectedDate(null);
    setSelectedSlot(null);
    setSlotsByDate({});
    setDaysLoading(true);
  };

  const handleBackToTypes = (): void => {
    setSelectedType(null);
    setSelectedDate(null);
    setSelectedSlot(null);
    setSlotsByDate({});
  };

  const handleSelectDate = (date: string): void => {
    setSelectedDate(date);
    setSelectedSlot(null);
    // Немое обновление снапшота Слотов дня (advisory-превью, ADR-0006)
    if (selectedType !== null) {
      listSlots(selectedType.id, date)
        .then((response) => {
          setSlotsByDate((prev) => ({ ...prev, [response.date]: response.starts }));
        })
        .catch(() => {
          // Снапшот остаётся прежним — истина на POST /meetings
        });
    }
  };

  const handleSelectSlot = (start: string): void => {
    setSelectedSlot(start);
  };

  const tzLabel = calendarZone === null ? null : timeZoneLabel(calendarZone);
  const windowDays: DayStripDay[] =
    calendarZone === null
      ? []
      : bookingWindow(calendarZone).map((date, index) => ({
          date,
          isToday: index === 0,
          busy: (slotsByDate[date] ?? []).length === 0,
        }));

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Запись на встречу</h1>
        <p className="max-w-xl text-muted-foreground">
          Выберите Тип встречи, день из Окна записи и свободный Слот — Запись создаётся без
          регистрации.
          {tzLabel !== null && <> Время — в Поясе календаря: {tzLabel}.</>}
        </p>
      </div>

      {loadError ? (
        <p role="alert" className="max-w-2xl rounded-xl border border-dashed p-6 text-center">
          Не удалось загрузить календарь — обновите страницу.
        </p>
      ) : selectedType === null ? (
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="font-heading text-lg font-medium">Выберите Тип встречи</h2>
          {typesState.status === "loading" ? (
            <div className="grid gap-3" aria-label="Загружаем Типы встреч">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : (
            <MeetingTypeList types={typesState.types} onSelect={handleSelectType} />
          )}
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-[280px_1fr]">
          <Card className="h-fit md:sticky md:top-20">
            <CardHeader>
              <button
                type="button"
                onClick={handleBackToTypes}
                className="text-sm text-muted-foreground outline-none transition-colors hover:text-foreground"
              >
                ← Все Типы встреч
              </button>
              <CardTitle className="text-xl">{selectedType.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{selectedType.description}</p>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              <p>Длительность: {selectedType.durationMinutes} мин</p>
              {tzLabel !== null && <p className="text-muted-foreground">Время — {tzLabel}</p>}
            </CardContent>
          </Card>
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h2 className="font-heading text-lg font-medium">Выберите день</h2>
              <DayStrip
                days={windowDays}
                selected={selectedDate}
                loading={daysLoading}
                onSelect={handleSelectDate}
              />
            </div>
            {selectedDate !== null && (
              <div className="flex flex-col gap-2">
                <h2 className="font-heading text-lg font-medium">Выберите время</h2>
                {tzLabel !== null && (
                  <p className="text-sm text-muted-foreground">
                    Пояс календаря: {tzLabel} — время показано в поясе владельца.
                  </p>
                )}
                <SlotPicker
                  starts={slotsByDate[selectedDate] ?? []}
                  selected={selectedSlot}
                  onSelect={handleSelectSlot}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
