'use strict';

const host = 'bezymnie.gomc.fun';
const root = document.documentElement;
const byId = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = matchMedia('(prefers-color-scheme: light)');
const themeButton = byId('theme');
let userTheme;
try { userTheme = localStorage.getItem('bm-theme'); } catch (_) { /* Storage can be blocked. */ }

function applyTheme() {
  const theme = userTheme === 'light' || userTheme === 'dark' ? userTheme : systemTheme.matches ? 'light' : 'dark';
  root.dataset.theme = theme;
  themeButton.setAttribute('aria-label', `Включить ${theme === 'dark' ? 'светлую' : 'тёмную'} тему`);
}
applyTheme();
systemTheme.addEventListener('change', applyTheme);
themeButton.addEventListener('click', () => {
  userTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  try { localStorage.setItem('bm-theme', userTheme); } catch (_) { /* Keep the in-page choice. */ }
});

const menu = byId('navigation');
const menuButton = byId('menu-toggle');
const mobileMenu = matchMedia('(max-width: 850px)');
const navLinks = [...menu.querySelectorAll('a')];
function setMenu(open) {
  menu.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
function highlightLink() {
  const hash = location.hash || '#glavnaya';
  for (const link of navLinks) {
    if (link.hash === hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
mobileMenu.addEventListener('change', () => setMenu(false));
menu.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link) return;
  if (mobileMenu.matches) {
    const section = document.querySelector(link.hash);
    section.setAttribute('tabindex', '-1');
    section.focus({ preventScroll: true });
  }
  setMenu(false);
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.site-header')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
  }
});
window.addEventListener('hashchange', highlightLink);
highlightLink();

const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !active;
  }
}
for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(tab);
    const targets = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = tabs[targets[event.key]];
    selectTab(next);
    next.focus();
  });
}

const toast = byId('toast');
let toastTimer;
function notify(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    toast.textContent = '';
  }, 2800);
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    const active = document.activeElement;
    const fallback = document.createElement('textarea');
    fallback.value = text;
    fallback.readOnly = true;
    fallback.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(fallback);
    fallback.select();
    fallback.setSelectionRange(0, text.length);
    try { return document.execCommand('copy'); } catch (_) { return false; }
    finally {
      fallback.remove();
      active?.focus({ preventScroll: true });
    }
  }
}
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const text = button.dataset.copy;
    notify(await copyText(text) ? `Скопировано! ${text}` : `Скопируй вручную: ${text}`);
  });
}

