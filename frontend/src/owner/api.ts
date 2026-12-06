// Прототип для реакции — issue #22. Не продакшн.
// Шов между экранами владельца и «сервером»: четыре операции из ADR-0005
// (GET/POST /meeting-types, GET/PUT /availability, GET /meetings), ошибки —
// конверт { code, message, errors? }. Правила Доступности — ADR-0002,
// судьба Встреч при изменении настроек — ADR-0007 (PUT не отклоняется).
// При продакшене модуль подменяется сгенерированным клиентом.

import {
  initialAvailability,
  meetingTypes as seedTypes,
  seedMeetings,
  type MeetingFixture,
  type MeetingTypeFixture,
} from "./fixtures";
import { currentMinuteEpoch, hhmmToMinutes, naiveToEpoch, type Interval } from "./time";

export type MeetingTypeDto = MeetingTypeFixture;

export type CreateMeetingTypeInput = {
  name: string;
  description: string;
  durationMinutes: number;
};

export type WeekdayKey =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type AvailabilityDto = { timezone: string } & Record<WeekdayKey, Interval[]>;

export type GuestDto = { name: string; email: string; comment?: string };

export type MeetingDto = {
  id: string;
  meetingType: { id: string; name: string };
  date: string;
  startTime: string;
  endTime: string;
  guest: GuestDto;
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

type StoredMeeting = MeetingFixture;

let meetingTypes: MeetingTypeDto[] = seedTypes.map((type) => ({ ...type }));
let availability: { timeZone: string; days: Interval[][] } = {
  timeZone: initialAvailability.timeZone,
  days: initialAvailability.days.map((day) => day.map((interval) => ({ ...interval }))),
};
let meetings: StoredMeeting[] = seedMeetings();

/** Текущий Пояс календаря — для пометки времени на экранах. */
export function currentCalendarTimeZone(): string {
  return availability.timeZone;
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

const WEEKDAY_KEYS: WeekdayKey[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Валидация Типа встречи — ADR-0005. Один источник для клиента и мока:
 *  экран проверяет до полёта, мок перевалидирует на POST. */
export function validateMeetingTypeInput(input: CreateMeetingTypeInput): FieldError[] {
  const errors: FieldError[] = [];
  const name = input.name.trim();
  if (name.length === 0) {
    errors.push(fieldError("name", "empty", "Введите название"));
  } else if (name.length > 100) {
    errors.push(fieldError("name", "too_long", "Название — максимум 100 символов"));
  }
  const description = input.description.trim();
  if (description.length === 0) {
    errors.push(fieldError("description", "empty", "Введите описание"));
  } else if (description.length > 500) {
    errors.push(fieldError("description", "too_long", "Описание — максимум 500 символов"));
  }
  const duration = input.durationMinutes;
  if (!Number.isInteger(duration) || duration < 5 || duration > 1440) {
    errors.push(
      fieldError("durationMinutes", "invalid", "Длительность — целое число от 5 до 1440 минут"),
    );
  }
  return errors;
}

/** Валидация Доступности — ADR-0002 (границы, «24:00» только конец, пересечение)
 *  и ADR-0005 (кривая IANA-строка). Один источник для клиента и мока. */
export function validateAvailability(input: AvailabilityDto): FieldError[] {
  const errors: FieldError[] = [];
  if (!isValidTimeZone(input.timezone)) {
    errors.push(fieldError("timezone", "invalid", "Неизвестный часовой пояс"));
  }
  const days: Interval[][] = WEEKDAY_KEYS.map((key) => [...input[key]]);
  const startPattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const endPattern = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
  days.forEach((intervals, dayIndex) => {
    intervals.forEach((interval, intervalIndex) => {
      const field = `${WEEKDAY_KEYS[dayIndex]}[${intervalIndex}]`;
      if (!startPattern.test(interval.start)) {
        errors.push(
          fieldError(
            `${field}.start`,
            "invalid",
            "Начало — время в формате HH:MM; «24:00» недопустима",
          ),
        );
      }
      if (!endPattern.test(interval.end)) {
        errors.push(
          fieldError(
            `${field}.end`,
            "invalid",
            "Конец — время в формате HH:MM; «24:00» допустима только как конец",
          ),
        );
      }
      if (!startPattern.test(interval.start) || !endPattern.test(interval.end)) {
        return;
      }
      const start = hhmmToMinutes(interval.start);
      const end = hhmmToMinutes(interval.end); // «24:00» → 1440
      if (start >= end) {
        errors.push(fieldError(field, "order", "Конец должен быть позже начала"));
      }
    });
    // Пересечение — ошибка валидации; примыкание допустимо (ADR-0002).
    // Порядок на входе произвольный — сверяем после сортировки.
    const ordered = [...intervals].sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
    for (let index = 1; index < ordered.length; index += 1) {
      const previousEnd = hhmmToMinutes(ordered[index - 1].end);
      const currentStart = hhmmToMinutes(ordered[index].start);
      if (currentStart < previousEnd) {
        // Указываем на исходный индекс интервала в черновике владельца
        const intervalIndex = intervals.indexOf(ordered[index]);
        errors.push(
          fieldError(
            `${WEEKDAY_KEYS[dayIndex]}[${intervalIndex}]`,
            "overlap",
            "Интервал пересекается с другим",
          ),
        );
        break;
      }
    }
  });
  return errors;
}

/** errors[] из конверта → запись «поле → текст» для инлайн-отображения. */
export function fieldErrorsToRecord<K extends string>(
  errors: FieldError[],
): Partial<Record<K, string>> {
  const record: Partial<Record<K, string>> = {};
  for (const error of errors) {
    record[error.field as K] = error.message;
  }
  return record;
}

function availabilityToDto(): AvailabilityDto {
  const dto: AvailabilityDto = { timezone: availability.timeZone } as AvailabilityDto;
  WEEKDAY_KEYS.forEach((key, index) => {
    // Канонический порядок ответа — по возрастанию начала (ADR-0002)
    dto[key] = [...availability.days[index]].sort(
      (a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start),
    );
  });
  return dto;
}

export async function listMeetingTypes(): Promise<MeetingTypeDto[]> {
  await delay(300);
  return [...meetingTypes]
    .sort((a, b) => a.name.localeCompare(b.name, "ru") || a.id.localeCompare(b.id))
    .map((type) => ({ ...type }));
}

export async function createMeetingType(input: CreateMeetingTypeInput): Promise<MeetingTypeDto> {
  await delay(500);

  // 400 — ошибки данных (ADR-0005)
  const errors = validateMeetingTypeInput(input);
  if (errors.length > 0) {
    throw toApiError(400, "validation_failed", "Данные Типа встречи заполнены с ошибками", errors);
  }

  // 201 — созданный Тип целиком; id генерирует сервер (UUIDv7-стиль)
  const created: MeetingTypeDto = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    description: input.description.trim(),
    durationMinutes: input.durationMinutes,
  };
  meetingTypes = [...meetingTypes, created];
  return { ...created };
}

export async function getAvailability(): Promise<AvailabilityDto> {
  await delay(250);
  return availabilityToDto();
}

export async function putAvailability(input: AvailabilityDto): Promise<AvailabilityDto> {
  await delay(500);

  // 400 — правила ADR-0002 (границы, «24:00» только конец, пересечение)
  // и кривая IANA-строка пояса (ADR-0005)
  const errors = validateAvailability(input);
  if (errors.length > 0) {
    throw toApiError(400, "validation_failed", "Доступность заполнена с ошибками", errors);
  }

  // 200 — каноническое сохранённое тело: атомарная полная замена недели,
  // порядок — по возрастанию начала (ADR-0002). Сокращение, накрывающее
  // существующие Встречи, НЕ отклоняется (ADR-0007).
  const days = WEEKDAY_KEYS.map((key) =>
    [...input[key]].sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start)),
  );
  availability = { timeZone: input.timezone, days };
  return availabilityToDto();
}

