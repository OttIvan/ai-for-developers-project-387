# Работа с проектом

Команды установки и запуска Docker описаны в [README.md](README.md).

- Установка зависимостей: `npm ci`. Для браузерных тестов установите Chromium командой `npx playwright install chromium`. На Linux используйте `npx playwright install --with-deps chromium`.
- Разработка: `npm run dev:api` и `npm run dev` в отдельных терминалах.
- Готовая сборка: `npm run build`, затем `npm start`.
- Тесты: `npm test` и `npm run test:browser` (после `npm run build`).
- Линтер: `npm run lint`.

- `server/` содержит сервер Fastify, `frontend/` содержит приложение React, `api/` содержит исходный контракт TypeSpec, `tests/` содержит дымовой тест.
- При изменении API сначала обновите TypeSpec и выполните `npm run generate`. Генерируемые пути: `generated/` (OpenAPI) и `frontend/src/api/generated/` (SDK). Не изменяйте содержимое этих каталогов вручную и не коммитьте его. CI генерирует их из чистого состояния перед сборкой и тестами.
- `npm run check` запускает общую проверку проекта локально и в CI.
- Сообщения коммитов следуют Conventional Commits. Коммит реализации ссылается на тикет, например `feat: add the meeting types catalog (#9)`.

## Agent skills

Скиллы установлены в `.agents/skills/`. В Codex вызывайте их по имени, например `$wayfinder`. Если агент не показывает скилл в меню, укажите путь к его `SKILL.md`.

### Issue tracker

Карты решений, спецификации и тикеты ведём в GitHub Issues репозитория `OttIvan/ai-for-developers-project-387`. См. [issue-tracker.md](docs/agents/issue-tracker.md).

### Triage labels

Используем стандартные метки набора. См. [triage-labels.md](docs/agents/triage-labels.md).

### Domain docs

У приложения один контекст. Словарь хранится в `GLOSSARY.md`, решения — в `docs/adr/`. См. [domain.md](docs/agents/domain.md).
