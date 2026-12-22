# Поиск: схема конфигурации

Пример сохранённой настройки:

```json
{
  "placeholder": "Название, описание, тег…",
  "fields": ["title", "description", "tags", "location"],
  "types": ["photo", "video", "memory", "audio"],
  "mode": "contains",
  "tag": ""
}
```

`fields` определяет, в каких свойствах объекта выполняется поиск. `types` ограничивает типы данных. `mode` принимает `contains`, `exact` или `starts`. `tag` — необязательный обязательный тег.

Поддерживаемые типы по умолчанию: `photo`, `video`, `memory`, `audio`. Добавляя собственный тип, обнови варианты в `editor.html` и соответствующую логику фильтрации в `js/site.js`.
