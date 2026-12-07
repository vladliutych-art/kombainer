# Комбайнер

> **English.** Kombainer is a web app for sellers on Wildberries and Ozon, the two largest
> marketplaces in Russia and Belarus. Upload a marketplace financial report and get the real net
> profit for every product after fees, logistics, storage, penalties, ads and taxes. The app also
> has a unit-economics calculator, AI tools for product cards and review replies, and a feed of
> marketplace rule changes. Built with Next.js 15, React 19, TypeScript and Tailwind CSS 4, deployed
> on Vercel with Upstash Redis.

Комбайнер — кабинет продавца Wildberries и Ozon. Загружаете отчёт площадки и видите, сколько
реально заработал каждый товар. Для небольших продавцов из Беларуси и России, которые считают
прибыль в Excel или не считают вовсе.

**Живая версия:** [kombainer.vercel.app](https://kombainer.vercel.app) — кабинет открывается без
регистрации, есть демо-данные. Сейчас это бета.

![Главная страница](docs/screenshot-home.png)

![Прибыль на демо-данных](docs/screenshot-profit.png)

## Возможности

- **Прибыль.** Разбор детализированного отчёта WB и отчёта о начислениях Ozon (Excel): чистая прибыль
  по каждому товару после комиссий, логистики, хранения, штрафов, рекламы и налогов. Несколько
  отчётов и обе площадки сразу, валюта определяется сама. Убыточные товары и минимальная цена
  без убытка. Отчёты разбираются прямо в браузере и не уходят на сервер.
- **Юнит-экономика.** Калькулятор товара до закупки: прибыль с одной штуки и цена без убытка.
- **Карточка товара** (бета). Нейросеть пишет заголовки, описание и ключевые слова. Фон с фото
  убирается в браузере, товар ставится в сгенерированную сцену, слайды инфографики собираются
  в редакторе и скачиваются архивом.
- **Отзывы** (бета). Ответы на пачку отзывов сразу, в выбранном тоне.
- **Изменения площадок.** Лента изменений правил WB и Ozon простым языком.
- **Аккаунт.** Вход через бота Telegram, данные кабинета синхронизируются между устройствами.
  Без входа всё хранится в браузере.
- **Админка** `/admin`: выдача доступа к нейросети по заявкам и лимиты генераций.

## Стек

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS 4, lucide-react, Recharts
- SheetJS (xlsx) — чтение отчётов, JSZip — архив слайдов
- zod — проверка ответов нейросети
- @imgly/background-removal — удаление фона в браузере
- Upstash Redis — аккаунты, данные кабинетов, заявки и счётчики
- Kimi (Moonshot AI) — тексты; Cloudflare Workers AI — фоны для инфографики
- Telegram Bot API — вход через бота (webhook)
- Vercel — хостинг

## Запуск локально

Нужен Node.js 20+.

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Сайт откроется на http://localhost:3000. Без ключей всё работает в демо-режиме: прибыль и
юнит-экономика считаются полностью, нейросеть отвечает примерами, данные хранятся в памяти.

```powershell
npm run lint
npm run build
```

### Переменные окружения

Все переменные необязательны: без них соответствующая функция отключается или работает в
демо-режиме. Пояснения — в [`.env.example`](.env.example).

| Переменная | Зачем |
|---|---|
| `KIMI_API_KEY` | ключ нейросети Kimi для карточек и отзывов |
| `KIMI_MODEL`, `KIMI_THINKING`, `KIMI_BASE_URL` | модель, режим размышлений и адрес API Kimi |
| `ADMIN_PASSWORD` | пароль входа в `/admin`, не короче 8 символов |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | бот для входа через Telegram |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | база Upstash Redis; без неё данные в памяти процесса |
| `AI_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT` | лимит текстовых генераций в день на человека и на весь сайт |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI для фонов инфографики |
| `AI_SCENE_DAILY_LIMIT`, `AI_SCENE_GLOBAL_DAILY_LIMIT` | лимит фонов в день на человека и на весь сайт |

Вход через Telegram на сайте: после выкладки войдите в `/admin` и один раз вызовите
`POST /api/admin/telegram` — Telegram начнёт присылать сообщения бота на сайт.

## Безопасность

- Заголовки: CSP, запрет встраивания, nosniff, Referrer-Policy, Permissions-Policy (`next.config.ts`).
- `src/middleware.ts` ограничивает частоту запросов к API с одного адреса и размер тела запроса.
- Подписанные cookie сессии, сравнение подписей за постоянное время.
- Вход через бота Telegram одноразовым кодом, webhook проверяет секретный заголовок.
- Админка: 5 попыток пароля за 15 минут.
- Дневные лимиты генераций на человека и на весь сайт.

## Структура проекта

```
src/
├── app/
│   ├── page.tsx           главная
│   ├── invest/            страница для инвесторов
│   ├── admin/             админка: заявки и доступ к нейросети
│   ├── app/               кабинет: profit, unit, cards, reviews, news, settings
│   └── api/               API: вход, аккаунт, синхронизация, нейросеть, webhook бота
├── components/            сайдбар, логотип, общие элементы интерфейса
├── data/changes.ts        лента изменений площадок
├── lib/
│   ├── parsers.ts         разбор отчётов WB и Ozon
│   ├── calc.ts            расчёт прибыли
│   ├── unit.ts            юнит-экономика
│   ├── infographic.ts     слайды инфографики
│   ├── ai/                промпты, схемы ответов, клиент Kimi
│   ├── server/            сессии, доступ, админка, Telegram, хранилище
│   └── store.tsx          состояние кабинета и синхронизация
└── middleware.ts          лимит запросов к API
```
