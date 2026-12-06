# Как Calendly и Cal.com моделируют доступность и флоу записи

Research к тикету [#12](https://github.com/PiratBolot/ai-for-developers-project-386/issues/12) (карта решений [#2](https://github.com/PiratBolot/ai-for-developers-project-386/issues/2)). Ответ на три вопроса: (а) настройки доступности, (б) флоу записи гостя, (в) что гость видит в списке типов встреч. Вход для тикетов «Формат доступности: структура настроек», «Экран записи гостя: от списка типов до подтверждения», «Экраны владельца: типы встреч, доступность, предстоящие».

**Первоисточники:** [developer.calendly.com](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-availability-schedules) (REST API v2, официальные доки), [cal.com/docs](https://cal.com/docs/api-reference/v2/schedules/create-a-schedule) (API v2) и открытый код `calcom/cal.com` (Prisma-схема, расчёт слотов, проверка конфликтов). Ссылки на конкретные страницы и файлы — по ходу текста; проверены 2026-12-06.

## Сводная таблица

| Аспект | Calendly | Cal.com |
|---|---|---|
| Единица доступности | Availability Schedule (отдельный ресурс пользователя) | Schedule (отдельный ресурс; у пользователя ровно один default) |
| Недельные интервалы | ровно 7 правил `wday` (вс–сб), у каждого список интервалов | записи `{days[], startTime, endTime}`; дни можно группировать в одной записи |
| Несколько интервалов в дне | да, список интервалов у правила дня | да, несколько записей на один день |
| «День недоступен» | пустой массив `intervals: []` | нет записей с этим днём (нет «пустого дня» как сущности) |
| Исключения на дату | `date`-правила поверх недельных (`YYYY-MM-DD`) | `overrides[]` (`date`, `startTime`, `endTime`) |
| Часовой пояс | IANA-строка на расписании | IANA: `User` → `Schedule` → `EventType` (каскад с fallback) |
| Формат времени | `"hh:mm"`, 24-й, локально для пояса расписания | `"HH:MM"`, 24-й, локально для пояса расписания |
| Шаг стартов | `start_time_increment` на типе встречи (мин) | `slotInterval` на типе; **по умолчанию равен длительности типа** |
| Окно записи | лимит запроса слотов ≤ 31 день | `bookingWindow` (календарные/рабочие дни/диапазон, rolling) |
| Слот валиден | целиком в открытых временах | целиком в интервале доступности (`hasDateRangeForBooking`) |
| Конфликт при подтверждении | слот не найден → 404, перезапросить доступность | `no_available_users_found_error`; гонка → 409 `booking_conflict_error` |
| Примыкание встреч | — (буферы отдельной настройкой) | допустимо: `busy.end <= slot.start` и `busy.start >= slot.end` — не конфликт |

## 1. Настройки доступности

### Calendly

Расписание доступности — отдельный ресурс пользователя: `name`, `timezone` (IANA, напр. `America/Los_Angeles`), флаг `default` и набор `rules` ([Create User Availability Schedule](https://developer.calendly.com/api-docs/calendly-api/availability/create-user-availability-schedule), [List](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-availability-schedules)).

- **Недельные правила.** При создании требуется *ровно по одному* правилу `type: "wday"` на каждый день недели (`sunday…saturday`). То есть «день без интервалов» — это правило с пустым списком, а не отсутствие правила: `intervals: []` означает «в этот день бронировать нельзя».
- **Несколько интервалов в дне.** У каждого правила день и список `intervals: [{from, to}]`. Формат — 24-часовой `"hh:mm"` (в доках пример `"17:30"`), время локально для `timezone` расписания. Пример из доков: вторник `14:00–16:00` — единственный интервал; список может быть длиннее.
- **Исключения на дату.** Опциональные правила `type: "date"` с датой `YYYY-MM-DD` лежат поверх недельных. Правило с датой в прошлом (в поясе расписания) отклоняется с 400.
- **Часовой пояс** хранится на расписании, а не в интервалах: одна IANA-строка на весь набор правил. Пояс — всегда именованный (не числовое смещение): доки API прямо требуют IANA (напр. `America/New_York`).
- **Расписание отдельно, тип встречи отдельно.** «The schedule is not applied to any event type until configured separately» — тип встречи ссылается на расписание; у пользователя есть расписание по умолчанию (`default: true`, имя `Working Hours`). Связь видна в [List Event Type Availability Schedules](https://developer.calendly.com/api-docs/calendly-api/availability/get-event-type-availability): у типа — `availability_rule` с `uri`, `timezone`, `name` и теми же `rules`.
- **Буферы — не в расписании, а на типе встречи:** `before_buffer` / `after_buffer` в минутах ([Get Event Type](https://developer.calendly.com/api-docs/calendly-api/event-types/get-event-type)); занятость с буферами видна в [List User Busy Times](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-busy-times) (`buffered_start_time` / `buffered_end_time`).

### Cal.com

Расписание — тоже отдельный ресурс: `name`, `timeZone` (IANA, напр. `Europe/Rome`), `availability` и `overrides` ([Create a schedule](https://cal.com/docs/api-reference/v2/schedules/create-a-schedule)).

- **Модель интервалов.** `availability` — список записей `{days: [Monday…Sunday], startTime: "HH:MM", endTime: "HH:MM"}`. Одна запись может покрывать несколько дней сразу (группировка одинаковых интервалов), поэтому «несколько интервалов в дне» — это просто несколько записей с этим днём. Если `availability` не передан, дефолт — понедельник–пятница 09:00–17:00.
- **Хранение в БД** (открытый код, [packages/prisma/schema.prisma](https://github.com/calcom/cal.com/blob/main/packages/prisma/schema.prisma)): модель `Availability` — строка с `days Int[]`, `startTime`/`endTime` типа `@db.Time` (только время, без даты), опциональная `date` для переопределения конкретного дня и `scheduleId`. То есть в БД это тоже «дни + интервал времени», а не пары таймстемпов.
- **Часовой пояс — каскад.** `User.timeZone` (в схеме Prisma — обязательное поле, дефолт `Europe/London`), опциональный `Schedule.timeZone`, опциональный `EventType.timeZone`. Расписание без пояса наследует пояс владельца; событие без расписания берёт default-расписание пользователя (`isDefault: true`, «каждый пользователь должен иметь ровно одно»; «if an event type is not tied to a specific schedule then the default schedule is used»).
- **Шаг стартов.** Поле типа встречи `slotInterval`: «By default it equal length of the event type. If event length is 60 minutes then we would have slots 9AM, 10AM… but if it was changed to 30 minutes then slots 9AM, 9:30AM, 10AM…» ([Create an event type](https://cal.com/docs/api-reference/v2/event-types/create-an-event-type)). Дефолт «шаг = длительности» — ровно наше решение из [ADR-0001](../adr/0001-slot-step-equals-meeting-type-duration.md). Для контраста: у Calendly шаг — отдельное поле типа `start_time_increment` (минуты; пример из доков: 15 → старты 9:00, 9:15, 9:30), т.е. референсы расходятся, и наш выбор совпадает с Cal.com.
- **Окно записи.** `bookingWindow` на типе: календарные дни / рабочие дни / диапазон дат, с флагом `rolling` (окно «плавает» от сегодня). Плюс `minimumBookingNotice` — минимальная заблаговременность (в Prisma-схеме дефолт 120 минут).
- **Гость видит слоты в своём поясе.** Эндпоинт слотов принимает `timeZone` и возвращает старты с этим смещением ([Get available time slots](https://cal.com/docs/api-reference/v2/slots/get-available-time-slots-for-an-event-type)); при создании брони поле гостя `timeZone` обязательно ([Create a booking](https://cal.com/docs/api-reference/v2/bookings/create-a-booking)).

## 2. Флоу записи гостя

### Calendly: официальная машина состояний

Встроенная страница записи шлёт в родительское окно события — это фактически документированный флоу гостя ([Embed Parent Window Events](https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window)):

1. `calendly.profile_page_viewed` — **лендинг**: список активных типов встречи владельца.
2. `calendly.event_type_viewed` — **страница типа**: карточка (название, длительность, описание, локация) и календарь доступных дат.
3. `calendly.date_and_time_selected` — **выбор даты и времени**: слоты на день, время показывается в поясе гостя.
4. `calendly.event_scheduled` — **подтверждение**: событие создано, в payload ссылки на scheduled event и invitee.

Тот же флоу на уровне API описан в [Schedule Events with AI Agents](https://developer.calendly.com/docs/api-guides/schedule-events-with-ai-agents): выбрать тип (`GET /event_types`) → взять открытые времена (`GET /event_type_available_times`, окно ≤ 31 день) → создать invitee (`POST /invitees` с `event_type`, `start_time` в UTC и данными гостя) → показать подтверждение с ссылками cancel/reschedule. Минимальные данные гостя: имя (или `first_name`/`last_name`), email и **часовой пояс** (обязателен, IANA); опционально телефон и ответы на вопросы формы.

### Cal.com: страница брони и её настройки

- Страница типа — `bookingUrl` ([Get an event type](https://cal.com/docs/api-reference/v2/event-types/get-an-event-type)). Вид календаря настраивается полем `bookerLayouts`: раскладки `month` / `week` / `column`, дефолтная и разрешённые; день начала недели — `weekStart`.
- Слоты: `GET /v2/slots?eventTypeId&start&end&timeZone` — «map of available slots indexed by date», пустой объект `{}`, если свободного нет; `format=range` отдаёт `{start, end}` ([Get available time slots](https://cal.com/docs/api-reference/v2/slots/get-available-time-slots-for-an-event-type)). Дни без слотов в календаре просто не подсвечены (фича [Booking link date range](https://cal.com/docs/features/booking-link-date-range.md) прямо говорит про «month view», где гость выбирает день).
- Переключатель пояса на странице брони можно заблокировать: `lockTimeZoneToggleOnBookingPage` / `lockedTimeZone`.
- Форма — `bookingFields` типа встречи: системные `name` (fullName или splitName), `email`, `title`, `notes`, `guests`, `location`, плюс кастомные поля; у каждого `label`, `placeholder`, `required`, `hidden`, автозаполнение из query-параметров (`disableOnPrefill`). Инвариант: хотя бы одно контактное поле (`email` или `attendeePhoneNumber`) видимо и обязательно ([Create an event type](https://cal.com/docs/api-reference/v2/event-types/create-an-event-type)).
- Подтверждение: `POST /v2/bookings` с `start` (ISO 8601 **в UTC**), `attendee {name, timeZone, email}`, ответ — бронь с `uid`, `status` (`accepted` по умолчанию, есть `pending` при подтверждении вручную), `start`/`end`, `duration` ([Create a booking](https://cal.com/docs/api-reference/v2/bookings/create-a-booking)). После — «Add to Calendar»-ссылки ([Get 'Add to Calendar' links](https://cal.com/docs/api-reference/v2/bookings/get-add-to-calendar-links-for-a-booking)) и опциональный редирект `successRedirectUrl`.
- **Удержание слота на время заполнения формы:** `POST /v2/slots/reservations` — «Make a slot not available for others to book for a certain period of time», по умолчанию 5 минут, возвращает `reservationUid` и `reservationUntil` ([Reserve a slot](https://cal.com/docs/api-reference/v2/slots/reserve-a-slot)); UI-книга держит `useSlotReservationId` ([packages/features/bookings/Booker/useSlotReservationId.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/Booker/useSlotReservationId.ts)).

### Как показывают конфликт занятости

Ключевой паттерн обоих сервисов: **гостю конфликт не «показывают» — занятые слоты просто не попадают в список**. Слоты вычисляются на лету как «доступность минус занятость», а не хранятся:

- Calendly: `GET /event_type_available_times` возвращает только `status: "available"`; источник занятости — [List User Busy Times](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-busy-times) (внутренние брони `calendly`, удержания `reserved`, внешние события `external`, с буферами).
- Cal.com: в БД нет таблицы слотов; слоты считает код из интервалов расписания и занятости.

Конфликт проверяется **повторно в момент подтверждения** (между показом слотов и POST может пройти время, слот могут занять):

- Calendly: «start_time must correspond to a valid open slot at booking time»; если слот уже занят — API отвечает 404, доки прямо предписывают «re-query availability and propose alternatives» ([Schedule Events with AI Agents, Error Handling](https://developer.calendly.com/docs/api-guides/schedule-events-with-ai-agents)). UI в этом случае возвращает гостя к выбору времени.
- Cal.com, по коду: перед записью `ensureAvailableUsers` ([packages/features/bookings/lib/handleNewBooking/ensureAvailableUsers.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/handleNewBooking/ensureAvailableUsers.ts)):
  1. запрашивает доступность пользователя на интервал брони (date ranges + занятость с буферами);
  2. требует, чтобы **бронь целиком легла в интервал доступности** (`hasDateRangeForBooking`: `start >= range.start && end <= range.end`, граничные совпадения допустимы);
  3. гоняет `checkForConflicts` ([checkForConflicts.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/conflictChecker/checkForConflicts.ts)): слот `[start, start+length]` конфликтует, только если пересекается с занятым интервалом; `busy.end <= slotStart` и `busy.start >= slotEnd` конфликтом не считаются — **встреча может начинаться сразу после окончания предыдущей**;
  4. если никто не проходит — `no_available_users_found_error`; окно записи/заблаговременность — отдельная ошибка `booking_time_out_of_bounds_error` ([errorCodes.ts](https://github.com/calcom/cal.com/blob/main/packages/lib/errorCodes.ts), [validateBookingTimeIsNotOutOfBounds.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/handleNewBooking/validateBookingTimeIsNotOutOfBounds.ts)).
- **Гонки** решаются на уровне БД: если между проверкой и вставкой слот успел занять другой запрос, срабатывает уникальное ограничение (Prisma `P2002`), и Cal.com отвечает **409 `booking_conflict_error`** ([RegularBookingService.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/service/RegularBookingService.ts), место с `ErrorCode.BookingConflict`). Полный набор кодов: `booking_conflict_error`, `no_available_users_found_error`, `booking_time_out_of_bounds_error`, `already_signed_up_for_this_booking_error`, `booking_seats_full_error`.
- Для владельца (не гостя) Calendly дополнительно объясняет *почему* время закрыто: инструмент Troubleshoot на превью типа встречи выдаёт список причин для конкретного времени ([Troubleshoot unavailable times](https://help.calendly.com/help/how-to-troubleshoot-unavailable-times-that-should-be-available)).

## 3. Что гость видит в списке типов встреч

- **Calendly**, лендинг (`scheduling_url` владельца): активные типы встречи; у каждого — **название** (`name`), **длительность** (`duration`, минуты) и **описание** (`description_plain` / `description_html`), плюс локация и цвет карточки. Скрытые типы (`secret: true`) на лендинг не попадают, порядок задаётся `position`. Источник: [Get Event Type](https://developer.calendly.com/api-docs/calendly-api/event-types/get-event-type) + [Embed Calendly](https://developer.calendly.com/docs/api-guides/how-to-display-the-scheduling-page-for-users-of-your-app) («landing page — displays all active personal or team event types», «booking page — a single event type»).
- **Cal.com**, страница пользователя/команды: карточки типов с **title**, **lengthInMinutes** (и вариантами `lengthInMinutesOptions`, если гостю дают выбор длительности), **описанием**, локацией и ценой (`price`, для платных). Скрытые (`hidden: true`) не показываются. Источник: [Get an event type](https://cal.com/docs/api-reference/v2/event-types/get-an-event-type).

Общий знаменатель — ровно поля нашего README: **название, описание, длительность**; локация/цена/выбор длительности — расширения, которые наш сценарий не требует. Ни один референс не показывает гостю id, slug, время создания и прочие служебные поля.

## 4. Переносимо в нашу карту решений

С учётом ограничений README (один владелец, без авторизации и внешних календарей):

1. **Формат доступности.** Недельные интервалы по дням недели, несколько интервалов на день, «пустой день = недоступен» — оба референса используют одну и ту же структуру. Часовой пояс — одна IANA-строка на владельца (у Calendly она на расписании, у Cal.com на пользователе с каскадом; для одного владельца это одно и то же). Время — строка `"HH:MM"` 24-го формата, локальная для пояса. Календарь календарных дат в доступности нам не нужен: переопределения по датам (`date`-правила / `overrides`) — опциональная надстройка, не базовая структура.
2. **Слоты всегда вычисляются.** Ни один референс не хранит слоты как сущности: доступность − занятость, шаг стартов у Cal.com по умолчанию равен длительности типа (подтверждение выбора ADR-0001 референсом).
3. **Слот валиден только целиком внутри интервала доступности** (Cal.com: `hasDateRangeForBooking` с допустимыми граничными совпадениями) — совпадает с нашим правилом «хвостовые обрезки отбрасываются, примыкание допустимо».
4. **Конфликт занятости: молчаливая фильтрация + повторная проверка при подтверждении.** Гость не видит занятых слотов; при POST проверка повторяется, конфликт — отдельная доменная ошибка (`booking_conflict_error` / 404 у Calendly), а не общее 500. Для одновременных запросов — страховка уникальностью в БД → 409. Это готовая модель ошибок для нашей спецификации.
5. **Флоу гостя: 4 шага.** Список типов → календарь + слоты на день (в поясе гостя, слоты показываются только свободные) → форма (минимум имя + email; оба референса хранят и часовой пояс гостя, чтобы показывать ему его же время в подтверждении) → подтверждение с идентификатором брони. Резервирование слота на время заполнения формы (Cal.com, 5 минут) — полезный, но опциональный для нас паттерн; минимальный вариант — просто повторная валидация при POST.
6. **Список типов для гостя: название, описание, длительность.** Служебные поля (id, slug, позиция) — не для гостя. Этого достаточно для экрана «выбор типа» без дополнительных данных.

## Источники

Calendly (developer.calendly.com, official API v2 docs):

- [Create User Availability Schedule](https://developer.calendly.com/api-docs/calendly-api/availability/create-user-availability-schedule) — структура rules/wday/date, интервалы `"hh:mm"`, требования «7 дней», 400 на дату в прошлом.
- [List User Availability Schedules](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-availability-schedules) — дефолтное расписание, поля ресурса.
- [List Event Type Availability Schedules](https://developer.calendly.com/api-docs/calendly-api/availability/get-event-type-availability) — связь «тип встречи → расписание».
- [Get Event Type](https://developer.calendly.com/api-docs/calendly-api/event-types/get-event-type) — поля типа (name, description, duration, `start_time_increment`, буферы, `secret`, `position`).
- [List Event Type Available Times](https://developer.calendly.com/api-docs/calendly-api/event-types/list-event-type-available-times) — окно ≤ 31 день, слоты только `available`.
- [List User Busy Times](https://developer.calendly.com/api-docs/calendly-api/availability/list-user-busy-times) — типы занятости, буферизованные границы.
- [Create Event Invitee (Scheduling API)](https://developer.calendly.com/api-docs/calendly-api/scheduled-events/create-event-invitee) — поля гостя (имя, email, обязательный IANA-пояс), ответы на вопросы.
- [Schedule Events with AI Agents](https://developer.calendly.com/docs/api-guides/schedule-events-with-ai-agents) — сквозной флоу записи и обработка ошибок (404 на занятый слот → перезапросить доступность).
- [Embed Parent Window Events](https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window) — машина состояний флоу гостя (`profile_page_viewed` → `event_type_viewed` → `date_and_time_selected` → `event_scheduled`).
- [Embed Calendly](https://developer.calendly.com/docs/api-guides/how-to-display-the-scheduling-page-for-users-of-your-app) — лендинг против страницы одного типа.
- [Troubleshoot unavailable times](https://help.calendly.com/help/how-to-troubleshoot-unavailable-times-that-should-be-available) — объяснение причин закрытых слотов владельцу.

Cal.com (cal.com/docs, API v2, и открытый код github.com/calcom/cal.com, ветка main):

- [Create a schedule](https://cal.com/docs/api-reference/v2/schedules/create-a-schedule) — `{days[], startTime, endTime}`, дефолт 9–17 Пн–Пт, `isDefault`, `overrides`, IANA `timeZone`.
- [Create an event type](https://cal.com/docs/api-reference/v2/event-types/create-an-event-type) — `slotInterval` (дефолт = длительности), `bookingWindow` (+ `rolling`), `minimumBookingNotice`, `bookerLayouts`, `lockTimeZoneToggleOnBookingPage`, `bookingFields`.
- [Get an event type](https://cal.com/docs/api-reference/v2/event-types/get-an-event-type) — title/lengthInMinutes/description, `hidden`, `bookingUrl`.
- [Get available time slots](https://cal.com/docs/api-reference/v2/slots/get-available-time-slots-for-an-event-type) — слоты по датам в поясе запроса, `{}` когда нет мест.
- [Create a booking](https://cal.com/docs/api-reference/v2/bookings/create-a-booking) — `start` в UTC, обязательные `attendee.name` и `attendee.timeZone`, `status` брони.
- [Reserve a slot](https://cal.com/docs/api-reference/v2/slots/reserve-a-slot) — удержание слота, по умолчанию 5 минут.
- [Get busy times](https://cal.com/docs/api-reference/v2/calendars/get-busy-times) — представление занятости `{start, end, source}`.
- [Get 'Add to Calendar' links](https://cal.com/docs/api-reference/v2/bookings/get-add-to-calendar-links-for-a-booking) — что гость получает после подтверждения.
- [Booking link date range](https://cal.com/docs/features/booking-link-date-range.md) — «month view» страницы брони.
- [packages/prisma/schema.prisma](https://github.com/calcom/cal.com/blob/main/packages/prisma/schema.prisma) — модели `Schedule`, `Availability` (`days Int[]`, `@db.Time`, `date`), `EventType` (`length`, `timeZone?`, `scheduleId?`, `minimumBookingNotice` дефолт 120), `Booking` (`startTime`/`endTime`, `uid`, `status`), `Attendee` (`email`, `name`, `timeZone`).
- [conflictChecker/checkForConflicts.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/conflictChecker/checkForConflicts.ts) — семантика пересечения (примыкание допустимо).
- [handleNewBooking/ensureAvailableUsers.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/handleNewBooking/ensureAvailableUsers.ts) — бронь целиком в интервале доступности + проверка конфликтов при POST.
- [lib/errorCodes.ts](https://github.com/calcom/cal.com/blob/main/packages/lib/errorCodes.ts) — доменные коды ошибок (`booking_conflict_error`, `no_available_users_found_error`, `booking_time_out_of_bounds_error`).
- [lib/service/RegularBookingService.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/lib/service/RegularBookingService.ts) — 409 `booking_conflict_error` при уникальном конфликте в БД (Prisma `P2002`).
- [Booker/useSlotReservationId.ts](https://github.com/calcom/cal.com/blob/main/packages/features/bookings/Booker/useSlotReservationId.ts) — удержание слота в UI книги.
