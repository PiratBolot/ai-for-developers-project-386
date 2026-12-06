// Прототип для реакции — issue #21. Не продакшн.
// Шов между экраном и «сервером»: формы совпадают с контрактом ADR-0005
// (GET /meeting-types, GET /meeting-types/{typeId}/slots, POST /meetings),
// ошибки — конверт { code, message, errors? }. При продакшене модуль подменяется
// сгенерированным клиентом @call-calendar/api-client.

import { availability, meetingTypes, seedMeetings } from "./fixtures";
import {
  addDays,
  computeSlots,
  currentMinuteEpoch,
  gridStarts,
  hhmmToMinutes,
  minutesToHhmm,
  naiveToEpoch,
  todayInZone,
  weekdayIndex,
} from "./time";

export type MeetingTypeDto = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
};

export type SlotsDto = {
  date: string;
  timezone: string;
  starts: string[];
};

export type GuestInput = {
  name: string;
  email: string;
  comment?: string;
};

export type CreateMeetingInput = {
  meetingTypeId: string;
  date: string;
  startTime: string;
  guest: GuestInput;
};

export type MeetingDto = {
  id: string;
  meetingType: { id: string; name: string };
  date: string;
  startTime: string;
  endTime: string;
  guest: { name: string; email: string; comment?: string };
};

export type FieldError = { field: string; code: string; message: string };

export type ApiError = {
  status: number;
  code: string;
  message: string;
  errors?: FieldError[];
};

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    "code" in value &&
    "message" in value
  );
}

/** Прагматичный шаблон почты (ADR-0003): один «@», домен с точкой, без пробелов. */
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type DemoControls = {
  /** Следующее подтверждение вернёт 409 slot_conflict (ADR-0006). */
  forceConflictOnce: boolean;
  /** Следующее подтверждение вернёт 422 slot_in_past (ADR-0004). */
  forcePastOnce: boolean;
};

type StoredMeeting = {
  id: string;
  meetingTypeId: string;
  date: string;
  start: string;
  end: string;
  guest: { name: string; email: string; comment?: string };
};

function initialMeetings(): StoredMeeting[] {
  return seedMeetings().map((meeting, index) => ({
    id: `seed-${String(index + 1).padStart(2, "0")}`,
    // Тип и данные гостя seed-Встреч гостю не показываются (409 без данных о чужой Встрече)
    meetingTypeId: meetingTypes[1].id,
    date: meeting.date,
    start: meeting.start,
    end: meeting.end,
    guest: { name: "Гость из фикстуры", email: "guest@example.com" },
  }));
}

let meetings: StoredMeeting[] = initialMeetings();

/** Пояс календаря для пометки времени на экране (ADR-0004). */
export const calendarTimeZone = availability.timeZone;

/** Окно записи (GLOSSARY): сегодня и следующие 13 дней в Поясе календаря.
 *  В продакшене даты окна вычисляет клиент по поясу из ответа слотов; здесь отдаёт мок. */
export function bookingWindowDays(): string[] {
  const today = todayInZone(availability.timeZone);
  return Array.from({ length: 14 }, (_, index) => addDays(today, index));
}