const status = byId('server-status');
async function queryStatus(address) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(`https://api.mcsrvstat.us/3/${address}`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    return typeof data.online === 'boolean' ? data : null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
async function updateStatus() {
  const initial = await queryStatus(host);
  const data = initial?.online ? initial : await queryStatus(`${host}:25876`);
  const state = data?.online === true ? 'online' : data?.online === false ? 'offline' : 'unknown';
  const labels = { online: 'Сервер работает', offline: 'Сервер офлайн', unknown: 'Статус недоступен' };
  const count = data?.players?.online;
  const value = state === 'offline' ? '0' : Number.isInteger(count) && count >= 0 ? String(count) : '—';
  status.dataset.state = state;
  if (byId('server-state').textContent !== labels[state]) byId('server-state').textContent = labels[state];
  if (byId('server-count').textContent !== value) byId('server-count').textContent = value;
}
updateStatus();
setInterval(updateStatus, 60000);

const purchase = byId('purchase');
const orderForm = byId('order-form');
const prefixFields = byId('prefix-fields');
const nickname = byId('nickname');
const prefixText = byId('prefix-text');
let order;
const preview = byId('preview');
let purchaseTrigger;
let previewTrigger;
for (const dialog of [purchase, preview]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  let pressedBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (pressedBackdrop && event.target === dialog) dialog.close();
    pressedBackdrop = false;
  });
}
purchase.addEventListener('close', () => {
  purchaseTrigger?.focus({ preventScroll: true });
  purchaseTrigger = null;
});
preview.addEventListener('close', () => {
  animation?.cancel();
  animation = null;
  previewTrigger?.focus({ preventScroll: true });
  previewTrigger = null;
});
for (const button of document.querySelectorAll('[data-buy]')) {
  button.addEventListener('click', () => {
    order = {
      title: button.closest('article').querySelector('h3').textContent,
      price: button.dataset.price,
      isPrefix: button.hasAttribute('data-prefix'),
    };
    orderForm.reset();
    nickname.setCustomValidity('');
    prefixText.setCustomValidity('');
    byId('product-name').textContent = order.title;
    byId('product-price').textContent = `${order.price} ₽`;
    prefixFields.hidden = prefixFields.disabled = !order.isPrefix;
    purchaseTrigger = button;
    purchase.showModal();
  });
}
nickname.addEventListener('invalid', () => nickname.setCustomValidity('Введи 3–16 символов: латиница, цифры и подчёркивание.'));
nickname.addEventListener('input', () => nickname.setCustomValidity(''));
prefixText.addEventListener('input', () => prefixText.setCustomValidity(''));
orderForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const prefix = prefixText.value.trim();
  if (order.isPrefix && !prefix) {
    prefixText.setCustomValidity('Введи текст префикса.');
    prefixText.reportValidity();
    return;
  }
  const lines = [
    `Привет! Хочу купить на сервере «Безумные Майнкрафтеры» (${host}):`,
    `Товар: ${order.title}`,
    `Сумма: ${order.price} ₽`,
    `Мой ник в игре: ${nickname.value}`,
  ];
  if (order.isPrefix) lines.push(`Текст префикса: ${prefix}`, `Цвет префикса: ${byId('prefix-color').value}`);
  const url = `https://t.me/xtixxo?text=${encodeURIComponent(lines.join('\n'))}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  purchase.close();
});

const reel = preview.querySelector('.reel');
const track = preview.querySelector('.reel-track');
const spin = byId('spin');
const result = byId('preview-result');
let prizes = [];
let animation;
function renderReel(items) {
  const icons = ['gem', 'chest', 'block', 'sword'];
  track.replaceChildren(...items.map((title, index) => {
    const tile = document.createElement('div');
    tile.className = 'reel-item';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', `#icon-${icons[index % icons.length]}`);
    svg.append(use);
    tile.append(svg, title);
    return tile;
  }));
}
for (const button of document.querySelectorAll('[data-preview]')) {
  button.addEventListener('click', () => {
    const card = button.closest('article');
    prizes = [...card.querySelectorAll('.prizes b')].map((item) => item.textContent);
    byId('preview-title').textContent = card.querySelector('h3').textContent;
    track.style.transform = 'none';
    renderReel(prizes);
    result.textContent = '';
    spin.disabled = false;
    previewTrigger = button;
    preview.showModal();
  });
}
spin.addEventListener('click', async () => {
  const items = Array.from({ length: 32 }, (_, index) => prizes[index % prizes.length]);
  const stopIndex = 21 + Math.floor(Math.random() * prizes.length);
  renderReel(items);
  const chosen = track.children[stopIndex];
  const offset = chosen.offsetLeft + chosen.offsetWidth / 2 - reel.clientWidth / 2;
  const target = `translateX(${-offset}px)`;
  if (reducedMotion.matches || !track.animate) {
    track.style.transform = target;
    result.textContent = `В превью выпало: ${items[stopIndex]}`;
    spin.disabled = false;
    return;
  }
  spin.disabled = true;
  result.textContent = 'Лента крутится…';
  animation = track.animate([{ transform: 'translateX(0)' }, { transform: target }], {
    duration: 2350, easing: 'cubic-bezier(.13,.65,.15,1)',
  });
  try { await animation.finished; } catch (_) { return; }
  track.style.transform = target;
  animation = null;
  result.textContent = `В превью выпало: ${items[stopIndex]}`;
  spin.disabled = false;
});
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) animation?.finish(); });

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      if (!reducedMotion.matches && target.getBoundingClientRect().top > 0) target.classList.add('visible');
      observer.unobserve(target);
    }
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal, .case-card .case-body').forEach((element) => {
    element.classList.add('reveal');
    observer.observe(element);
  });
}

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
function trackPointer(element, move, properties) {
  const clear = () => properties.forEach((property) => element.style.removeProperty(property));
  element.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reducedMotion.matches || event.pointerType === 'touch') return;
    const bounds = element.getBoundingClientRect();
    move((event.clientX - bounds.left) / bounds.width - .5, (event.clientY - bounds.top) / bounds.height - .5);
  });
  element.addEventListener('pointerleave', clear);
  reducedMotion.addEventListener('change', clear);
  finePointer.addEventListener('change', clear);
}
const world = document.querySelector('.world');
if (world.dataset.screenshot) {
  const screenshot = world.querySelector('.world-screenshot');
  screenshot.addEventListener('load', () => { screenshot.hidden = false; }, { once: true });
  screenshot.src = world.dataset.screenshot;
}
trackPointer(world, (x, y) => {
  world.style.setProperty('--parallax-x', `${x * 16}px`);
  world.style.setProperty('--parallax-y', `${y * 16}px`);
}, ['--parallax-x', '--parallax-y']);
for (const card of document.querySelectorAll('.case-card')) {
  trackPointer(card, (x, y) => {
    card.style.setProperty('--tilt-x', `${-y * 10}deg`);
    card.style.setProperty('--tilt-y', `${x * 10}deg`);
  }, ['--tilt-x', '--tilt-y']);
}
