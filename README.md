# Календарь звонков (продолжение)

[![hexlet-check](https://github.com/OttIvan/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/OttIvan/ai-for-developers-project-387/actions)

Сервис бронирования звонков перенесён из [первого проекта](https://github.com/OttIvan/ai-for-developers-project-386). Здесь продолжается работа с задачами и pull request в GitHub.

- [Исходная спецификация](https://github.com/OttIvan/ai-for-developers-project-386/issues/8)
- [Карта решений первого проекта](https://github.com/OttIvan/ai-for-developers-project-386/issues/1)
- [Словарь предметной области](GLOSSARY.md) и [архитектурное решение о публичной записи](docs/adr/0001-public-booking-route.md)

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Сценарий записи

1. Владелец создаёт тип встречи «Знакомство»: вводит ID `intro`, название, краткое описание и длительность 30 минут. После сохранения тип появляется в каталоге.
2. Гость открывает каталог, выбирает «Знакомство» и видит календарь на ближайшие 14 календарных дней. Он выбирает день и свободное время, например 10:00.
3. Гость вводит имя и подтверждает запись. Приложение показывает подтверждение на 10:00–10:30. Если другой гость уже успел занять пересекающееся время, приложение сообщает об этом и предлагает выбрать другой слот.
4. Владелец открывает список предстоящих встреч всех типов и видит новую запись с датой, временем, названием типа встречи и именем гостя.

## Правила записи для спецификации

- Окно начинается с завтрашнего дня по часовому поясу `Asia/Tbilisi` и включает 14 календарных дней. Окно сдвигается каждый день.
- Владелец доступен по будням с 10:00 до 18:00. В календаре показывается часовой пояс владельца.
- Доступные старты идут с шагом 15 минут от начала рабочего дня. Длительность слота равна длительности типа встречи. Встреча должна целиком помещаться в рабочие часы.
- Пересечения запрещены для всех типов встреч, в том числе при одновременных запросах. После записи на 10:00–10:30 другой звонок в 10:15 недоступен, а старт в 10:30 допустим при наличии свободного времени.

## Требования к API и запуску

- Описать API в TypeSpec и сгенерировать из контракта OpenAPI. Для TypeScript-фронтенда доступен генератор клиентского SDK [Hey API](https://heyapi.dev/docs/openapi/typescript/get-started).
- Если серверный фреймворк поддерживает генерацию типов и маршрутов, использовать её. В остальных случаях реализовать API по контракту и проверить соответствие тестами.
- Приложение должно собираться в Docker-образ и запускаться в контейнере.
- Типы встреч и записи хранятся в памяти процесса. Перезапуск сервера сбрасывает эти данные.

Референс пользовательского пути — [Cal.com](https://cal.com/blog/cal-com-try-it-for-free-and-discover-how-it-can-simplify-your-scheduling) и экраны из задания.

## Стек

- Node.js, TypeScript и Fastify для API.
- React и Vite для фронтенда.
- TypeSpec, OpenAPI и Hey API для генерации клиентского SDK.
- Oxlint, TypeScript, Vitest и Playwright для проверок.

## Установка и запуск

Установите Node.js версии из `.node-version` и выполните:

```bash
git clone https://github.com/OttIvan/ai-for-developers-project-387.git
cd ai-for-developers-project-387
npm ci
```

В двух терминалах запустите `npm run dev:api` и `npm run dev`. Фронтенд открывается по адресу <http://127.0.0.1:5173>, API отвечает на <http://127.0.0.1:3000/api/health>. Vite проксирует запросы фронтенда к API.

Главная открывается по `/` и ведёт на страницу записи `/book`. На странице владельца `/owner` можно создавать типы встреч и просматривать предстоящие записи.

## Проверки

После `npm ci` установите Chromium командой `npx playwright install chromium`. В Linux для установки системных зависимостей используйте `npx playwright install --with-deps chromium`.

| Команда | Что запускает |
| --- | --- |
| `npm run check` | Генерация API, сборка фронтенда, линтер, проверка типов, HTTP-тесты и браузерные тесты |
| `npm run lint` | Oxlint |
| `npm test` | Сборка и тесты через Vitest |
| `npm run test:browser` | Браузерный тест в Chromium с готовой сборкой (`npm run build`) |
| `npm run generate` | OpenAPI из `api/main.tsp`, затем TypeScript SDK из OpenAPI |

Для подключения локального хука перед push выполните `npm run hooks:install`. Хук запускает `npm run check`.

GitHub Actions запускает `npm run check` на каждый push. Для запуска готовой сборки выполните `npm run build`, затем `npm start`. Фронтенд и API будут доступны на одном порту, `3000`.

```bash
docker build -t call-calendar .
docker run --rm -e PORT=8080 -p 127.0.0.1:8080:8080 call-calendar
```

Откройте приложение по адресу <http://127.0.0.1:8080>. Сервер в контейнере слушает `0.0.0.0` и берёт порт из `PORT`. Проверка состояния доступна на <http://127.0.0.1:8080/api/health>.

## Деплой первого проекта на Render

- [Календарь звонков](https://call-calendar-ottivan.onrender.com)
- [Страница владельца](https://call-calendar-ottivan.onrender.com/owner)

Бесплатный Docker Web Service собирается из `Dockerfile` в ветке `main`. Приложение слушает `PORT=10000`, проверка приложения доступна по [`/api/health`](https://call-calendar-ottivan.onrender.com/api/health). Типы встреч и записи хранятся в памяти и сбрасываются при перезапуске процесса.

[Шаблон Render](render.yaml) воспроизводит настройки сервиса, включая HTTP-проверку `/api/health` при деплое через Blueprint.

### Подключение Render MCP к Codex

Для входа через браузер добавьте сервер и завершите авторизацию в Render:

```bash
codex mcp add render --url https://mcp.render.com/mcp --oauth-client-id codex
```

Для доступа по API-ключу используйте [шаблон Codex](.codex/config.toml.example). Скопируйте блок сервера в конфигурацию Codex и задайте `RENDER_API_KEY` в окружении, из которого запускается Codex. Ключ и данные сеанса OAuth храните вне Git. После подключения укажите нужный workspace Render. [Документация Render MCP](https://render.com/docs/mcp-server)

## OpenCode в GitHub Actions

[Воркфлоу OpenCode](.github/workflows/opencode.yml) обрабатывает новые комментарии к issue и pull request (`issue_comment`), а также новые комментарии к строкам diff (`pull_request_review_comment`). Начните комментарий с одной из команд, указанных в `mentions`: `/opencode` или `/oc`.

- Команду может отправить владелец `OttIvan`. Воркфлоу пропускает комментарии ботов и правки комментариев. Для pull request он проверяет через GitHub API, что исходная ветка принадлежит этому репозиторию, до запуска задания с ключом модели.
- Задание OpenCode работает до 20 минут. GitHub запускает не более одного задания OpenCode одновременно на issue или pull request. Команда в очереди не прерывает текущий прогон.
- OpenCode GitHub App отвечает в обсуждении и выполняет операции с ветками и pull request. GitHub Actions предоставляет OIDC-токен для приложения. `GH_TOKEN` с правом `issues: write` используется командами `gh` для чтения задач и публикации спецификаций и тикетов.
- Раннер берёт `to-spec`, `to-tickets` и `implement-spec` из `.agents/skills/`, а правила проекта и трекер из `AGENTS.md` и `docs/agents/`. Команды проекта используют Node.js из `.node-version`. Перед запуском проверок агента выполните `npm ci` в рабочей копии.
- Для запросов выбрана модель `opencode/big-pickle`. Эту же модель OpenCode использует для коротких служебных запросов. Настройки в `opencode.json` запрещают обращения к каталогам вне рабочей копии и интерактивные вопросы.

### Подключение и проверка

1. Установите [OpenCode GitHub App](https://github.com/apps/opencode-agent) для репозитория `OttIvan/ai-for-developers-project-387`.
2. Выпустите ключ в [OpenCode Console](https://opencode.ai/console). В репозитории откройте **Settings → Secrets and variables → Actions** и создайте секрет `OPENCODE_API_KEY`. Если вам доступно пространство Hexlet Students, его можно выбрать при выпуске ключа. [Инструкция Хекслета](https://help.hexlet.io/ai/opencode)
3. После слияния воркфлоу в `main` откройте тестовое issue и отправьте комментарий `/oc explain this issue`. Для проверки настроек отдельным комментарием отправьте `/oc Прочитай docs/agents/ и AGENTS.md. Назови трекер, доступные скиллы to-spec, to-tickets и implement-spec, и команду общей проверки. Только ответь в обсуждении.`
4. Ответ появится под issue. Журнал и итог прогона находятся во вкладке [Actions → OpenCode](https://github.com/OttIvan/ai-for-developers-project-387/actions/workflows/opencode.yml).

### Автотриаж новых обращений

[Воркфлоу OpenCode Issue Triage](.github/workflows/opencode-triage.yml) запускается при создании issue (`issues.opened`) владельцем `OttIvan`. Модель `opencode/big-pickle` сверяет обращение с текущим кодом и оставляет краткий разбор и вопросы в обсуждении. Автотриаж использует `GITHUB_TOKEN` с правами `contents: read` и `issues: write`; ответ публикуется от `github-actions[bot]`.

Открывайте входящее обращение без метки или с `needs-triage`. Спецификации и тикеты, созданные через `to-spec` и `to-tickets`, получают `ready-for-agent` сразу при создании и пропускаются. Правила и список других исключённых меток описаны в [настройках трекера](docs/agents/triage-labels.md). Один прогон занимает до 10 минут и использует ту же очередь для номера issue, что и интерактивный OpenCode.

Ответ появится в issue. Ход проверки и пропуски по фильтру можно посмотреть в [Actions → OpenCode Issue Triage](https://github.com/OttIvan/ai-for-developers-project-387/actions/workflows/opencode-triage.yml). Для подготовки спецификации и тикетов после согласования используйте интерактивный `/oc`.

### Независимое ревью и проверки PR

[OpenCode PR Review](.github/workflows/opencode-review.yml) запускается на новых и обновлённых PR в `main` от владельца или OpenCode Agent с веткой этого репозитория. Модель `opencode/big-pickle` получает [критерии](REVIEW.md), diff, ссылки из описания PR и текущие статусы CI. Ревью длится не более 12 минут. Новый push отменяет устаревший прогон. Комментарий с проверенным SHA появляется в PR. Исправления запускает владелец отдельной командой.

В новых общих и построчных комментариях PR действует общий бюджет из трёх допущенных команд OpenCode. Повторный прогон, таймаут и отмена после резервирования расходуют попытку. Бюджет использует историю Actions, доступную агенту только для чтения. Исчерпание бюджета оставляет `limit_exhausted`, SHA и ссылку на логи в обсуждении. Ошибки исполнения обозначаются `timeout`, `infra`, `agent_failed` или `cancelled`.

Задание **Browser evidence** запускает Playwright из точного head PR в отдельном окружении. В артефакте лежат SHA, результат и trace. Перед мержем сверьте SHA артефакта с текущим head, проверьте CI и запишите решение в PR. [Шаблон PR](.github/pull_request_template.md) содержит разделы о результатах проверок, риске и откате.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