function delay(baseMs: number): Promise<void> {
  const jitter = Math.random() * baseMs * 0.4;
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

function toApiError(
  status: number,
  code: string,
  message: string,
  errors?: FieldError[],
): ApiError {
  return { status, code, message, ...(errors ? { errors } : {}) };
}

function fieldError(field: string, code: string, message: string): FieldError {
  return { field, code, message };
}

export async function listMeetingTypes(): Promise<MeetingTypeDto[]> {
  await delay(300);
  return [...meetingTypes]
    .sort((a, b) => a.name.localeCompare(b.name, "ru") || a.id.localeCompare(b.id))
    .map((type) => ({ ...type }));
}

export async function listSlots(typeId: string, date: string): Promise<SlotsDto> {
  await delay(120);
  const type = meetingTypes.find((candidate) => candidate.id === typeId);
  if (!type) {
    throw toApiError(404, "meeting_type_not_found", "Неизвестный Тип встречи");
  }
  const today = todayInZone(availability.timeZone);
  const withinWindow = date >= today && date <= addDays(today, 13);
  const starts = withinWindow
    ? computeSlots({
        date,
        intervals: availability.days[weekdayIndex(date)] ?? [],
        durationMinutes: type.durationMinutes,
        meetings,
        timeZone: availability.timeZone,
        nowMinuteEpoch: currentMinuteEpoch(),
      })
    : [];
  return { date, timezone: availability.timeZone, starts };
}

export async function createMeeting(
  input: CreateMeetingInput,
  demo: DemoControls,
): Promise<MeetingDto> {
  await delay(500);

  // Конвейер POST из ADR-0006: 400 → 404 → 422 → 409.

  // 400 — ошибки данных (ADR-0003, ADR-0005)
  const errors: FieldError[] = [];
  const name = input.guest.name.trim();
  if (name.length === 0) {
    errors.push(fieldError("guest.name", "empty", "Введите имя"));
  } else if (name.length > 100) {
    errors.push(fieldError("guest.name", "too_long", "Имя — максимум 100 символов"));
  }
  const email = input.guest.email.trim();
  if (email.length === 0) {
    errors.push(fieldError("guest.email", "empty", "Введите почту"));
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.push(fieldError("guest.email", "invalid", "Похоже, в почте опечатка"));
  }
  if (input.guest.comment !== undefined) {
    const comment = input.guest.comment.trim();
    if (comment.length === 0) {
      errors.push(
        fieldError("guest.comment", "empty", "Комментарий пуст — уберите его или напишите текст"),
      );
    } else if (comment.length > 500) {
      errors.push(fieldError("guest.comment", "too_long", "Комментарий — максимум 500 символов"));
    }
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))
  ) {
    errors.push(fieldError("date", "invalid", "Дата должна быть в формате YYYY-MM-DD"));
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime)) {
    errors.push(fieldError("startTime", "invalid", "Время должно быть в формате HH:MM"));
  }
  if (errors.length > 0) {
    throw toApiError(400, "validation_failed", "Данные Записи заполнены с ошибками", errors);
  }

  // 404 — неизвестный Тип встречи
  const type = meetingTypes.find((candidate) => candidate.id === input.meetingTypeId);
  if (!type) {
    throw toApiError(404, "meeting_type_not_found", "Неизвестный Тип встречи");
  }

  // 422 — перевалидация времени (ADR-0004): прошедший и пересекающий Слот
  // отвергается как прошедший (ADR-0006).
  const today = todayInZone(availability.timeZone);
  if (demo.forcePastOnce) {
    demo.forcePastOnce = false;
    throw toApiError(422, "slot_in_past", "Выбранное время уже прошло");
  }
  if (naiveToEpoch(input.date, input.startTime, availability.timeZone) < currentMinuteEpoch()) {
    throw toApiError(422, "slot_in_past", "Выбранное время уже прошло");
  }
  if (input.date < today || input.date > addDays(today, 13)) {
    throw toApiError(422, "slot_outside_window", "Дата вне Окна записи");
  }
  const grid = gridStarts(availability.days[weekdayIndex(input.date)] ?? [], type.durationMinutes);
  if (!grid.includes(input.startTime)) {
    throw toApiError(422, "slot_off_grid", "Время не на сетке Доступности");
  }

  // 409 — Конфликт занятости (ADR-0006): единственный конфликтный ответ,
  // без errors[] и без данных о чужой Встрече.
  if (demo.forceConflictOnce) {
    demo.forceConflictOnce = false;
    throw toApiError(409, "slot_conflict", "Выбранное время уже занято");
  }
  const startMinutes = hhmmToMinutes(input.startTime);
  const endMinutes = startMinutes + type.durationMinutes;
  const overlaps = meetings.some((meeting) => {
    if (meeting.date !== input.date) {
      return false;
    }
    const meetingStart = hhmmToMinutes(meeting.start);
    const meetingEnd = hhmmToMinutes(meeting.end);
    return startMinutes < meetingEnd && meetingStart < endMinutes;
  });
  if (overlaps) {
    throw toApiError(409, "slot_conflict", "Выбранное время уже занято");
  }

  // 201 — созданная Встреча целиком (ADR-0005)
  const guest: StoredMeeting["guest"] =
    input.guest.comment === undefined
      ? { name: input.guest.name, email: input.guest.email }
      : { name: input.guest.name, email: input.guest.email, comment: input.guest.comment };
  const meeting: StoredMeeting = {
    id: crypto.randomUUID(),
    meetingTypeId: type.id,
    date: input.date,
    start: input.startTime,
    end: minutesToHhmm(endMinutes),
    guest,
  };
  meetings = [...meetings, meeting];
  return {
    id: meeting.id,
    meetingType: { id: type.id, name: type.name },
    date: meeting.date,
    startTime: meeting.start,
    endTime: meeting.end,
    guest: { ...meeting.guest },
  };
}

/** Сброс мока к seed-данным фикстуры. */
export function resetMockData(): void {
  meetings = initialMeetings();
}
