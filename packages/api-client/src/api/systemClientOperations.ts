import { parse } from "uri-template";
import type { SystemClientContext } from "./systemClientContext.js";
import { createRestError } from "../helpers/error.js";
import type { OperationOptions } from "../helpers/interfaces.js";
import {
  jsonHealthResponseToApplicationTransform,
} from "../models/internal/serializers.js";
import type { HealthResponse } from "../models/models.js";

export interface HealthOptions extends OperationOptions {}
export async function health(
  client: SystemClientContext,
  options?: HealthOptions,
): Promise<HealthResponse> {
  const path = parse("/public/v1/system/health").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.includes("application/json")) {
    return jsonHealthResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
