import "@typespec/http";

using Http;

/** Временный health; удалить после появления продуктовых операций. */
@service(#{ title: "Calendar service" })
@server("https://localhost/api/calendar", "Same-origin (dev proxy → backend)")
@server("http://localhost:8080/api/calendar", "Backend direct")
namespace Calendar;

model HealthResponse {
  /** Статус сервиса, например UP */
  status: string;
}

@route("/public/v1/system")
namespace System {
  @get
  @route("/health")
  op health(): HealthResponse;
}