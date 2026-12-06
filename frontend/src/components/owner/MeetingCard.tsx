// Прототип для реакции — issue #22. Не продакшн.
// Встреча из Предстоящих: тип, дата, время «как записано», Данные гостя.
// Комментарий показываем — граница ADR-0003 решила её отображение за #22.

import type { MeetingDto } from "@/owner/api";
import { formatDateLong } from "@/owner/time";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MeetingCardProps = {
  meeting: MeetingDto;
};

export function MeetingCard({ meeting }: MeetingCardProps) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{meeting.meetingType.name}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {formatDateLong(meeting.date)} · {meeting.startTime}–{meeting.endTime}
        </p>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        <p>{meeting.guest.name}</p>
        <p className="text-muted-foreground">{meeting.guest.email}</p>
        {meeting.guest.comment !== undefined && (
          <p className="mt-1 rounded-lg bg-muted px-2 py-1 text-sm whitespace-pre-wrap">
            «{meeting.guest.comment}»
          </p>
        )}
      </CardContent>
    </Card>
  );
}
