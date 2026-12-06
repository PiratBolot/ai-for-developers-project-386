# Календарь звонков

[![hexlet-check](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/hexlet-check.yml)
[![ci](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/ci.yml/badge.svg)](https://github.com/PiratBolot/ai-for-developers-project-386/actions/workflows/ci.yml)

Сервис бронирования календаря (учебный проект [Хекслета](https://ru.hexlet.io/programs/ai-for-developers)).

## Сценарии

Один владелец календаря (задан заранее). Авторизации, личных кабинетов и внешних календарей нет.

### Ограничения

- Владелец заводит **типы встреч** (название, описание, длительность) и смотрит **предстоящие встречи** всех типов.
- Гость записывается **без регистрации**: выбирает тип встречи, затем дату и свободный слот.
- Владелец задаёт **доступность** (когда можно принимать встречи); отдельно слоты не создаются.
- Окно записи для гостя — **14 календарных дней**, сдвигается со временем; правило «с сегодня или с завтра» и шаг стартов фиксируются в спецификации проекта.
- Зафиксировано проектом: окно записи отсчитывается **с сегодня** (прошедшие старты не предлагаются), **шаг стартов равен длительности выбранного типа встречи** — см. [GLOSSARY.md](./GLOSSARY.md) и [ADR-0001](./docs/adr/0001-slot-step-equals-meeting-type-duration.md).
- **Слоты для бронирования вычисляются**: пересечение доступности владельца, выбранного окна, длительности типа встречи и шага стартов; из списка исключаются интервалы, пересекающиеся с уже забронированными встречами.
- Длительность слота совпадает с длительностью выбранного типа встречи.
- В один момент времени — **не более одной встречи** (любые типы, без пересечений интервалов); встреча может начинаться сразу после окончания предыдущей.
- Какие данные запрашиваются у гостя при подтверждении, как устроены экраны и навигация — не заданы уроком; выбираются при проектировании и реализации.

### Владелец: доступность

1. Открывает настройки доступности (формат расписания и поля — по решению проекта; по аналогии с референсами: интервалы по дням недели, часовой пояс).
2. Указывает, в какие дни и часы владелец доступен для встреч (дни без интервалов — недоступны).
3. Сохраняет настройки; дальнейшие **доступные для записи старты** на ближайшие 14 дней считаются автоматически, а не вводятся списком вручную.

### Владелец: типы и встречи

1. Создаёт тип встречи: название, описание, длительность.
2. При необходимости создаёт другие типы тем же способом.
3. Открывает список предстоящих встреч.
4. После того как гость забронировал слот, новая встреча появляется в этом списке (с привязкой к типу и времени); занятый интервал больше не предлагается гостям как свободный.

### Гость

1. Выбирает тип встречи.
2. Открывает календарь на доступное окно (14 дней).
3. Выбирает свободный слот из сгенерированных для выбранного типа (доступность владельца минус уже занятое время).
4. Подтверждает запись (состав полей — по решению проекта).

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
mise run check        # то же, что CI на push (см. .github/workflows/ci.yml)
mise run pre-commit   # pre-commit hook: TypeSpec, api-client build, syncpack, ktlint, oxlint, oxfmt, tsc
mise run e2e          # браузерный E2E: Playwright против реального стека (нужен Docker)
```

**Git hooks (обязательно для проверки сообщений коммита):** один раз на машине (Git 2.54+):

```bash
hk install --global --mise
```

Конфиг: `hk.pkl` · формат: Conventional Commits, например `feat(calendar): add health banner`.

Версии инструментов: `mise.toml`.

## Релизы

Версиями и нотсами управляет [release-please](https://github.com/googleapis/release-please): конфиг — `release-please-config.json`, актуальные версии — `.release-please-manifest.json`, workflow — `.github/workflows/release-please.yml`. Формат коммитов обеспечивает существующий commit-msg конвейер (Conventional Commits), дублирования проверок нет.

- Пуш в `main` → release-please открывает/обновляет один релизный PR: заметки (`CHANGELOG.md`) и версии для `backend` (release-type `maven`), `@call-calendar/api-client` и `@call-calendar/web`.
- Релиз «по кнопке»: релизный PR мёржится вручную; после мёржа release-please ставит теги `backend-v…`, `api-client-v…`, `frontend-v…` и GitHub-релизы.
- Для backend после релиза отдельным PR поднимается следующая `X.Y.Z-SNAPSHOT` — стандартный Maven-цикл.
- Релизы возможны только при зелёном полном прогоне: CI (`mise run check`, включая `api:contract` и `e2e`) запускается на пуш в любую ветку — в том числе на ветку релизного PR и на итоговый мёрж в `main`. Чтобы мёрж блокировался до зелёного прогона, включите branch protection на `main` с обязательной проверкой job'а `check`.
- Чтобы CI запускался на релизных PR (их ветки пушит бот), задайте секрет `RELEASE_PLEASE_TOKEN` (PAT с правами на PR/теги): workflow использует его, а без него — `GITHUB_TOKEN`, пуш которого workflow'ы не запускает (ограничение GitHub).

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