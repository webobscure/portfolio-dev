/**
 * github.js — точечное использование публичного GitHub API.
 *
 * Берём ровно два запроса: профиль и список репозиториев. Из них показываем
 * то, что действительно полезно: живая дата последнего обновления проекта,
 * основной язык и число звёзд. Любая ошибка (лимит, оффлайн, 404) не ломает
 * страницу — блоки просто не появляются.
 */

const CACHE_KEY = 'portfolio:github:v1';
const CACHE_TTL = 30 * 60 * 1000; // 30 минут

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.at > CACHE_TTL) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* приватный режим — просто работаем без кеша */
  }
}

async function getJson(url, signal) {
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/vnd.github+json' }
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  return response.json();
}

/**
 * @param {string} user
 * @returns {Promise<{profile: object, repos: Record<string, object>} | null>}
 */
export async function loadGithubData(user) {
  if (!user) return null;

  const cached = readCache();
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const [profile, repoList] = await Promise.all([
      getJson(`https://api.github.com/users/${user}`, controller.signal),
      getJson(`https://api.github.com/users/${user}/repos?per_page=100&sort=updated`, controller.signal)
    ]);

    const repos = {};
    (Array.isArray(repoList) ? repoList : []).forEach((repo) => {
      repos[String(repo.full_name).toLowerCase()] = {
        stars: repo.stargazers_count,
        language: repo.language,
        updatedAt: repo.pushed_at || repo.updated_at,
        homepage: repo.homepage
      };
    });

    const data = {
      profile: {
        publicRepos: profile.public_repos,
        followers: profile.followers,
        htmlUrl: profile.html_url
      },
      repos
    };

    writeCache(data);
    return data;
  } catch (error) {
    console.info('[github] данные не загружены:', error.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** «обновлён 3 месяца назад» — короткая человекочитаемая форма. */
export function formatUpdated(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const months = Math.round((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 30.4));
  if (months < 1) return 'обновлён в этом месяце';
  if (months < 12) return `обновлён ${months} мес. назад`;

  const years = Math.floor(months / 12);
  return `обновлён ${years} ${years === 1 ? 'год' : 'г.'} назад`;
}

export default loadGithubData;
