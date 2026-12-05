# AGENTS.md — календарь звонков

## Карта репозитория

- `api/main.tsp` — источник контракта. TypeSpec генерирует `api/generated/openapi.yaml` и `packages/api-client` (`@call-calendar/api-client`); сгенерированное коммитится и руками не правится.
- `backend/` — Spring Boot 4.2, Kotlin, Java 25, Maven; Spring Data JDBC, Liquibase, Testcontainers.
- `frontend/` — Vite + React + TypeScript (`@call-calendar/web`); dev-прокси `/api`.
- pnpm workspace: `api`, `packages/*`, `frontend`; `backend/` в workspace не входит.
- Схема БД: changeset в `backend/src/main/resources/db/changelog/changes/`, подключить в `db.changelog-master.yaml`.
- URL: `/api/calendar/public/v1/...`.

## Команды

Установка (версии Java/Node/pnpm закреплены в `mise.toml`):

```bash
mise install
pnpm install
docker compose up postgres -d
```

Запуск:

```bash
cd backend && ./mvnw spring-boot:run      # терминал 1
pnpm --filter @call-calendar/web dev      # терминал 2, http://localhost:5173
```

На Windows `./mvnw` заменяется на `mvnw.cmd`.

Проверки:

```bash
mise run check              # полный CI-гейт (долго; нужен Docker)
mise run pre-commit         # быстро, без backend-тестов
mise run backend:verify     # ktlint + backend-тесты (Docker/Testcontainers)
pnpm frontend:check         # build api-client → lint → format → typecheck → test
pnpm api:generate           # после правок api/main.tsp
pnpm api:drift              # regenerate + git diff: генерация должна быть закоммичена
```

Один тест:

```bash
cd backend && ./mvnw -Dtest=ApiSmokeTest test
pnpm --filter @call-calendar/web exec vitest run src/App.test.tsx
```

## Подводные камни

- `frontend:typecheck` (`tsc`) резолвит SDK через `packages/api-client/dist`, а Vite/Vitest — через `src`. После `api:generate` собери SDK: `pnpm --filter @call-calendar/api-client build`. `pnpm frontend:check` делает это сам, `mise run frontend:typecheck` — нет.
- Сгенерированный `SystemClient` игнорирует первый аргумент конструктора как base URL; endpoint передаётся в options: `new SystemClient(base, { endpoint: base })` (см. `frontend/src/App.tsx`).
- `pnpm api:lint` не только проверяет, а компилирует TypeSpec и перегенерирует файлы.
- Backend-тесты поднимают PostgreSQL через Testcontainers; нужен запущенный Docker, `docker compose` для тестов не обязателен.
- На Windows hadolint запускается через Docker (`scripts/hadolint.mjs`), нативный бинарник падает.

## Конвенции

- Conventional Commits; commit-msg проверяется через `hk` + commitlint (`hk.pkl`). Установка хуков один раз на машине: `hk install --global --mise` (Git 2.54+).
- Версии вне Spring BOM задавай в `<properties>` `backend/pom.xml`, в зависимостях — `${...}`.
- Не редактировать `.github/workflows/hexlet-check.yml` и не переименовывать репозиторий.

Пользовательское описание — `README.md`; реальный CI — `.github/workflows/ci.yml`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`PiratBolot/ai-for-developers-project-386`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Defaults: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.
