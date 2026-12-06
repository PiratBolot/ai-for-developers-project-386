// Прототип для реакции — issue #22. Не продакшн.
// Редактор Доступности: интервалы по дням недели в Поясе календаря (ADR-0002),
// атомарная замена недели одной кнопкой, предупреждение при накрытии Встреч (ADR-0007).

import { useEffect, useState } from "react";

import {
  getAvailability,
  listMeetings,
  resetMockData,
  type AvailabilityDto,
  type MeetingDto,
} from "@/owner/api";
import { DemoPanel } from "@/components/owner/DemoPanel";
import { WeekEditor } from "@/components/owner/WeekEditor";
import { Badge } from "@/components/ui/badge";

type AvailabilityState =
  | { status: "loading" }
  | { status: "ready"; availability: AvailabilityDto; meetings: MeetingDto[]; version: number };

export function AvailabilityPage() {
  const [state, setState] = useState<AvailabilityState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAvailability(), listMeetings()]).then(([availability, meetings]) => {
      if (!cancelled) {
        setState({ status: "ready", availability, meetings, version: 0 });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Повторная загрузка — только из обработчика сброса мока. */
  const reload = async (): Promise<void> => {
    const [availability, meetings] = await Promise.all([getAvailability(), listMeetings()]);
    setState((prev) => ({
      status: "ready",
      availability,
      meetings,
      version: prev.status === "loading" ? 0 : prev.version + 1,
    }));
  };

  const handleReset = (): void => {
    resetMockData();
    void reload();
  };

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <Badge variant="secondary">Прототип для реакции · данные из мока</Badge>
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
        // key пересоздаёт редактор после сброса мока — черновик заново из seed
        <WeekEditor key={state.version} initial={state.availability} meetings={state.meetings} />
      )}

      <DemoPanel onReset={handleReset} />
    </section>
  );
}
