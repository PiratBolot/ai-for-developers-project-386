import {
  type Client,
  type ClientOptions,
  getClient,
} from "@typespec/ts-http-runtime";

export interface SystemClientContext extends Client {

}export interface SystemClientOptions extends ClientOptions {
  endpoint?: string;
}export function createSystemClientContext(
  endpoint: "http://localhost:8080/api/calendar" | "https://localhost/api/calendar" | string,
  options?: SystemClientOptions,
): SystemClientContext {
  const params: Record<string, any> = {
    endpoint: options?.endpoint ?? "http://localhost:8080/api/calendar"
  };
  const resolvedEndpoint = "{endpoint}".replace(/{([^}]+)}/g, (_, key) =>
    key in params ? String(params[key]) : (() => { throw new Error(`Missing parameter: ${key}`); })()
  );;return getClient(resolvedEndpoint,{
    ...options
  })
}
