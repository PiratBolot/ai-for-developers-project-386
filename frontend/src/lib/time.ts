// Правила времени на экране (ADR-0004): единственный Пояс календарь —
// IANA-строка из Доступности; «сегодня» Окна записи — календарный день Пояса.
// Локальный пояс браузера не используется нигде.

/** Сегодняшняя дата «YYYY-MM-DD» в Поясе календаря. */
export function todayInZone(timeZone: string, now: number = Date.now()): string {
  // en-CA форматирует дату как YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

/** Календарный день, сдвинутый на [days] дней вперёд. */
export function addDays(date: string, days: number): string {
  const utc = new Date(`${date}T00:00:00Z`);
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

/** Окно записи (GLOSSARY): сегодня и следующие 13 дней Пояса календаря. */
export function bookingWindow(timeZone: string, now: number = Date.now()): string[] {
  const today = todayInZone(timeZone, now);
  return Array.from({ length: 14 }, (_, index) => addDays(today, index));
}

/** Метка пояса для экрана: «Europe/Moscow (UTC+3)». */
export function timeZoneLabel(timeZone: string, now: number = Date.now()): string {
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

/** Подписи чипа дня: «пн», «7», «дек.». */
export function dayChipParts(date: string): { weekday: string; day: string; month: string } {
  const utc = new Date(`${date}T00:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" }).format(utc),
    day: String(utc.getUTCDate()),
    month: new Intl.DateTimeFormat("ru-RU", { month: "short", timeZone: "UTC" }).format(utc),
  };
}

/** Дата для человека: «понедельник, 7 декабря» — подтверждение Записи. */
export function formatDateLong(date: string): string {
  const utc = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(utc);
}
