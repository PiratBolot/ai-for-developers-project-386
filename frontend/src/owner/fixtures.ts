// Прототип для реакции — issue #22. Не продакшн.
// Фикстуры мока: Типы встреч (тот же демо-мир, что в прототипе #21),
// Доступность (seed из ADR-0002) и существующие Встречи с Данными гостя.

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

export type MeetingFixture = MeetingInterval & {
  id: string;
  meetingTypeId: string;
  guest: { name: string; email: string; comment?: string };
  /** Пояс календаря на момент Записи: наивные значения «как записано» (ADR-0006). */
  recordedTimeZone: string;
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
export const initialAvailability = {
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
export function seedMeetings(): MeetingFixture[] {
  const today = todayInZone(initialAvailability.timeZone);
  const timeZone = initialAvailability.timeZone;
  const meetings: MeetingFixture[] = [];
  const onWeekday = (offset: number): string => {
    let date = addDays(today, offset);
    while (weekdayIndex(date) >= 5) {
      date = addDays(date, 1);
    }
    return date;
  };
  const add = (
    date: string,
    start: string,
    end: string,
    meetingTypeId: string,
    guest: MeetingFixture["guest"],
  ): void => {
    meetings.push({
      id: crypto.randomUUID(),
      date,
      start,
      end,
      meetingTypeId,
      guest,
      recordedTimeZone: timeZone,
    });
  };

  const intro = meetingTypes[0].id; // Вводный звонок, 30 мин
  const review = meetingTypes[1].id; // Разбор кода, 60 мин

  // Завтра: одна Встреча с Комментарием
  add(onWeekday(1), "10:00", "11:00", review, {
    name: "Мария Ковалёва",
    email: "maria@example.com",
    comment: "Подготовлю вопросы заранее",
  });
  // Через три будних дня: Встреча без Комментария + Встреча с Комментарием
  add(onWeekday(3), "09:00", "09:30", intro, { name: "Игорь Степанов", email: "igor@example.com" });
  add(onWeekday(3), "15:00", "16:00", review, {
    name: "Дана Орлова",
    email: "dana@example.com",
    comment: "Лучше после обеда",
  });
  // Полностью занятый будний день: цепочка 09:00–17:00 без промежутков
  const fullDay = onWeekday(5);
  for (let start = 9 * 60, index = 1; start < 17 * 60; start += 60, index += 1) {
    add(fullDay, minutesToHhmm(start), minutesToHhmm(start + 60), review, {
      name: `Гость ${index} (фикстура)`,
      email: `guest${index}@example.com`,
    });
  }
  // Дальше по окну: ещё две Встречи
  add(onWeekday(8), "11:00", "12:00", review, { name: "Нина Павлова", email: "nina@example.com" });
  add(onWeekday(8), "14:30", "15:30", review, {
    name: "Олег Фомин",
    email: "oleg@example.com",
    comment: "Созвон с ноутбука",
  });

  return meetings;
}
