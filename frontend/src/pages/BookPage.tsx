// Прототип для реакции — issue #21. Не продакшн-экран: данные из мока (src/book/api.ts).
// Продакшн-реализация придёт по спеке: контракт ADR-0005 + сгенерированный клиент.

import { useCallback, useEffect, useRef, useState } from "react";

import {
  bookingWindowDays,
  calendarTimeZone,
  createMeeting,
  EMAIL_PATTERN,
  isApiError,
  listMeetingTypes,
  listSlots,
  resetMockData,
  type DemoControls,
  type FieldError,
  type MeetingDto,
  type MeetingTypeDto,
} from "@/book/api";
import { timeZoneLabel } from "@/book/time";
import { DayStrip, type DayStripDay } from "@/components/book/DayStrip";
import { DemoPanel } from "@/components/book/DemoPanel";
import {
  GuestForm,
  type GuestFieldErrors,
  type GuestFormValues,
} from "@/components/book/GuestForm";
import { MeetingTypeList } from "@/components/book/MeetingTypeList";
import { ResultPanel } from "@/components/book/ResultPanel";
import { SlotPicker, type SlotAlertKind } from "@/components/book/SlotPicker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type TypesState = { status: "loading" } | { status: "ready"; types: MeetingTypeDto[] };

/** Ошибки полей из конверта 400 → инлайн у полей формы. */
function errorsFromApi(errors: FieldError[]): GuestFieldErrors {
  const mapped: GuestFieldErrors = {};
  for (const error of errors) {
    if (error.field === "guest.name") {
      mapped.name = error.message;
    } else if (error.field === "guest.email") {
      mapped.email = error.message;
    } else if (error.field === "guest.comment") {
      mapped.comment = error.message;
    }
  }
  return mapped;
}

/** Клиентское зеркало правил ADR-0003 — сообщаем об ошибке до полёта запроса. */
function validateGuest(values: GuestFormValues): GuestFieldErrors {
  const errors: GuestFieldErrors = {};
  const name = values.name.trim();
  if (name.length === 0) {
    errors.name = "Введите имя";
  } else if (name.length > 100) {
    errors.name = "Имя — максимум 100 символов";
  }
  const email = values.email.trim();
  if (email.length === 0) {
    errors.email = "Введите почту";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Похоже, в почте опечатка";
  }
  if (values.comment.trim().length > 500) {
    errors.comment = "Комментарий — максимум 500 символов";
  }
  return errors;
}

