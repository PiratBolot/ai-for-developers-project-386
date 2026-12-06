import {
  createPublicV1ClientContext,
  type PublicV1ClientContext,
  type PublicV1ClientOptions,
} from "./api/publicV1ClientContext.js";
import {
  createMeetingType,
  CreateMeetingTypeOptions,
  getAvailability,
  GetAvailabilityOptions,
  listMeetingTypes,
  ListMeetingTypesOptions,
  listSlots,
  ListSlotsOptions,
  replaceAvailability,
  ReplaceAvailabilityOptions,
} from "./api/publicV1ClientOperations.js";
import { Availability, CreateMeetingTypeRequest } from "./models/models.js";

export class PublicV1Client {
  #context: PublicV1ClientContext
  constructor(
    endpoint: "http://localhost:8080/api/calendar" | "https://localhost/api/calendar" | string,
    options?: PublicV1ClientOptions,
  ) {
    this.#context = createPublicV1ClientContext(endpoint, options);

  }
  /**
   * Список Типов встреч, по названию asc; пустой список валиден (ADR-0005).
   *
   * @param {ListMeetingTypesOptions} [options]
   */
  async listMeetingTypes(options?: ListMeetingTypesOptions) {
    return listMeetingTypes(this.#context, options);
  };
  /**
   * Создание Типа встречи; id — серверный UUIDv7 (ADR-0005).
   *
   * @param {CreateMeetingTypeRequest} body
   * @param {CreateMeetingTypeOptions} [options]
   */
  async createMeetingType(
    body: CreateMeetingTypeRequest,
    options?: CreateMeetingTypeOptions,
  ) {
    return createMeetingType(this.#context, body, options);
  };
  /**
   * Слоты дня для Типа встречи: Доступность минус Встречи минус прошедшие
   * старты, Шаг стартов равен длительности типа (ADR-0001, ADR-0004, ADR-0006).
   * Вне Окна записи или в прошедшем дне — пустой starts (ADR-0004).
   *
   * @param {string} typeId
   * @param {string} date
   * @param {ListSlotsOptions} [options]
   */
  async listSlots(typeId: string, date: string, options?: ListSlotsOptions) {
    return listSlots(this.#context, typeId, date, options);
  };
  /**
   * Чтение Доступности: все семь дней обязательны, интервалы по возрастанию
   * начала (ADR-0002).
   *
   * @param {GetAvailabilityOptions} [options]
   */
  async getAvailability(options?: GetAvailabilityOptions) {
    return getAvailability(this.#context, options);
  };
  /**
   * Атомарная полная замена Доступности; 200 — каноническое сохранённое тело
   * (ADR-0002).
   *
   * @param {Availability} body
   * @param {ReplaceAvailabilityOptions} [options]
   */
  async replaceAvailability(
    body: Availability,
    options?: ReplaceAvailabilityOptions,
  ) {
    return replaceAvailability(this.#context, body, options);
  }
}
