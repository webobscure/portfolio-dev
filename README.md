# Портфолио — Alexandr, Web & Desktop Developer

Одностраничный сайт-портфолио: семантический HTML5, современный CSS, чистый JavaScript,
Three.js и Vite. Без React, Vue и других UI-фреймворков.

## Быстрый старт

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run preview
```

- `npm run dev` — локальная разработка на `http://localhost:5173`
  (порт можно переопределить переменной `PORT`).
- `npm run build` — production-сборка в `dist/`.
- `npm run preview` — просмотр собранной версии.

## Структура

```text
portfolio/
├── index.html                  разметка всех секций
├── package.json
├── vite.config.js              base: './' — сборка работает на любом хостинге
├── README.md
├── public/
│   ├── favicon.svg
│   └── images/                 скриншоты проектов, макеты, og-image
└── src/
    ├── main.js                 точка входа: конфиг, контакты, запуск модулей
    ├── portfolio.config.js     ← имя, роль, контакты, мета-теги
    ├── styles/
    │   ├── main.css            токены, база, каркас секций
    │   ├── components.css      шапка, кнопки, карточки, курсор
    │   └── responsive.css      320px → широкие экраны
    └── js/
        ├── three-scene.js      Three.js-сцена, связанная с прокруткой
        ├── projects-data.js    ← данные проектов (единственный источник карточек)
        ├── projects.js         рендер карточек, фильтры, раскрывающиеся кейсы
        ├── animations.js       появление секций, курсор, магнитные кнопки
        ├── navigation.js       меню, активная секция, прогресс, «наверх»
        └── github.js           публичный GitHub API + кеш в sessionStorage
```

## Где менять свои данные

### Имя, роль, контакты

`src/portfolio.config.js` — единственное место:

```js
export const portfolioConfig = {
  name: 'Alexandr',
  role: 'Web & Desktop Developer',
  location: 'Berlin',
  email: 'sparkygino@gmail.com',
  telegram: 'https://t.me/webobscure',
  linkedin: 'https://www.linkedin.com/in/alex-ginovyan-0714a4247/',
  github: 'https://github.com/webobscure',
  // ...
};
```

Пустая строка = контакт не показывается. Имя и роль подставляются во все места
разметки, помеченные `data-config`, поэтому в `index.html` их править не нужно.

### Проекты

`src/js/projects-data.js` — массив `projects`. Карточки строятся из него,
дублировать HTML не нужно. Поля одного проекта:

| Поле | Назначение |
| --- | --- |
| `title`, `summary` | заголовок и одно предложение для свёрнутой карточки |
| `category` | ключ фильтра из `projectCategories` |
| `problem` | какую задачу решает проект |
| `features` | ключевые возможности (список) |
| `work` | что сделано технически (список) |
| `stack` | стек |
| `repo`, `links` | ссылка на репозиторий и дополнительные ссылки |
| `repoNote` | текст вместо ссылки, если репозиторий закрытый |
| `ghRepo` | `owner/name` для подтягивания языка, звёзд и даты через GitHub API |
| `image`, `imageKind`, `imageAlt` | изображение; `screenshot` — реальный снимок, `mockup` — стилизованный макет |
| `accent` | `violet` / `teal` / `blue` — цвет подсветки карточки |

Категории фильтра задаются в том же файле массивом `projectCategories`.
Фильтр показывается автоматически, только если категорий больше одной.

### Тексты «Обо мне», «Навыки», «Подход»

Это статические секции в `index.html` — правятся прямо в разметке.

### Мета-теги и Open Graph

`index.html` (`<title>`, `description`, `og:*`) и поля `siteTitle` /
`siteDescription` / `siteUrl` в `src/portfolio.config.js`.
Картинка превью — `public/images/og-image.png` (1200×630).

## Three.js-сцена

Сцена фиксирована на всю страницу и меняется вместе с прокруткой:

| Прогресс | Что происходит |
| --- | --- |
| 0.00–0.15 | плотное ядро и сеть узлов на первом экране |
| 0.15–0.40 | сеть разлетается, камера отходит |
| 0.38–0.70 | облако сплющивается в плоскость, вид сверху |
| 0.55–0.88 | точки закручиваются в вихрь, палитра уходит в бирюзу |
| 0.86–1.00 | всё собирается обратно в ядро и уходит вправо, к контактам |

Оптимизация:

- количество частиц и связей зависит от ширины экрана, числа ядер и `deviceMemory`;
- `devicePixelRatio` ограничен (1.25 / 1.5 / 1.75);
- рендер останавливается, когда вкладка неактивна;
- при `prefers-reduced-motion: reduce` рисуется один статичный кадр без анимаций;
- если WebGL недоступен, canvas удаляется и показывается статичный градиентный фон;
- на экранах до 860px сцена дополнительно приглушается.

## GitHub API

Два публичных запроса (профиль и список репозиториев) с кешем на 30 минут в
`sessionStorage`. Из них берутся: число публичных репозиториев и подписчиков,
а для карточек — язык, звёзды и дата последнего пуша. При ошибке, оффлайне или
исчерпанном лимите блоки просто не показываются — страница работает как обычно.
Отключается флагом `enableGithubApi: false` в конфиге.

## Доступность и совместимость

- Ширина от 320px до широких экранов, без горизонтальной прокрутки.
- Семантические секции, `skip-link`, заметные `:focus-visible`, работа с клавиатуры.
- `prefers-reduced-motion` отключает появления, кастомный курсор, магнитные кнопки
  и анимацию сцены.
- Кастомный курсор включается только на устройствах с мышью.
- Изображения `loading="lazy"` с содержательными `alt` и запасным блоком, если
  файл не загрузился.
- Проверено в Chromium-браузерах; используются только стандартные API
  (`IntersectionObserver`, `matchMedia`, `clipboard` с запасным путём через
  `execCommand`).

## Публикация

### GitHub Pages

`vite.config.js` уже собирает с `base: './'`, поэтому проект работает и на
`user.github.io/repo/`.

```bash
npm run build
npx gh-pages -d dist
```

Либо через Actions: собрать `npm ci && npm run build` и опубликовать папку `dist`
экшеном `actions/deploy-pages`. В настройках репозитория включите
**Settings → Pages → Build and deployment → GitHub Actions**.

### Vercel

```bash
npx vercel --prod
```

Framework preset: **Vite**. Build command `npm run build`, output directory `dist`.

### Netlify

```bash
npx netlify deploy --prod --dir=dist
```

Или подключить репозиторий: build command `npm run build`, publish directory `dist`.

После публикации замените `siteUrl` в `src/portfolio.config.js` и `og:url` /
`canonical` в `index.html` на реальный адрес.

## Что стоит заполнить или заменить вручную

- Фамилию в `name`, если нужен полный вариант имени.
- Реальный адрес сайта в `siteUrl`, `og:url` и `<link rel="canonical">`.
- Скриншоты проектов, у которых сейчас стилизованные макеты
  (`mockup-*.svg`): StockDivs, PRODUCTS, Allegro Automatization,
  Shopify Restock Notifications.
- Демо-ссылку StockDivs: текущий адрес на Vercel закрыт защитой деплоя и
  открывает форму входа Vercel, поэтому в карточке её нет.
# portfolio-dev
