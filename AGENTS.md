# Call Calendar — правила для агентов

## Структура

- `api/` — TypeSpec-контракт (`main.tsp`), emit → `api/generated/openapi.yaml`, `packages/api-client`
- `backend/` — Spring Boot 4.2, Kotlin, Maven (`./mvnw`), **Spring Data JDBC** (без JPA), Liquibase, артефакт `calendar`. Версии зависимостей/плагинов вне BOM — только в `<properties>` `backend/pom.xml`, в `<dependency>`/`<plugin>` — `${...}` без литералов
- `frontend/` — Vite + React + TypeScript, пакет `@call-calendar/web`
- `packages/api-client` — сгенерированный HTTP SDK (`@call-calendar/api-client`), не править руками

Публичный URL API: `/api/calendar/public/v1/...` · `context-path`: `/api/calendar` · Actuator: `/api/calendar/actuator/health`

## Команды

```bash
mise install
pnpm install
mise run check          # то же, что CI (кроме hexlet-check)
mise run api:generate   # после правок TypeSpec
docker compose up postgres -d
cd backend && ./mvnw spring-boot:run   # Windows: mvnw.cmd · профиль dev: SPRING_PROFILES_ACTIVE=dev
pnpm --filter @call-calendar/web dev
```

## Коммиты

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `chore:`, …

## Не трогать

`.github/workflows/hexlet-check.yml` и имя репозитория.