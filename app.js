'use strict';
/* ClipBox — клиент. Без сборки и зависимостей. Весь пользовательский текст вставляется через textContent. */

// ───────────── утилиты ─────────────
const ICONS = {
  heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  comment: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z',
  volOn: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z',
  volOff: 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  more: 'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  play: 'M8 5v14l11-7z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17a5 5 0 110-10 5 5 0 010 10zm0-8a3 3 0 100 6 3 3 0 000-6z',
};
const icon = (name) => {
  const s = document.createElement('span');
  s.className = 'ico';
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
  return s;
};
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const $ = (s, el = document) => el.querySelector(s);
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n));
function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'только что';
  if (s < 3600) return Math.floor(s / 60) + ' мин';
  if (s < 86400) return Math.floor(s / 3600) + ' ч';
  return Math.floor(s / 86400) + ' дн';
}
function colorOf(name) {
  let x = 0; for (const c of name) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return `linear-gradient(135deg,hsl(${x % 360} 70% 55%),hsl(${(x * 7) % 360} 70% 45%))`;
}
const avatar = (name, size) => h('div', { class: 'avatar', style: `background:${colorOf(name)};${size ? `width:${size}px;height:${size}px` : ''}` }, name[0] || '?');
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}
async function api(path, body, method) {
  const opt = { method: method || (body === undefined ? 'GET' : 'POST'), credentials: 'same-origin' };
  if (body !== undefined) { opt.headers = { 'Content-Type': 'application/json' }; opt.body = JSON.stringify(body); }
  const r = await fetch(path, opt);
  let data = {};
  try { data = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(data.error || 'Ошибка сети'); e.status = r.status; throw e; }
  return data;
}

// ───────────── состояние ─────────────
const S = { me: null, muted: true, tab: 'foryou' };
let feedRef = null; // активная лента (для очистки)

async function refreshMe() {
  try { S.me = (await api('/api/me')).user; } catch { S.me = null; }
}
function needAuth() {
  if (S.me) return true;
  openAuth();
  return false;
}

// ───────────── шторки ─────────────
function openSheet(title, bodyNodes, { mid = false, footer } = {}) {
  const layer = $('#layer');
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const back = h('div', { class: 'backdrop' + (mid ? ' mid' : ''), onclick: (e) => { if (e.target === back) close(); } },
    h('div', { class: 'sheet', role: 'dialog' },
      h('div', { class: 'sheet-h' }, h('span', null, title), h('button', { onclick: close, 'aria-label': 'Закрыть' }, icon('close'))),
      h('div', { class: 'sheet-b' }, bodyNodes),
      footer || null));
  document.addEventListener('keydown', onKey);
  layer.append(back);
  return { close, el: back };
}

