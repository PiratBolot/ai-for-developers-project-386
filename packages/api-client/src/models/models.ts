/**
 * A sequence of textual characters.
 */
export type String = string;
/**
 * Тип встречи — то, на что Гость записывается (GLOSSARY).
 */
export interface MeetingType {
  /**
   * Идентификатор; генерирует сервер — UUIDv7
   */
  id: string;
  /**
   * Название; непустое после trim, максимум 100 символов
   */
  name: string;
  /**
   * Описание; непустое после trim, максимум 500 символов
   */
  description: string;
  /**
   * Длительность в минутах, от 5 до 1440; задаёт Шаг стартов Слотов
   */
  durationMinutes: number;
}
/**
 * Идентификатор — UUID (`format: uuid` на проводе, ADR-0005).
 */
export type Uuid = string;
/**
 * A 32-bit integer. (`-2,147,483,648` to `2,147,483,647`)
 */
export type Int32 = number;
/**
 * A 64-bit integer. (`-9,223,372,036,854,775,808` to `9,223,372,036,854,775,807`)
 */
export type Int64 = bigint;
/**
 * A whole number. This represent any `integer` value possible.
 * It is commonly represented as `BigInteger` in some languages.
 */
export type Integer = number;
/**
 * A numeric type
 */
export type Numeric = number;
/**
 * Запрос создания Типа встречи; id генерирует сервер (ADR-0005).
 */
export interface CreateMeetingTypeRequest {
  /**
   * Название; непустое после trim, максимум 100 символов
   */
  name: string;
  /**
   * Описание; непустое после trim, максимум 500 символов
   */
  description: string;
  /**
   * Длительность в минутах, целое от 5 до 1440
   */
  durationMinutes: number;
}
/**
 * Единый конверт ошибок (ADR-0005).
 */
export interface ErrorResponse {
  /**
   * Машинный код ошибки, например "validation_failed"
   */
  code: string;
  /**
   * Человекочитаемое сообщение
   */
  message: string;
  /**
   * Детали по полям — для ошибок данных
   */
  errors?: Array<FieldError>;
}
/**
 * Ошибка одного поля в конверте ошибок (ADR-0005).
 */
export interface FieldError {
  /**
   * Имя поля запроса, например "name"
   */
  field: string;
  /**
   * Машинный код ошибки поля, например "empty"
   */
  code: string;
  /**
   * Человекочитаемое сообщение
   */
  message: string;
}
/**
 * Выдача Слотов: дата, Пояс календаря и свободные старты (ADR-0005).
 */
export interface SlotsResponse {
  /**
   * Дата, для которой выданы Слоты, «YYYY-MM-DD»
   */
  date: string;
  /**
   * Пояс календаря, в котором вычислены Слоты (ADR-0004)
   */
  timezone: string;
  /**
   * Свободные старты «HH:MM» по возрастанию; вне Окна записи — пустой (ADR-0004)
   */
  starts: Array<string>;
}
/**
 * Доступность — интервалы семи дней недели в Поясе календаря (ADR-0002).
 */
export interface Availability {
  /**
   * Пояс календаря — IANA-строка, например "Europe/Moscow"
   */
  timezone: string;
  /**
   * Понедельник; пустой список — день недоступен
   */
  monday: Array<AvailabilityInterval>;
  /**
   * Вторник; пустой список — день недоступен
   */
  tuesday: Array<AvailabilityInterval>;
  /**
   * Среда; пустой список — день недоступен
   */
  wednesday: Array<AvailabilityInterval>;
  /**
   * Четверг; пустой список — день недоступен
   */
  thursday: Array<AvailabilityInterval>;
  /**
   * Пятница; пустой список — день недоступен
   */
  friday: Array<AvailabilityInterval>;
  /**
   * Суббота; пустой список — день недоступен
   */
  saturday: Array<AvailabilityInterval>;
  /**
   * Воскресенье; пустой список — день недоступен
   */
  sunday: Array<AvailabilityInterval>;
}
/**
 * Интервал доступности — «HH:MM» минутной гранулярности (ADR-0002).
 */
export interface AvailabilityInterval {
  /**
   * Начало «HH:MM»; «24:00» началом не бывает
   */
  start: string;
  /**
   * Конец «HH:MM»; полночь записывается как «24:00» — только здесь
   */
  end: string;
}
