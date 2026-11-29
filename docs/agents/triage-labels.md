# Triage labels

| Роль в скилле | Метка GitHub Issues | Значение |
| --- | --- | --- |
| `needs-triage` | `needs-triage` | Задача ждёт разбора |
| `needs-info` | `needs-info` | Нужны уточнения |
| `ready-for-agent` | `ready-for-agent` | Задача готова к реализации агентом |
| `ready-for-human` | `ready-for-human` | Задача требует работы человека |
| `wontfix` | `wontfix` | Задачу решили не брать в работу |

## Метки при создании задач

Входящие обращения создаём без метки или с `needs-triage`. При публикации спецификации через `to-spec` и тикетов через `to-tickets` назначайте `ready-for-agent` в той же операции, которая создаёт issue. Фильтр автотриажа читает метки события `issues.opened`.

Автотриаж пропускает issue с метками `needs-info`, `ready-for-agent`, `ready-for-human` и `wontfix`. Добавление или удаление метки после создания issue не запускает новый разбор.
