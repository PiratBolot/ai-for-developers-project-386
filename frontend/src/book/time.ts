// Прототип для реакции — issue #21. Не продакшн.
// Логика времени повторяет правила ADR-0004: единственный Пояс календаря,
// «сейчас» с минутой, слоты не пересекают полночь (ADR-0002),
// Шаг стартов равен длительности типа (ADR-0001).

export type Interval = { start: string; end: string };

export type MeetingInterval = { date: string; start: string; end: string };

export type DayChip = { weekday: string; day: string; month: string };

export function hhmmToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToHhmm(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Сегодняшняя дата «YYYY-MM-DD» в Поясе календаря. */
export function todayInZone(timeZone: string): string {
  // en-CA форматирует дату как YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(Date.now());
}

export function addDays(date: string, days: number): string {
  const utc = new Date(`${date}T00:00:00Z`);
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

/** Индекс дня недели: 0 — понедельник, 6 — воскресенье. */
export function weekdayIndex(date: string): number {
  const utc = new Date(`${date}T00:00:00Z`);
  return (utc.getUTCDay() + 6) % 7;
}

/** Смещение зоны в миллисекундах на момент inst (Europe/Moscow → +10800000). */
function zoneOffsetMs(inst: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(inst);
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(name);
  if (!match) {
    return 0;
  }
  const sign = match[1] === "+" ? 1 : -1;
  const hours = Number(match[2]);
  const minutes = match[3] === undefined ? 0 : Number(match[3]);
  return sign * (hours * 60 + minutes) * 60_000;
}

/** Мгновение наивного локального времени date + «HH:MM» в Поясе календаря. */
export function naiveToEpoch(date: string, hhmm: string, timeZone: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = hhmm.split(":").map(Number);
  const naive = Date.UTC(year, month - 1, day, hours, minutes);
  // Двухпроходное разрешение офсета — на случай перехода DST в эту минуту
  let offset = zoneOffsetMs(naive, timeZone);
  offset = zoneOffsetMs(naive - offset, timeZone);
  return naive - offset;
}

/** «Сейчас» с минутой (ADR-0004): мгновение начала текущей минуты. */
export function currentMinuteEpoch(): number {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

/** Метка пояса для экрана: «Europe/Moscow (UTC+3)». */
export function timeZoneLabel(timeZone: string, now = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(now);
  const raw = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(raw);
  if (!match) {
    return `${timeZone} (UTC+0)`;
  }
  const minutes = match[3] === undefined ? 0 : Number(match[3]);
  const offset =
    minutes === 0 ? `${match[1]}${Number(match[2])}` : `${match[1]}${Number(match[2])}:${match[3]}`;
  return `${timeZone} (UTC${offset})`;
}

/** Дата для человека: «воскресенье, 6 декабря». */
export function formatDateLong(date: string): string {
  const utc = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(utc);
}

/** Подписи чипа дня: «вс», «6», «дек.». */
export function dayChipParts(date: string): DayChip {
  const utc = new Date(`${date}T00:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" }).format(utc),
    day: String(utc.getUTCDate()),
    month: new Intl.DateTimeFormat("ru-RU", { month: "short", timeZone: "UTC" }).format(utc),
  };
}

/** Слияние примыкающих интервалов Доступности (ADR-0002). */
export function mergeAdjacent(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && hhmmToMinutes(interval.start) <= hhmmToMinutes(last.end)) {
      last.end = minutesToHhmm(Math.max(hhmmToMinutes(last.end), hhmmToMinutes(interval.end)));
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

/** Вычисление Слотов (GLOSSARY): старт на сетке Доступности с Шагом стартов,
 *  слот целиком внутри интервала, не пересекает существующие Встречи
 *  и не в прошлом («сейчас» с минутой, ADR-0004). */
export function computeSlots(input: {
  date: string;
  intervals: Interval[];
  durationMinutes: number;
  meetings: MeetingInterval[];
  timeZone: string;
  nowMinuteEpoch: number;
}): string[] {
  const starts: string[] = [];
  for (const interval of mergeAdjacent(input.intervals)) {
    const from = hhmmToMinutes(interval.start);
    const to = hhmmToMinutes(interval.end); // «24:00» → 1440
    for (let start = from; start + input.durationMinutes <= to; start += input.durationMinutes) {
      const overlaps = input.meetings.some((meeting) => {
        if (meeting.date !== input.date) {
          return false;
        }
        const meetingStart = hhmmToMinutes(meeting.start);
        const meetingEnd = hhmmToMinutes(meeting.end);
        return start < meetingEnd && meetingStart < start + input.durationMinutes;
      });
      if (overlaps) {
        continue;
      }
      if (naiveToEpoch(input.date, minutesToHhmm(start), input.timeZone) < input.nowMinuteEpoch) {
        continue;
      }
      starts.push(minutesToHhmm(start));
    }
  }
  return starts;
}

/** Старты на сетке Доступности и Шага стартов — без учёта занятости и прошлого.
 *  Для перевалидации slot_off_grid на POST (ADR-0006). */
export function gridStarts(intervals: Interval[], durationMinutes: number): string[] {
  const starts: string[] = [];
  for (const interval of mergeAdjacent(intervals)) {
    const from = hhmmToMinutes(interval.start);
    const to = hhmmToMinutes(interval.end);
    for (let start = from; start + durationMinutes <= to; start += durationMinutes) {
      starts.push(minutesToHhmm(start));
    }
  }
  return starts;
}
