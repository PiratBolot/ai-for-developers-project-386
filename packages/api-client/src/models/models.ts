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
 * Текстовое поле — без нулевого символа: Postgres text его не хранит,
 * поэтому такой ввод — ошибка данных (400), а не ошибка сервера.
 * (\\u0000 — эскейп самого регэкспа: в TypeSpec-строках нет \\u.)
 */
export type Text = string;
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
