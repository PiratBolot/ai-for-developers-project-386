// Прототип для реакции — issue #22. Не продакшн.
// Предстоящие встречи: будущие Встречи всех Типов одним списком по времени
// (ADR-0005). Время — как записано на момент Записи; смена Пояса календаря
// не пересчитывает существующие Встречи (ADR-0007).

import { useEffect, useState } from "react";

import { currentCalendarTimeZone, listMeetings, resetMockData, type MeetingDto } from "@/owner/api";
import { timeZoneLabel } from "@/owner/time";
import { DemoPanel } from "@/components/owner/DemoPanel";
import { MeetingCard } from "@/components/owner/MeetingCard";
import { Badge } from "@/components/ui/badge";

type MeetingsState = { status: "loading" } | { status: "ready"; meetings: MeetingDto[] };

export function MeetingsPage() {
  const [state, setState] = useState<MeetingsState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    listMeetings().then((meetings) => {
      if (!cancelled) {
        setState({ status: "ready", meetings });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleReset = (): void => {
    resetMockData();
    listMeetings().then((meetings) => setState({ status: "ready", meetings }));
  };

  const tzLabel = timeZoneLabel(currentCalendarTimeZone());

  return (
    <section className="flex flex-col gap-6 py-2">
      <div className="flex flex-col items-start gap-3">
        <Badge variant="secondary">Прототип для реакции · данные из мока</Badge>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Предстоящие встречи</h1>
        <p className="max-w-xl text-muted-foreground">
          Будущие Встречи всех Типов одним списком, по времени. Время — {tzLabel}, показывается как
          записано на момент Записи; смена Пояса календаря не пересчитывает существующие Встречи.
        </p>
      </div>

      {state.status === "loading" ? (
        <div className="grid max-w-2xl gap-3" aria-label="Загружаем Предстоящие встречи">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : state.meetings.length === 0 ? (
        <p className="max-w-2xl rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          Предстоящих Встреч нет.
        </p>
      ) : (
        <div className="grid max-w-2xl gap-3">
          {state.meetings.map((meeting) => (
            <MeetingCard key={meeting.id} meeting={meeting} />
          ))}
        </div>
      )}

      <DemoPanel onReset={handleReset} />
    </section>
  );
}
