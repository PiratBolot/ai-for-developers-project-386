import { parse } from "uri-template";
import { PublicV1ClientContext } from "./publicV1ClientContext.js";
import { createRestError } from "../helpers/error.js";
import type { OperationOptions } from "../helpers/interfaces.js";
import {
  jsonArrayFieldErrorToApplicationTransform,
  jsonArrayMeetingTypeToApplicationTransform,
  jsonCreateMeetingTypeRequestToTransportTransform,
} from "../models/internal/serializers.js";
import {
  CreateMeetingTypeRequest,
  type ErrorResponse,
  type MeetingType,
} from "../models/models.js";

export interface ListMeetingTypesOptions extends OperationOptions {}
/**
 * Список Типов встреч, по названию asc; пустой список валиден (ADR-0005).
 *
 * @param {PublicV1ClientContext} client
 * @param {ListMeetingTypesOptions} [options]
 */
export async function listMeetingTypes(
  client: PublicV1ClientContext,
  options?: ListMeetingTypesOptions,
): Promise<Array<MeetingType>> {
  const path = parse("/public/v1/meeting-types").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.includes("application/json")) {
    return jsonArrayMeetingTypeToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface CreateMeetingTypeOptions extends OperationOptions {}
/**
 * Создание Типа встречи; id — серверный UUIDv7 (ADR-0005).
 *
 * @param {PublicV1ClientContext} client
 * @param {CreateMeetingTypeRequest} body
 * @param {CreateMeetingTypeOptions} [options]
 */
export async function createMeetingType(
  client: PublicV1ClientContext,
  body: CreateMeetingTypeRequest,
  options?: CreateMeetingTypeOptions,
): Promise<MeetingType | ErrorResponse> {
  const path = parse("/public/v1/meeting-types").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateMeetingTypeRequestToTransportTransform(body),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.includes("application/json")) {
    return {
      id: response.body.id,name: response.body.name,description: response.body.description,durationMinutes: response.body.durationMinutes
    }!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.includes("application/json")) {
    return {
      code: response.body.code,message: response.body.message,errors: jsonArrayFieldErrorToApplicationTransform(response.body.errors)
    }!;
  }
  throw createRestError(response);
}
;
