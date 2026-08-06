/**
 * main.js — точка входа: конфигурация, контакты, сцена, навигация, анимации, проекты.
 */

import './styles/main.css';
import './styles/components.css';
import './styles/responsive.css';

import { portfolioConfig } from './portfolio.config.js';
import { initNavigation } from './js/navigation.js';
import { initAnimations } from './js/animations.js';
import { initProjects, enrichWithGithub } from './js/projects.js';
import { loadGithubData } from './js/github.js';

/* ------------------------------------------------------------------ */
/* Конфигурация                                                        */
/* ------------------------------------------------------------------ */

function applyConfig() {
  document.querySelectorAll('[data-config]').forEach((node) => {
    const key = node.dataset.config;
    const value = portfolioConfig[key];
    if (value) node.textContent = value;
  });

  document.querySelectorAll('[data-config-href]').forEach((node) => {
    const key = node.dataset.configHref;
    const value = portfolioConfig[key];
    if (value) node.setAttribute('href', value);
    else node.remove();
  });

  // Заголовок и мета обновляем, если имя/роль поменяли в конфиге
  if (portfolioConfig.siteTitle) document.title = portfolioConfig.siteTitle;

  const description = document.querySelector('meta[name="description"]');
  if (description && portfolioConfig.siteDescription) {
    description.setAttribute('content', portfolioConfig.siteDescription);
  }
}

/* ------------------------------------------------------------------ */
/* Контакты                                                            */
/* ------------------------------------------------------------------ */

function contactItems() {
  const items = [];

  if (portfolioConfig.email) {
    items.push({
      label: 'Email',
      value: portfolioConfig.email,
      href: `mailto:${portfolioConfig.email}`,
      copy: portfolioConfig.email
    });
  }

  if (portfolioConfig.telegram) {
    const handle = portfolioConfig.telegram.replace(/^https?:\/\/(t\.me|telegram\.me)\//, '@');
    items.push({
      label: 'Telegram',
      value: handle,
      href: portfolioConfig.telegram.startsWith('http')
        ? portfolioConfig.telegram
        : `https://t.me/${portfolioConfig.telegram.replace(/^@/, '')}`
    });
  }

  if (portfolioConfig.linkedin) {
    items.push({ label: 'LinkedIn', value: 'Профиль LinkedIn', href: portfolioConfig.linkedin });
  }

  if (portfolioConfig.github) {
    items.push({
      label: 'GitHub',
      value: portfolioConfig.github.replace(/^https?:\/\//, ''),
      href: portfolioConfig.github
    });
  }

  return items;
}

function renderContacts() {
  const list = document.querySelector('[data-contacts]');
  if (!list) return;

  const items = contactItems();

  list.innerHTML = items
    .map((item) => {
      const external = item.href.startsWith('http');
      const copyButton = item.copy
        ? `<button class="contact__copy" type="button" data-copy="${item.copy}">Скопировать</button>`
        : '';

      return `
        <li class="contact__item">
          <span class="contact__item-label">${item.label}</span>
          <a
            class="contact__item-value"
            href="${item.href}"
            ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}
          >${item.value}</a>
          ${copyButton}
        </li>
      `;
    })
    .join('');

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;

    const text = button.dataset.copy;
    const done = () => {
      const original = button.textContent;
      button.textContent = 'Скопировано';
      button.classList.add('is-done');
      setTimeout(() => {
        button.textContent = original;
        button.classList.remove('is-done');
      }, 1800);
    };

    try {
      await navigator.clipboard.writeText(text);
      done();
    } catch {
      // запасной путь для браузеров без Clipboard API или без https
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      try {
        document.execCommand('copy');
        done();
      } catch {
        button.textContent = 'Скопируйте вручную';
      }
      field.remove();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Сцена                                                               */
/* ------------------------------------------------------------------ */

/** Three.js грузится отдельным чанком — первый рендер страницы его не ждёт. */
async function bootScene() {
  const canvas = document.querySelector('[data-three-canvas]');
  const sceneEl = document.querySelector('[data-scene]');
  if (!canvas || !sceneEl) return;

  const fallback = () => {
    sceneEl.classList.add('is-fallback');
    canvas.remove();
  };

  // Быстрая проверка WebGL до загрузки библиотеки
  const probe = document.createElement('canvas');
  const supported = Boolean(
    window.WebGLRenderingContext &&
      (probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl'))
  );

  if (!supported) {
    fallback();
    return;
  }

  try {
    const { createHeroScene } = await import('./js/three-scene.js');
    if (!createHeroScene(canvas)) fallback();
  } catch (error) {
    console.warn('[scene] сцена не запустилась:', error);
    fallback();
  }
}

/* ------------------------------------------------------------------ */
/* GitHub                                                              */
/* ------------------------------------------------------------------ */

/** Заполняет блок «Профиль» и счётчик в первом экране. */
function renderProfileNumbers(profile) {
  if (!profile) return;

  const heroRepos = document.querySelector('[data-gh-repos]');
  const heroReposValue = document.querySelector('[data-gh-repos-value]');
  if (heroRepos && heroReposValue && Number.isFinite(profile.publicRepos)) {
    heroReposValue.textContent = String(profile.publicRepos);
    heroRepos.hidden = false;
  }

  const statMap = {
    public_repos: profile.publicRepos,
    followers: profile.followers
  };

  document.querySelectorAll('[data-gh-stat]').forEach((node) => {
    const value = statMap[node.dataset.ghStat];
    if (!Number.isFinite(value)) return;
    const target = node.querySelector('[data-gh-value]');
    if (target) target.textContent = String(value);
    node.hidden = false;
  });
}

async function bootGithub() {
  // Сначала показываем значения из конфига — они видны даже без сети
  renderProfileNumbers(portfolioConfig.githubFallback);

  if (!portfolioConfig.enableGithubApi) return;

  // Затем, если API доступен, заменяем их актуальными
  const data = await loadGithubData(portfolioConfig.githubUser);
  if (!data) return;

  enrichWithGithub(data);
  renderProfileNumbers(data.profile);
}

/* ------------------------------------------------------------------ */
/* Старт                                                               */
/* ------------------------------------------------------------------ */

function boot() {
  document.documentElement.classList.add('js-ready');

  applyConfig();
  renderContacts();
  initProjects();
  initNavigation();
  initAnimations();
  bootScene();
  bootGithub();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
