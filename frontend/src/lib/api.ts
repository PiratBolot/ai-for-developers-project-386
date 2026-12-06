// Шов экранов и сгенерированного SDK (@call-calendar/api-client).
// Ошибки — единый конверт { code, message, errors? } (ADR-0005).

import { PublicV1Client, type Availability, type MeetingType } from "@call-calendar/api-client";

import type { AvailabilityInput, CreateMeetingTypeInput, FieldError } from "@/lib/validation";

/** Тип встречи — DTO контракта (ADR-0005). */
export type MeetingTypeDto = MeetingType;

/** Доступность — DTO контракта (ADR-0002). */
export type AvailabilityDto = Availability;

/** Ошибка API с телом-конвертом: статус + { code, message, errors? }. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: FieldError[];

  constructor(status: number, code: string, message: string, errors?: FieldError[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

// Dev — vite-прокси `/api`; в деплое фронт и API на одном домене.
const client = new PublicV1Client("/api/calendar", { endpoint: "/api/calendar" });

/** Список Типов встреч, отсортированный по названию (сортирует сервер). */
export async function listMeetingTypes(): Promise<MeetingTypeDto[]> {
  return client.listMeetingTypes();
}

/** Создание Типа встречи; id генерирует сервер (UUIDv7). 400 — ошибки полей. */
export async function createMeetingType(input: CreateMeetingTypeInput): Promise<MeetingTypeDto> {
  const result = await client.createMeetingType(input);
  if ("code" in result) {
    throw new ApiError(400, result.code, result.message, result.errors);
  }
  return result;
}

/** Чтение Доступности: все семь дней обязательны, интервалы по возрастанию начала (сортирует сервер). */
export async function getAvailability(): Promise<AvailabilityDto> {
  return client.getAvailability();
}

/** Атомарная полная замена недели и Пояса календаря; 400 — ошибки полей (ADR-0002). */
export async function putAvailability(input: AvailabilityInput): Promise<AvailabilityDto> {
  const result = await client.replaceAvailability(input);
  if ("code" in result) {
    throw new ApiError(400, result.code, result.message, result.errors);
  }
  return result;
}
