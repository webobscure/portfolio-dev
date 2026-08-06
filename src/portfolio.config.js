/**
 * Единственное место, где меняются личные данные.
 * Пустая строка = блок/кнопка не отображается на сайте.
 */
export const portfolioConfig = {
  name: 'Alexandr',
  // Если хочется указать фамилию — просто впишите её сюда: "Alexandr Ivanov".
  role: 'Web & Desktop Developer',
  tagline: 'Интерфейсы, автоматизации и локальные desktop-приложения',
  location: 'Berlin',

  // ——— Контакты ———
  // Не заполнено = кнопка скрыта. Заполняйте только реальные значения.
  email: 'sparkygino@gmail.com',
  telegram: 'https://t.me/webobscure',
  linkedin: 'https://www.linkedin.com/in/alex-ginovyan-0714a4247/',
  github: 'https://github.com/webobscure',

  // ——— Технические настройки ———
  githubUser: 'webobscure',
  // Живая подгрузка метаданных репозиториев через публичный GitHub API.
  enableGithubApi: true,
  // Значения по умолчанию для блока «Профиль». Показываются сразу, а если
  // GitHub API ответит — заменяются актуальными. Так цифры видны всегда:
  // публичный API даёт 60 запросов в час на IP, и лимит легко исчерпать.
  githubFallback: {
    publicRepos: 83,
    followers: 19
  },

  // Метатеги / Open Graph
  siteUrl: 'https://webobscure.github.io/',
  siteTitle: 'Alexandr — Web & Desktop Developer',
  siteDescription:
    'Портфолио разработчика: локальное desktop-приложение на Electron, мультиязычные веб-сервисы, автоматизация каталогов и интеграции с внешними API.'
};

export default portfolioConfig;
