// Прототип для реакции — issue #21. Не продакшн.
// Фикстуры мока: Типы встреч, Доступность (seed из ADR-0002) и существующие Встречи.

import {
  addDays,
  minutesToHhmm,
  todayInZone,
  weekdayIndex,
  type Interval,
  type MeetingInterval,
} from "./time";

export type MeetingTypeFixture = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
};

export const meetingTypes: MeetingTypeFixture[] = [
  {
    id: "0198f6a1-7a2b-7000-8000-000000000001",
    name: "Вводный звонок",
    description: "Знакомимся, обсуждаем задачу и договариваемся о следующем шаге.",
    durationMinutes: 30,
  },
  {
    id: "0198f6a1-7a2b-7000-8000-000000000002",
    name: "Разбор кода",
    description: "Совместно смотрим ваш код или архитектуру и собираем рекомендации.",
    durationMinutes: 60,
  },
  {
    id: "0198f6a1-7a2b-7000-8000-000000000003",
    name: "Экспресс-консультация",
    description: "Один точечный вопрос — короткий ответ по существу.",
    durationMinutes: 15,
  },
];

/** Seed Доступности из ADR-0002: Пн–Пт 09:00–17:00, сб и вс пустые, Europe/Moscow. */
export const availability = {
  timeZone: "Europe/Moscow",
  days: [
    [{ start: "09:00", end: "17:00" }],
    [{ start: "09:00", end: "17:00" }],
    [{ start: "09:00", end: "17:00" }],
    [{ start: "09:00", end: "17:00" }],
    [{ start: "09:00", end: "17:00" }],
    [],
    [],
  ] satisfies Interval[][],
};

/** Существующие Встречи фикстуры: смещения от «сегодня» в Поясе календаря,
 *  сдвигаются до будних дней — демо-данные всегда живые. */
export function seedMeetings(): MeetingInterval[] {
  const today = todayInZone(availability.timeZone);
  const meetings: MeetingInterval[] = [];
  const onWeekday = (offset: number): string => {
    let date = addDays(today, offset);
    while (weekdayIndex(date) >= 5) {
      date = addDays(date, 1);
    }
    return date;
  };
  const add = (date: string, start: string, end: string): void => {
    meetings.push({ date, start, end });
  };

  // Завтра: один занятый отрезок
  add(onWeekday(1), "10:00", "11:00");
  // Через три будних дня: два занятых отрезка
  add(onWeekday(3), "09:00", "09:30");
  add(onWeekday(3), "15:00", "16:00");
  // Полностью занятый будний день: цепочка 09:00–17:00 без промежутков
  const fullDay = onWeekday(5);
  for (let start = 9 * 60; start < 17 * 60; start += 60) {
    add(fullDay, minutesToHhmm(start), minutesToHhmm(start + 60));
  }
  // Дальше по окну: ещё два занятых отрезка
  add(onWeekday(8), "11:00", "12:00");
  add(onWeekday(8), "14:30", "15:30");

  return meetings;
}