// ───────────── авторизация ─────────────
function openAuth(mode = 'login') {
  let m = mode;
  const body = h('div', { class: 'sheet-b', style: 'padding:0;gap:12px' });
  const sheet = openSheet('Аккаунт', body, { mid: true });
  const holder = sheet.el.querySelector('.sheet-b');
  function render() {
    holder.replaceChildren();
    const err = h('div', { class: 'err' });
    const user = h('input', { class: 'field', placeholder: 'Логин', autocomplete: 'username', autocapitalize: 'none', maxlength: 20 });
    const pass = h('input', { class: 'field', type: 'password', placeholder: m === 'recover' ? 'Новый пароль (от 8 символов)' : 'Пароль', autocomplete: m === 'login' ? 'current-password' : 'new-password' });
    const key = h('input', { class: 'field', placeholder: 'Ключ восстановления XXXXX-XXXXX-XXXXX-XXXXX', autocapitalize: 'characters' });
    const go = h('button', { class: 'btn-primary' }, m === 'login' ? 'Войти' : m === 'register' ? 'Создать аккаунт' : 'Сменить пароль');
    const tabs = h('div', { class: 'tabs' },
      ['login', 'register'].map((k) => h('button', { class: m === k ? 'on' : '', onclick: () => { m = k; render(); } }, k === 'login' ? 'Вход' : 'Регистрация')));
    const submit = async () => {
      err.textContent = ''; go.disabled = true;
      try {
        let r;
        if (m === 'login') r = await api('/api/login', { username: user.value.trim(), password: pass.value });
        else if (m === 'register') r = await api('/api/register', { username: user.value.trim(), password: pass.value });
        else r = await api('/api/recover', { username: user.value.trim(), recoveryKey: key.value, newPassword: pass.value });
        S.me = r.user;
        if (r.recoveryKey) showRecoveryKey(r.recoveryKey, m === 'recover');
        else { sheet.close(); toast('С возвращением, @' + S.me.username); route(true); }
      } catch (e) { err.textContent = e.message; go.disabled = false; }
    };
    go.onclick = submit;
    for (const i of [user, pass, key]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    holder.append(
      m !== 'recover' ? tabs : h('div', { class: 'small muted' }, 'Введите логин и ключ восстановления, который вы сохранили при регистрации.'),
      user, m === 'recover' ? key : null, pass, err, go,
      m === 'register' ? h('div', { class: 'small muted' }, 'Почта и телефон не нужны. После регистрации вы получите ключ восстановления — сохраните его.') : null,
      m === 'login' ? h('button', { class: 'small muted', onclick: () => { m = 'recover'; render(); } }, 'Забыли пароль? Восстановить по ключу') : null,
      m === 'recover' ? h('button', { class: 'small muted', onclick: () => { m = 'login'; render(); } }, '← Назад ко входу') : null);
    setTimeout(() => user.focus(), 50);
  }
  function showRecoveryKey(k, rotated) {
    holder.replaceChildren();
    const ok = h('input', { type: 'checkbox' });
    const done = h('button', { class: 'btn-primary', disabled: true, onclick: () => { sheet.close(); toast('Готово!'); route(true); } }, 'Продолжить');
    ok.onchange = () => { done.disabled = !ok.checked; };
    holder.append(
      h('b', null, rotated ? 'Пароль изменён. Вот ваш НОВЫЙ ключ' : 'Ваш ключ восстановления'),
      h('div', { class: 'keybox' }, k),
      h('div', { class: 'small muted' }, 'У нас нет вашей почты или телефона, поэтому это единственный способ вернуть доступ, если забудете пароль. Мы храним только его хэш и не сможем показать ключ ещё раз.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn-ghost', onclick: async () => { try { await navigator.clipboard.writeText(k); toast('Ключ скопирован'); } catch { toast('Выделите и скопируйте вручную'); } } }, 'Копировать'),
        h('button', { class: 'btn-ghost', onclick: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([`ClipBox — ключ восстановления\nЛогин: ${S.me.username}\nКлюч: ${k}\n`], { type: 'text/plain' })), download: 'clipbox-recovery-key.txt' });
          a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        } }, 'Скачать')),
      h('label', { class: 'check' }, ok, h('span', null, 'Я сохранил ключ в надёжном месте')),
      done);
  }
  render();
}

