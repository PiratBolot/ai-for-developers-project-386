// Экран «Доступность» по прототипу #22: один атомарный черновик недели
// (семь дней + Пояс календарь) и одна кнопка «Сохранить Доступность» (ADR-0002).
// Данные предзаполнены seed'ом (Пн–Пт 09:00–17:00, Europe/Moscow) — их отдаёт
// сервер. Пересечения и недопустимые границы — инлайн-ошибки.

import { useEffect, useState } from "react";

import { getAvailability, type AvailabilityDto } from "@/lib/api";
import { WeekEditor } from "@/components/owner/WeekEditor";

type AvailabilityState = { status: "loading" } | { status: "ready"; availability: AvailabilityDto };

export function AvailabilityPage() {
  const [state, setState] = useState<AvailabilityState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    getAvailability().then((availability) => {
      if (!cancelled) {
        setState({ status: "ready", availability });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Доступность</h1>
        <p className="max-w-xl text-muted-foreground">
          Интервалы по дням недели в Поясе календаря; день без интервалов недоступен для записи.
          Сохранение — атомарная замена всей недели.
        </p>
      </div>

      {state.status === "loading" ? (
        <div className="grid max-w-2xl gap-3" aria-label="Загружаем Доступность">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : (
        <WeekEditor initial={state.availability} />
      )}
    </section>
  );
}
