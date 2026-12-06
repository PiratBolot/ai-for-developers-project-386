// Шов экранов и сгенерированного SDK (@call-calendar/api-client).
// Ошибки — единый конверт { code, message, errors? } (ADR-0005).

import { PublicV1Client, type MeetingType } from "@call-calendar/api-client";

import type { CreateMeetingTypeInput, FieldError } from "@/lib/validation";

/** Тип встречи — DTO контракта (ADR-0005). */
export type MeetingTypeDto = MeetingType;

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