// ───────────── лента ─────────────
function createFeed({ loader, items, start = 0, empty, onClose }) {
  const el = h('div', { class: 'feed' });
  const slides = [];
  let active = -1, loading = false, finished = !loader, seen = [];
  const sent = new Set();

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.intersectionRatio >= 0.6) activate(e.target._s.idx);
  }, { root: el, threshold: [0.6] });
  const lazy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target._s.video;
      if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.dataset.src; }
      else if (v.getAttribute('src')) { v.pause(); v.removeAttribute('src'); v.load(); }
    }
  }, { root: el, rootMargin: '120% 0px' });

  function flush(s) {
    if (!s || !s.started) return;
    if (s.last != null) { s.acc += performance.now() - s.last; s.last = null; }
    const ms = Math.round(s.acc);
    s.acc = 0; s.started = false;
    fetch('/api/event', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: s.v.id, watchMs: ms, durationMs: Math.round((s.video.duration || 0) * 1000) }) }).catch(() => {});
  }
  function activate(i) {
    if (i === active) return;
    const prev = slides[active];
    if (prev) { prev.video.pause(); prev.el.classList.remove('paused'); flush(prev); }
    active = i;
    const s = slides[i];
    s.started = true; s.acc = 0; s.last = null;
    s.video.muted = S.muted;
    if (!s.video.getAttribute('src')) s.video.src = s.video.dataset.src;
    s.video.currentTime = 0;
    s.video.play().catch(() => {
      // iOS/Safari не даёт автозапуск со звуком без жеста: откатываемся на беззвучный режим и просим включить звук
      if (!s.video.muted) { setMuted(true); showSoundHint(); }
      s.video.play().catch(() => {});
    });
    if (loader && i >= slides.length - 3) more();
  }

  function makeSlide(v, idx) {
    const video = h('video', { playsinline: true, loop: true, preload: 'metadata', 'data-src': v.url });
    video.muted = S.muted;
    const bar = h('div', { class: 'progress' });
    const s = { v, idx, video, acc: 0, last: null, started: false };
    video.addEventListener('playing', () => { if (s.last == null) s.last = performance.now(); });
    video.addEventListener('pause', () => { if (s.last != null) { s.acc += performance.now() - s.last; s.last = null; } });
    video.addEventListener('waiting', () => { if (s.last != null) { s.acc += performance.now() - s.last; s.last = null; } });
    video.addEventListener('loadedmetadata', () => { video.classList.toggle('contain', video.videoWidth > video.videoHeight * 1.05); });
    video.addEventListener('timeupdate', () => { if (video.duration) bar.style.width = (video.currentTime / video.duration * 100) + '%'; });

    // тап — пауза, двойной тап — лайк
    const surface = h('div', { style: 'position:absolute;inset:0' });
    let lastTap = 0, tapTimer = null;
    surface.addEventListener('click', (e) => {
      const now = Date.now();
      if (now - lastTap < 300) {
        clearTimeout(tapTimer); lastTap = 0;
        const r = surface.getBoundingClientRect();
        burst(e.clientX - r.left, e.clientY - r.top);
        if (!v.liked) toggleLike();
      } else {
        lastTap = now;
        tapTimer = setTimeout(() => {
          if (video.paused) { video.play().catch(() => {}); s.el.classList.remove('paused'); }
          else { video.pause(); s.el.classList.add('paused'); }
        }, 260);
      }
    });
    function burst(x, y) {
      const b = h('div', { class: 'heart-burst', style: `left:${x}px;top:${y}px` });
      b.append(icon('heart').firstChild); s.el.append(b); setTimeout(() => b.remove(), 800);
    }

    const likeCount = h('span', null, fmt(v.likes));
    const likeBtn = h('button', { class: 'btn' + (v.liked ? ' liked' : ''), 'aria-label': 'Нравится', onclick: () => toggleLike() }, icon('heart'), likeCount);
    async function toggleLike() {
      if (!needAuth()) return;
      const want = !v.liked;
      v.liked = want; v.likes += want ? 1 : -1;
      likeBtn.classList.toggle('liked', want); likeCount.textContent = fmt(v.likes);
      try { const r = await api(`/api/video/${v.id}/like`, { on: want }); v.likes = r.likes; likeCount.textContent = fmt(r.likes); }
      catch (e) { v.liked = !want; v.likes += want ? -1 : 1; likeBtn.classList.toggle('liked', !want); likeCount.textContent = fmt(v.likes); toast(e.message); }
    }
    const comCount = h('span', null, fmt(v.comments));
    const comBtn = h('button', { class: 'btn', 'aria-label': 'Комментарии', onclick: () => openComments(v, (n) => { comCount.textContent = fmt(n); }) }, icon('comment'), comCount);
    const shareBtn = h('button', { class: 'btn', 'aria-label': 'Поделиться', onclick: async () => {
      const link = `${location.origin}/#/v/${v.id}`;
      try { if (navigator.share) await navigator.share({ title: 'ClipBox', url: link }); else { await navigator.clipboard.writeText(link); toast('Ссылка скопирована'); } } catch {}
    } }, icon('share'), h('span', null, 'Ссылка'));
    const volIcon = () => icon(S.muted ? 'volOff' : 'volOn');
    const volBtn = h('button', { class: 'btn', 'aria-label': 'Звук', onclick: () => setMuted(!S.muted) }, volIcon(), h('span', null, 'Звук'));
    const moreBtn = h('button', { class: 'btn', 'aria-label': 'Ещё', onclick: () => videoMenu(v, s) }, icon('more'));

    const av = h('div', { class: 'avwrap' }, h('button', { onclick: () => goUser(v.author.username), 'aria-label': 'Профиль автора' }, avatar(v.author.username)));
    if (!v.author.isMe && !v.author.isFollowing && v.author.id) {
      av.append(h('button', { class: 'follow', 'aria-label': 'Подписаться', onclick: async (e) => {
        e.stopPropagation(); if (!needAuth()) return;
        try { await api(`/api/user/${v.author.username}/follow`, { on: true }); v.author.isFollowing = true; e.currentTarget.remove(); toast('Вы подписались на @' + v.author.username); } catch (er) { toast(er.message); }
      } }, icon('add')));
    }

    const cap = h('div', { class: 'cap' });
    for (const part of v.caption.split(/(#[\p{L}\p{N}_]{2,30})/gu)) {
      if (/^#[\p{L}\p{N}_]{2,30}$/u.test(part)) cap.append(h('span', { class: 'tag', onclick: () => { location.hash = '#/tag/' + encodeURIComponent(part.slice(1).toLowerCase()); } }, part));
      else cap.append(document.createTextNode(part));
    }
    s.el = h('section', { class: 'slide' },
      video, h('div', { class: 'shade' }), surface,
      h('div', { class: 'pausebadge' }, icon('play')),
      h('div', { class: 'info' }, h('div', { class: 'who', onclick: () => goUser(v.author.username) }, '@' + v.author.username), cap),
      h('div', { class: 'rail' }, av, likeBtn, comBtn, shareBtn, volBtn, moreBtn),
      bar);
    s.volBtn = volBtn;
    s.refreshVol = () => { volBtn.firstChild.replaceWith(volIcon()); };
    s.el._s = s;
    return s;
  }

  function showSoundHint() {
    if (!el.parentElement || el.parentElement.querySelector('.hint-sound')) return;
    const hint = h('div', { class: 'hint-sound', onclick: () => setMuted(false) }, '🔊 Нажмите, чтобы включить звук');
    el.parentElement.append(hint);
    setTimeout(() => hint.remove(), 6000);
  }
  function setMuted(m) {
    S.muted = m;
    for (const s of slides) { s.video.muted = m; s.refreshVol(); }
    const hint = $('.hint-sound'); if (hint) hint.remove();
  }

  function append(list) {
    for (const v of list) {
      if (sent.has(v.id) && loader) { /* допускаем повтор при зацикливании */ }
      const s = makeSlide(v, slides.length);
      slides.push(s); el.append(s.el); io.observe(s.el); lazy.observe(s.el);
      sent.add(v.id);
    }
  }
  async function more() {
    if (loading || finished || !loader) return;
    loading = true;
    try {
      let list = await loader(seen);
      if (!list.length && seen.length && active >= slides.length - 1) { seen = []; list = await loader(seen); }
      seen.push(...list.map((v) => v.id));
      if (!list.length && slides.length === 0) { finished = true; }
      append(list);
    } catch (e) { toast(e.message); }
    loading = false;
    if (!slides.length) showEmpty();
  }
  function showEmpty() {
    if (el.querySelector('.empty')) return;
    el.style.overflow = 'hidden'; el.append(empty || h('div', { class: 'empty' }, 'Пока здесь пусто'));
  }

  return {
    el,
    async init() {
      if (items) { append(items); finished = true; requestAnimationFrame(() => { el.scrollTop = start * el.clientHeight; if (start === 0) activate(0); }); }
      else { el.append(h('div', { class: 'empty', id: 'loading' }, h('div', { class: 'spinner' }))); await more(); const l = $('#loading', el); if (l) l.remove(); }
      if (S.muted && slides.length) showSoundHint();
    },
    destroy() {
      for (const s of slides) { s.video.pause(); s.video.removeAttribute('src'); s.video.load(); }
      flush(slides[active]); io.disconnect(); lazy.disconnect();
    },
    key(e) {
      const s = slides[active]; if (!s) return;
      if (e.key === 'ArrowDown') { el.scrollBy({ top: el.clientHeight, behavior: 'smooth' }); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { el.scrollBy({ top: -el.clientHeight, behavior: 'smooth' }); e.preventDefault(); }
      else if (e.key === ' ') { s.el.querySelector('div[style*="inset"]').click(); e.preventDefault(); }
      else if (e.key === 'm') setMuted(!S.muted);
    },
  };
}

function videoMenu(v, s) {
  const sh = openSheet('Видео', [
    v.author.isMe
      ? h('button', { class: 'btn-ghost btn-danger', onclick: async () => {
          if (!confirm('Удалить видео навсегда?')) return;
          try { await api(`/api/video/${v.id}/delete`, {}); sh.close(); toast('Видео удалено'); route(true); } catch (e) { toast(e.message); }
        } }, 'Удалить видео')
      : h('button', { class: 'btn-ghost', onclick: async () => {
          if (!needAuth()) return;
          try { await api(`/api/video/${v.id}/report`, {}); sh.close(); toast('Жалоба отправлена'); } catch (e) { toast(e.message); }
        } }, 'Пожаловаться'),
  ], { mid: true });
}

// ───────────── комментарии ─────────────
async function openComments(v, onCount) {
  const list = h('div', { class: 'comments' }, h('div', { class: 'spinner', style: 'margin:20px auto' }));
  const input = h('input', { class: 'field', placeholder: S.me ? 'Добавить комментарий…' : 'Войдите, чтобы комментировать', maxlength: 300 });
  const send = h('button', { class: 'btn-primary' }, 'OK');
  const form = h('div', { class: 'cform' }, input, send);
  const sh = openSheet('Комментарии', list, { footer: form });
  function row(c) {
    return h('div', { class: 'comment' }, avatar(c.username),
      h('div', null, h('div', { class: 'u' }, '@' + c.username + ' · ' + ago(c.created)), h('div', { class: 't' }, c.text)));
  }
  try {
    const { comments } = await api(`/api/video/${v.id}/comments`);
    list.replaceChildren(...(comments.length ? comments.map(row) : [h('div', { class: 'muted center' }, 'Комментариев пока нет')]));
  } catch (e) { list.textContent = e.message; }
  const post = async () => {
    if (!needAuth()) return;
    const t = input.value.trim(); if (!t) return;
    send.disabled = true;
    try {
      const r = await api(`/api/video/${v.id}/comments`, { text: t });
      if (list.querySelector('.muted')) list.replaceChildren();
      list.append(row(r.comment)); input.value = ''; v.comments = r.count; onCount(r.count);
      list.scrollTop = list.scrollHeight;
    } catch (e) { toast(e.message); }
    send.disabled = false;
  };
  send.onclick = post;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') post(); });
  input.addEventListener('focus', () => { if (!S.me) { input.blur(); sh.close(); openAuth(); } });
}

// ───────────── загрузка ─────────────
function openUpload() {
  if (!needAuth()) return;
  const file = h('input', { type: 'file', accept: 'video/mp4,video/quicktime,video/webm', style: 'display:none' });
  const pick = h('button', { class: 'btn-ghost', onclick: () => file.click() }, 'Выбрать видео');
  const prev = h('video', { class: 'preview', controls: true, playsinline: true, muted: true, style: 'display:none' });
  const cap = h('textarea', { class: 'field', placeholder: 'Подпись и #хэштеги — по ним работают рекомендации', maxlength: 300 });
  const bar = h('i'); const barWrap = h('div', { class: 'progressbar', style: 'display:none' }, bar);
  const err = h('div', { class: 'err' });
  const go = h('button', { class: 'btn-primary', disabled: true }, 'Опубликовать');
  const MAX_MB = 100;
  const sh = openSheet('Новое видео', [file, pick, prev, cap, barWrap, err, go,
    h('div', { class: 'small muted' }, `MP4 (H.264) или WebM, до ${MAX_MB} МБ. Загружая видео, вы подтверждаете, что у вас есть права на него.`)], { mid: true });
  file.onchange = () => {
    const f = file.files[0]; if (!f) return;
    err.textContent = '';
    if (f.size > MAX_MB * 1048576) { err.textContent = `Файл больше ${MAX_MB} МБ`; go.disabled = true; return; }
    prev.src = URL.createObjectURL(f); prev.style.display = 'block'; pick.textContent = f.name.slice(0, 40); go.disabled = false;
  };
  go.onclick = () => {
    const f = file.files[0]; if (!f) return;
    go.disabled = true; pick.disabled = true; barWrap.style.display = 'block'; err.textContent = '';
    const x = new XMLHttpRequest();
    x.open('POST', '/api/upload?caption=' + encodeURIComponent(cap.value.trim()));
    x.upload.onprogress = (e) => { if (e.lengthComputable) bar.style.width = (e.loaded / e.total * 100) + '%'; };
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch {}
      if (x.status === 200) { sh.close(); toast('Видео опубликовано!'); goUser(S.me.username); }
      else { err.textContent = d.error || 'Не удалось загрузить'; go.disabled = false; pick.disabled = false; }
    };
    x.onerror = () => { err.textContent = 'Ошибка сети'; go.disabled = false; pick.disabled = false; };
    x.send(f);
  };
}

// ───────────── экраны ─────────────
const view = () => $('#view');
function clearView() {
  if (feedRef) { feedRef.destroy(); feedRef = null; }
  view().replaceChildren();
}
function goUser(name) { location.hash = '#/u/' + encodeURIComponent(name); }

function viewHome() {
  clearView();
  const mk = () => {
    const empty = S.tab === 'following'
      ? h('div', { class: 'empty' }, h('b', null, 'Здесь появятся видео авторов, на которых вы подписаны'), h('span', null, S.me ? 'Подпишитесь на кого-нибудь в ленте «Для вас».' : 'Войдите и подпишитесь на авторов.'),
          S.me ? null : h('button', { class: 'btn-primary', onclick: () => openAuth() }, 'Войти'))
      : h('div', { class: 'empty' }, h('b', null, 'В ленте пока нет видео'), h('span', null, 'Станьте первым — загрузите ролик!'), h('button', { class: 'btn-primary', onclick: openUpload }, 'Загрузить видео'));
    feedRef = createFeed({ loader: async (exclude) => (await api('/api/feed', { tab: S.tab, exclude })).videos, empty });
    wrap.replaceChildren(feedRef.el);
    wrap.append(top);
    feedRef.init();
  };
  const tabBtn = (k, label) => h('button', { class: S.tab === k ? 'on' : '', onclick: () => { if (S.tab === k) return; S.tab = k; if (feedRef) { feedRef.destroy(); feedRef = null; } paintTabs(); mk(); } }, label);
  const top = h('div', { class: 'topbar' });
  const paintTabs = () => top.replaceChildren(tabBtn('following', 'Подписки'), tabBtn('foryou', 'Для вас'));
  const wrap = h('div', { style: 'position:absolute;inset:0' });
  paintTabs(); view().append(wrap); mk();
}

function videoGrid(list, label) {
  return h('div', { class: 'grid' }, list.map((v, i) =>
    h('div', { class: 'cell', onclick: () => openViewer(list, i) },
      h('video', { src: v.url + '#t=0.3', preload: 'metadata', muted: true, playsinline: true }),
      h('div', { class: 'views' }, icon('eye'), fmt(v.views)))));
}

function openViewer(list, index) {
  const v = h('div', { class: 'viewer' });
  const holder = $('#app');
  const feed = createFeed({ items: list, start: index });
  const close = () => { feed.destroy(); v.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); else feed.key(e); };
  v.append(feed.el, h('button', { class: 'close', onclick: close, 'aria-label': 'Назад' }, icon('back')));
  holder.append(v); document.addEventListener('keydown', onKey); feed.init();
}

async function viewProfile(name) {
  clearView();
  const page = h('div', { class: 'page' }, h('div', { class: 'spinner', style: 'margin:80px auto' }));
  view().append(page);
  try {
    const { user, videos } = await api('/api/user/' + encodeURIComponent(name));
    const head = h('div', { class: 'phead' }, avatar(user.username), h('h2', null, '@' + user.username),
      h('div', { class: 'stats' },
        h('div', null, h('b', null, fmt(user.following)), h('span', null, 'Подписки')),
        h('div', null, h('b', null, fmt(user.followers)), h('span', null, 'Подписчики')),
        h('div', null, h('b', null, fmt(user.likes)), h('span', null, 'Лайки'))),
      user.bio ? h('div', { class: 'bio' }, user.bio) : null);
    const btns = h('div', { class: 'pbtns' });
    if (user.isMe) {
      btns.append(
        h('button', { class: 'btn-ghost', onclick: async () => { const b = prompt('О себе (до 150 символов):', user.bio || ''); if (b === null) return; try { await api('/api/profile', { bio: b }); viewProfile(name); } catch (e) { toast(e.message); } } }, 'Изменить описание'),
        h('button', { class: 'btn-ghost', onclick: openSettings }, 'Настройки'));
    } else {
      const f = h('button', { class: user.isFollowing ? 'btn-ghost' : 'btn-primary' }, user.isFollowing ? 'Вы подписаны' : 'Подписаться');
      f.onclick = async () => {
        if (!needAuth()) return;
        try { const r = await api(`/api/user/${user.username}/follow`, { on: !user.isFollowing }); user.isFollowing = r.following; viewProfile(name); } catch (e) { toast(e.message); }
      };
      btns.append(f);
    }
    page.replaceChildren(head, btns, videos.length ? videoGrid(videos) : h('div', { class: 'muted center', style: 'margin-top:40px' }, 'Видео пока нет'));
  } catch (e) { page.replaceChildren(h('div', { class: 'empty' }, h('b', null, e.message))); }
}

function openSettings() {
  const err = h('div', { class: 'err' });
  const cur = h('input', { class: 'field', type: 'password', placeholder: 'Текущий пароль', autocomplete: 'current-password' });
  const nw = h('input', { class: 'field', type: 'password', placeholder: 'Новый пароль (от 8 символов)', autocomplete: 'new-password' });
  const sh = openSheet('Настройки', [
    h('b', null, 'Сменить пароль'), cur, nw, err,
    h('button', { class: 'btn-primary', onclick: async () => {
      try { await api('/api/password', { password: cur.value, newPassword: nw.value }); sh.close(); toast('Пароль изменён'); } catch (e) { err.textContent = e.message; }
    } }, 'Сохранить'),
    h('hr', { style: 'border:0;border-top:1px solid var(--line);width:100%' }),
    h('button', { class: 'btn-ghost', onclick: async () => { await api('/api/logout', {}); S.me = null; sh.close(); toast('Вы вышли'); location.hash = '#/'; route(true); } }, 'Выйти'),
    h('button', { class: 'btn-ghost btn-danger', onclick: async () => {
      const pw = prompt('Удалить аккаунт и все видео навсегда? Введите пароль для подтверждения:');
      if (!pw) return;
      try { await api('/api/account/delete', { password: pw }); S.me = null; sh.close(); toast('Аккаунт удалён'); location.hash = '#/'; route(true); } catch (e) { toast(e.message); }
    } }, 'Удалить аккаунт'),
  ], { mid: true });
}

async function viewSearch(tag) {
  clearView();
  const input = h('input', { class: 'field', placeholder: 'Поиск: люди, #хэштеги, подписи', value: tag ? '#' + tag : '' });
  const out = h('div');
  const page = h('div', { class: 'page' }, input, out);
  view().append(page);
  let t;
  const run = async () => {
    const q = input.value.trim();
    if (!q) return showTrending();
    try {
      const r = await api('/api/search?q=' + encodeURIComponent(q));
      out.replaceChildren(
        r.users.length ? h('div', null, h('div', { class: 'sect' }, 'Люди'), r.users.map((u) =>
          h('div', { class: 'user-row', onclick: () => goUser(u.username) }, avatar(u.username), h('div', null, h('b', null, '@' + u.username), h('div', { class: 'small muted' }, `${fmt(u.followers)} подписчиков · ${u.videos} видео`))))) : null,
        r.videos.length ? h('div', null, h('div', { class: 'sect' }, 'Видео'), videoGrid(r.videos)) : null,
        !r.users.length && !r.videos.length ? h('div', { class: 'muted center', style: 'margin-top:40px' }, 'Ничего не найдено') : null);
    } catch (e) { toast(e.message); }
  };
  async function showTrending() {
    try {
      const { tags } = await api('/api/trending');
      out.replaceChildren(h('div', { class: 'sect' }, 'Сейчас популярно'),
        tags.length ? h('div', { class: 'chips' }, tags.map((x) => h('button', { class: 'chip', onclick: () => { input.value = '#' + x; run(); } }, '#' + x))) : h('div', { class: 'muted' }, 'Пока нет хэштегов'));
    } catch {}
  }
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); });
  if (tag) run(); else showTrending();
}

