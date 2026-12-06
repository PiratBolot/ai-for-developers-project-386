import "@typespec/http";

using Http;

/** Календарь звонков — операции `/public/v1` (ADR-0005). */
@service(#{ title: "Calendar service" })
@server("https://localhost/api/calendar", "Same-origin (dev proxy → backend)")
@server("http://localhost:8080/api/calendar", "Backend direct")
namespace Calendar;

/** Идентификатор — UUID (`format: uuid` на проводе, ADR-0005). */
@format("uuid")
scalar Uuid extends string;

/** Тип встречи — то, на что Гость записывается (GLOSSARY). */
model MeetingType {
  /** Идентификатор; генерирует сервер — UUIDv7 */
  id: Uuid;

  /** Название; непустое после trim, максимум 100 символов */
  @minLength(1)
  @maxLength(100)
  name: string;

  /** Описание; непустое после trim, максимум 500 символов */
  @minLength(1)
  @maxLength(500)
  description: string;

  /** Длительность в минутах, от 5 до 1440; задаёт Шаг стартов Слотов */
  @minValue(5)
  @maxValue(1440)
  durationMinutes: int32;
}

/** Запрос создания Типа встречи; id генерирует сервер (ADR-0005). */
model CreateMeetingTypeRequest {
  /** Название; непустое после trim, максимум 100 символов */
  @minLength(1)
  @maxLength(100)
  name: string;

  /** Описание; непустое после trim, максимум 500 символов */
  @minLength(1)
  @maxLength(500)
  description: string;

  /** Длительность в минутах, целое от 5 до 1440 */
  @minValue(5)
  @maxValue(1440)
  durationMinutes: int32;
}

/** Выдача Слотов: дата, Пояс календаря и свободные старты (ADR-0005). */
model SlotsResponse {
  /** Дата, для которой выданы Слоты, «YYYY-MM-DD» */
  @pattern("^\\d{4}-\\d{2}-\\d{2}$")
  date: string;

  /** Пояс календаря, в котором вычислены Слоты (ADR-0004) */
  timezone: string;

  /** Свободные старты «HH:MM» по возрастанию; вне Окна записи — пустой (ADR-0004) */
  starts: string[];
}

/** Ошибка одного поля в конверте ошибок (ADR-0005). */
model FieldError {
  /** Имя поля запроса, например "name" */
  field: string;

  /** Машинный код ошибки поля, например "empty" */
  code: string;

  /** Человекочитаемое сообщение */
  message: string;
}

/** Интервал доступности — «HH:MM» минутной гранулярности (ADR-0002). */
model AvailabilityInterval {
  /** Начало «HH:MM»; «24:00» началом не бывает */
  @pattern("^([01][0-9]|2[0-3]):[0-5][0-9]$")
  start: string;

  /** Конец «HH:MM»; полночь записывается как «24:00» — только здесь */
  @pattern("^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$")
  end: string;
}

/** Доступность — интервалы семи дней недели в Поясе календаря (ADR-0002). */
model Availability {
  /** Пояс календаря — IANA-строка, например "Europe/Moscow" */
  timezone: string;

  /** Понедельник; пустой список — день недоступен */
  monday: AvailabilityInterval[];

  /** Вторник; пустой список — день недоступен */
  tuesday: AvailabilityInterval[];

  /** Среда; пустой список — день недоступен */
  wednesday: AvailabilityInterval[];

  /** Четверг; пустой список — день недоступен */
  thursday: AvailabilityInterval[];

  /** Пятница; пустой список — день недоступен */
  friday: AvailabilityInterval[];

  /** Суббота; пустой список — день недоступен */
  saturday: AvailabilityInterval[];

  /** Воскресенье; пустой список — день недоступен */
  sunday: AvailabilityInterval[];
}

/** Единый конверт ошибок (ADR-0005). */
model ErrorResponse {
  /** Машинный код ошибки, например "validation_failed" */
  code: string;

  /** Человекочитаемое сообщение */
  message: string;

  /** Детали по полям — для ошибок данных */
  errors?: FieldError[];
}

@route("/public/v1")
namespace PublicV1 {
  /** Список Типов встреч, по названию asc; пустой список валиден (ADR-0005). */
  @get
  @route("/meeting-types")
  op listMeetingTypes(): MeetingType[];

  /** Создание Типа встречи; id — серверный UUIDv7 (ADR-0005). */
  @post
  @route("/meeting-types")
  op createMeetingType(@body body: CreateMeetingTypeRequest):
    | {
        @statusCode statusCode: 201;
        ...MeetingType;
      }
    | {
        @statusCode statusCode: 400;
        ...ErrorResponse;
      };

  /** Слоты дня для Типа встречи: Доступность минус Встречи минус прошедшие
   *  старты, Шаг стартов равен длительности типа (ADR-0001, ADR-0004, ADR-0006).
   *  Вне Окна записи или в прошедшем дне — пустой starts (ADR-0004). */
  @get
  @route("/meeting-types/{typeId}/slots")
  op listSlots(
    /** Идентификатор Типа встречи */
    @path typeId: Uuid,

    /** Дата «YYYY-MM-DD» в Поясе календаря */
    @query date: string,
  ):
    | {
        @statusCode statusCode: 200;
        ...SlotsResponse;
      }
    | {
        @statusCode statusCode: 400;
        ...ErrorResponse;
      }
    | {
        @statusCode statusCode: 404;
        ...ErrorResponse;
      };

  /** Чтение Доступности: все семь дней обязательны, интервалы по возрастанию начала (ADR-0002). */
  @get
  @route("/availability")
  op getAvailability(): Availability;

  /** Атомарная полная замена Доступности; 200 — каноническое сохранённое тело (ADR-0002). */
  @put
  @route("/availability")
  op replaceAvailability(@body body: Availability):
    | {
        @statusCode statusCode: 200;
        ...Availability;
      }
    | {
        @statusCode statusCode: 400;
        ...ErrorResponse;
      };
}
