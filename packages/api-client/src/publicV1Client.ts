import {
  createPublicV1ClientContext,
  type PublicV1ClientContext,
  type PublicV1ClientOptions,
} from "./api/publicV1ClientContext.js";
import {
  createMeetingType,
  CreateMeetingTypeOptions,
  listMeetingTypes,
  ListMeetingTypesOptions,
} from "./api/publicV1ClientOperations.js";
import { CreateMeetingTypeRequest } from "./models/models.js";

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
  }
}