async function viewSingle(id) {
  try {
    const { video } = await api('/api/video/' + id);
    viewHome();
    openViewer([video], 0);
    // кнопка «назад» вернёт на главную
    const c = $('.viewer .close'); const old = c.onclick;
    c.onclick = () => { old(); location.hash = '#/'; };
  } catch (e) { viewHome(); toast(e.message); }
}

// ───────────── маршрутизация ─────────────
let routing = 0;
function route(force) {
  const hash = location.hash || '#/';
  const parts = hash.slice(2).split('/').map(decodeURIComponent);
  const page = parts[0] || 'home';
  document.querySelectorAll('#nav [data-nav]').forEach((b) => {
    const k = b.dataset.nav;
    b.classList.toggle('on', (k === 'home' && page === 'home') || (k === 'search' && (page === 'search' || page === 'tag')) || (k === 'me' && page === 'u' && S.me && parts[1] === S.me.username));
  });
  $('#layer').replaceChildren();
  if (page === 'u' && parts[1]) viewProfile(parts[1]);
  else if (page === 'search') viewSearch();
  else if (page === 'tag' && parts[1]) viewSearch(parts[1]);
  else if (page === 'v' && parts[1]) viewSingle(parts[1]);
  else viewHome();
}

document.querySelectorAll('.ico[data-i]').forEach((s) => s.replaceWith(icon(s.dataset.i)));
$('#nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-nav]'); if (!b) return;
  const k = b.dataset.nav;
  if (k === 'home') { if (location.hash === '#/' || !location.hash) route(true); else location.hash = '#/'; }
  else if (k === 'search') location.hash = '#/search';
  else if (k === 'upload') openUpload();
  else if (k === 'me') { if (!S.me) openAuth(); else location.hash = '#/u/' + encodeURIComponent(S.me.username); }
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input,textarea')) return;
  if (feedRef && !$('.viewer')) feedRef.key(e);
});
addEventListener('hashchange', () => route());
addEventListener('pagehide', () => { if (feedRef) feedRef.destroy(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) document.querySelectorAll('video').forEach((v) => v.pause()); });

(async () => { await refreshMe(); route(); })();
