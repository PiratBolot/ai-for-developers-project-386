// Чистые правила валидации контракта (ADR-0005) — один источник для
// инлайн-проверки на экране и зеркала серверных правил.

export type FieldError = { field: string; code: string; message: string };

export type CreateMeetingTypeInput = {
  name: string;
  description: string;
  durationMinutes: number;
};

/** Правила Типа встречи: непустые после trim, лимиты 100/500, длительность 5–1440. */
export function validateMeetingTypeInput(input: CreateMeetingTypeInput): FieldError[] {
  const errors: FieldError[] = [];
  const name = input.name.trim();
  if (name.length === 0) {
    errors.push({ field: "name", code: "empty", message: "Введите название" });
  } else if (name.length > 100) {
    errors.push({ field: "name", code: "too_long", message: "Название — максимум 100 символов" });
  }
  const description = input.description.trim();
  if (description.length === 0) {
    errors.push({ field: "description", code: "empty", message: "Введите описание" });
  } else if (description.length > 500) {
    errors.push({
      field: "description",
      code: "too_long",
      message: "Описание — максимум 500 символов",
    });
  }
  const duration = input.durationMinutes;
  if (!Number.isInteger(duration) || duration < 5 || duration > 1440) {
    errors.push({
      field: "durationMinutes",
      code: "invalid",
      message: "Длительность — целое число от 5 до 1440 минут",
    });
  }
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