export function BookPage() {
  const [typesState, setTypesState] = useState<TypesState>({ status: "loading" });
  const [selectedType, setSelectedType] = useState<MeetingTypeDto | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [slotsByDate, setSlotsByDate] = useState<Record<string, string[]>>({});
  const [daysLoading, setDaysLoading] = useState(false);
  const [guestValues, setGuestValues] = useState<GuestFormValues>({
    name: "",
    email: "",
    comment: "",
  });
  const [fieldErrors, setFieldErrors] = useState<GuestFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<MeetingDto | null>(null);
  const [alert, setAlert] = useState<SlotAlertKind | null>(null);
  const [demo, setDemo] = useState<DemoControls>({
    forceConflictOnce: false,
    forcePastOnce: false,
  });
  const demoRef = useRef<DemoControls>({ forceConflictOnce: false, forcePastOnce: false });
  const refreshSeq = useRef(0);
  const slotZoneRef = useRef<HTMLDivElement>(null);

  const tzLabel = timeZoneLabel(calendarTimeZone);
  const windowDays = bookingWindowDays();

  // Шаг 1 — список Типов встреч (ADR-0005: name asc, при равных — id asc)
  useEffect(() => {
    let cancelled = false;
    listMeetingTypes().then((types) => {
      if (!cancelled) {
        setTypesState({ status: "ready", types });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Занятость всех 14 дней Окна записи для выбранного Типа (advisory-превью, ADR-0006).
   *  Состояние загрузки выставляет обработчик события; здесь — только синхронизация с моком. */
  const refreshDays = useCallback(async (type: MeetingTypeDto): Promise<void> => {
    const seq = refreshSeq.current + 1;
    refreshSeq.current = seq;
    const dates = bookingWindowDays();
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
    setSelectedDate(dates.find((date) => byDate[date].length > 0) ?? null);
  }, []);

  useEffect(() => {
    if (selectedType === null) {
      return;
    }
    void refreshDays(selectedType);
  }, [selectedType, refreshDays]);

  // Немое обновление снапшота Слотов выбранного дня (advisory-превью):
  // кэш из загрузки полосы показывается сразу, свежие данные приходят сами.
  useEffect(() => {
    if (selectedType === null || selectedDate === null) {
      return;
    }
    let cancelled = false;
    listSlots(selectedType.id, selectedDate).then((response) => {
      if (!cancelled) {
        setSlotsByDate((prev) => ({ ...prev, [response.date]: response.starts }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedType, selectedDate]);

  const handleSelectType = (type: MeetingTypeDto): void => {
    setSelectedType(type);
    setSelectedDate(null);
    setSelectedSlot(null);
    setResult(null);
    setAlert(null);
    setDaysLoading(true);
  };

  const handleBackToTypes = (): void => {
    setSelectedType(null);
    setSelectedDate(null);
    setSelectedSlot(null);
    setResult(null);
    setAlert(null);
  };

  const handleSelectDate = (date: string): void => {
    setSelectedDate(date);
    setSelectedSlot(null);
    setAlert(null);
  };

  const handleSelectSlot = (start: string): void => {
    setSelectedSlot(start);
    setAlert(null);
    setFieldErrors({});
  };

  const handleSubmit = async (): Promise<void> => {
    if (selectedType === null || selectedDate === null || selectedSlot === null || submitting) {
      return;
    }
    const errors = validateGuest(guestValues);
    if (errors.name !== undefined || errors.email !== undefined || errors.comment !== undefined) {
      setFieldErrors(errors);
      return;
    }
    const name = guestValues.name.trim();
    const email = guestValues.email.trim();
    const comment = guestValues.comment.trim();
    setSubmitting(true);
    try {
      const meeting = await createMeeting(
        {
          meetingTypeId: selectedType.id,
          date: selectedDate,
          startTime: selectedSlot,
          // Пустой после trim Комментарий не отправляется вовсе (ADR-0003)
          guest: comment.length > 0 ? { name, email, comment } : { name, email },
        },
        demoRef.current,
      );
      setResult(meeting);
      setAlert(null);
      setFieldErrors({});
    } catch (error) {
      if (!isApiError(error)) {
        return;
      }
      if (error.status === 409 || error.status === 422) {
        // ADR-0006: инлайн-сообщение у зоны выбора, введённые Данные гостя
        // сохраняются, список Слотов дня обновляется, фокус — к выбору Слота.
        setAlert(error.status === 409 ? "conflict" : "past");
        setSelectedSlot(null);
        const response = await listSlots(selectedType.id, selectedDate);
        setSlotsByDate((prev) => ({ ...prev, [response.date]: response.starts }));
        slotZoneRef.current?.focus();
      } else if (error.status === 400 && error.errors !== undefined) {
        setFieldErrors(errorsFromApi(error.errors));
      }
    } finally {
      setSubmitting(false);
      setDemo({ ...demoRef.current });
    }
  };

  const handleRestart = (): void => {
    setResult(null);
    setSelectedSlot(null);
    setAlert(null);
    if (selectedType !== null) {
      // Новая Встреча уже в моке — занятость дней изменилась
      setDaysLoading(true);
      void refreshDays(selectedType);
    }
  };

  const handleDemoChange = (patch: Partial<DemoControls>): void => {
    demoRef.current = { ...demoRef.current, ...patch };
    setDemo({ ...demoRef.current });
  };

  const handleDemoReset = (): void => {
    resetMockData();
    setResult(null);
    setSelectedSlot(null);
    setAlert(null);
    if (selectedType !== null) {
      setDaysLoading(true);
      void refreshDays(selectedType);
    }
  };

  const days: DayStripDay[] = windowDays.map((date) => ({
    date,
    isToday: date === windowDays[0],
    busy: (slotsByDate[date] ?? []).length === 0,
  }));

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <Badge variant="secondary">Прототип для реакции · данные из мока</Badge>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Запись на встречу</h1>
        <p className="max-w-xl text-muted-foreground">
          Выберите Тип встречи, день и свободный Слот — Запись создаётся без регистрации. Время
          проходит в календаре владельца: {tzLabel}.
        </p>
      </div>

      {result !== null ? (
        <ResultPanel meeting={result} timeZone={calendarTimeZone} onRestart={handleRestart} />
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
              <p className="text-muted-foreground">Время — {tzLabel}</p>
            </CardContent>
          </Card>
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h2 className="font-heading text-lg font-medium">Выберите день</h2>
              <DayStrip
                days={days}
                selected={selectedDate}
                loading={daysLoading}
                onSelect={handleSelectDate}
              />
            </div>
            {selectedDate !== null && (
              <div
                ref={slotZoneRef}
                tabIndex={-1}
                className="flex flex-col gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <h2 className="font-heading text-lg font-medium">Выберите время</h2>
                <SlotPicker
                  starts={slotsByDate[selectedDate] ?? []}
                  selected={selectedSlot}
                  alert={alert}
                  onSelect={handleSelectSlot}
                />
              </div>
            )}
            {selectedSlot !== null && (
              <div className="flex flex-col gap-2">
                <h2 className="font-heading text-lg font-medium">Подтвердите Запись</h2>
                <GuestForm
                  values={guestValues}
                  errors={fieldErrors}
                  submitting={submitting}
                  onChange={(patch) => {
                    setGuestValues((prev) => ({ ...prev, ...patch }));
                    // Правка поля снимает его ошибку — ошибка живёт до нового ввода
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      for (const key of Object.keys(patch) as Array<keyof GuestFormValues>) {
                        delete next[key];
                      }
                      return next;
                    });
                  }}
                  onSubmit={() => void handleSubmit()}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <DemoPanel value={demo} onChange={handleDemoChange} onReset={handleDemoReset} />
    </section>
  );
}
