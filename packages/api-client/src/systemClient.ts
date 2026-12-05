import {
  createSystemClientContext,
  type SystemClientContext,
  type SystemClientOptions,
} from "./api/systemClientContext.js";
import { health, type HealthOptions } from "./api/systemClientOperations.js";

export class SystemClient {
  #context: SystemClientContext
  constructor(
    endpoint: "http://localhost:8080/api/calendar" | "https://localhost/api/calendar" | string,
    options?: SystemClientOptions,
  ) {
    this.#context = createSystemClientContext(endpoint, options);

  }
  async health(options?: HealthOptions) {
    return health(this.#context, options);
  }
}
