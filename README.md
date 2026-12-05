# Календарь звонков

[![hexlet-check](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/hexlet-check.yml)
[![ci](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/ci.yml/badge.svg)](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/ci.yml)

Сервис бронирования календаря (учебный проект [Хекслета](https://ru.hexlet.io/programs/ai-for-developers)). Спека: [как должно работать](https://files.hexlet.app/a/2ipc5m).

## Стек

- **Контракт:** TypeSpec → OpenAPI → `@call-calendar/api-client`
- **Backend:** Spring Boot 4.2, Kotlin, Maven, Spring Data JDBC, Liquibase, PostgreSQL
- **Frontend:** Vite, React, TypeScript
- **Инфра:** Docker Compose (PostgreSQL), GitHub Actions, [mise](https://mise.jdx.dev/)

## Установка

```bash
git clone https://github.com/PiratBolot/ai-for-developers-project-386.git
cd ai-for-developers-project-386
mise install
pnpm install
cp .env.example .env   # при необходимости
```

## Проверки

```bash
mise run check        # CI: pre-commit + jactionlint, hadolint, typos, vacuum, api:drift, mvn verify, vitest
mise run pre-commit   # git hook: TypeSpec, syncpack, ktlint, oxlint, oxfmt, tsc
```

**Git hooks:** один раз на машине (Git 2.54+): `hk install --global --mise` · конфиг: `hk.pkl`

## Локальный запуск

```bash
docker compose up postgres -d
cd backend && ./mvnw spring-boot:run   # SPRING_PROFILES_ACTIVE=dev в .env
pnpm --filter @call-calendar/web dev   # http://localhost:5173, proxy /api → backend
```

Временный health: `GET /api/calendar/public/v1/system/health` · Actuator: `/api/calendar/actuator/health`

Подробнее для агентов: [AGENTS.md](./AGENTS.md).

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования с практикой и реальными проектами в портфолио.