export async function listMeetings(): Promise<MeetingDto[]> {
  await delay(300);
  // Только будущие («сейчас» с минутой, ADR-0004), startTime asc (ADR-0005)
  const nowMinute = currentMinuteEpoch();
  const upcoming = meetings
    .filter(
      (meeting) => naiveToEpoch(meeting.date, meeting.start, meeting.recordedTimeZone) >= nowMinute,
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
    .map((meeting) => {
      const type = meetingTypes.find((candidate) => candidate.id === meeting.meetingTypeId);
      return {
        id: meeting.id,
        // Живой джойн безопасен: типы неизменяемы (ADR-0007)
        meetingType: { id: meeting.meetingTypeId, name: type?.name ?? "Неизвестный тип" },
        date: meeting.date,
        startTime: meeting.start,
        endTime: meeting.end,
        guest: { ...meeting.guest },
      } satisfies MeetingDto;
    });
  return upcoming;
}

/** Сброс мока к seed-данным фикстуры. */
export function resetMockData(): void {
  meetingTypes = seedTypes.map((type) => ({ ...type }));
  availability = {
    timeZone: initialAvailability.timeZone,
    days: initialAvailability.days.map((day) => day.map((interval) => ({ ...interval }))),
  };
  meetings = seedMeetings();
}

// Экспорт для редактора Доступности: индекс дня 0 — понедельник
export { WEEKDAY_KEYS };
