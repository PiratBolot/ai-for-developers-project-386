// Прототип для реакции — issue #22. Не продакшн.
// Правила времени — ADR-0002/0004: интервалы «HH:MM» минутной гранулярности,
// «24:00» — только конец; Пояс календаря один, время показывается как записано.

export type Interval = { start: string; end: string };

export type MeetingInterval = { date: string; start: string; end: string };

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

/** Мгновение наивного локального времени date + «HH:MM» в поясе. */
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

/** Дата для человека: «понедельник, 7 декабря». */
export function formatDateLong(date: string): string {
  const utc = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(utc);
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

/** Целиком ли интервал [start, end) лежит в Доступности дня (примыкания слиты).
 *  Для предупреждения о накрытых Встречах (ADR-0007). */
export function isContained(start: string, end: string, intervals: Interval[]): boolean {
  const from = hhmmToMinutes(start);
  const to = hhmmToMinutes(end);
  return mergeAdjacent(intervals).some(
    (interval) => hhmmToMinutes(interval.start) <= from && to <= hhmmToMinutes(interval.end),
  );
}
