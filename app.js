/* «Снежный кадр» — приложение. Ванильный JS без сборки. */
(() => {
  "use strict";

  const STORAGE_KEY = "snowframe.v1";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const app = $("#app");
  const topbar = $("#topbar");
  const footer = $("#footer");
  const postcard = $("#postcard");
  const toastEl = $("#toast");

  /* ---------- Хранилище ---------- */
  function defaultState() {
    return { v: 1, confirmed: false, favorites: [], notes: {} };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultState();
      return {
        v: 1,
        confirmed: !!parsed.confirmed,
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((x) => typeof x === "string") : [],
        notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {}
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  let saveTimer = null;

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* localStorage недоступен — работаем в памяти */
      }
    }, 120);
  }

  /* ---------- Утилиты ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function safeDecode(s) {
    try { return decodeURIComponent(s); } catch { return s; }
  }

  function plural(n, forms) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
    return forms[2];
  }

  /* ---------- Иконки ---------- */
  const ICONS = {
    snowflake: '<path d="M12 2v20M4 6l16 12M20 6L4 18M12 5L9.5 2.5M12 5l2.5-2.5M12 19l-2.5 2.5M12 19l2.5 2.5M5 8L2 7M5 8l1-3M19 16l3 1M19 16l-1 3M19 8l3-1M19 8l-1-3M5 16l-3 1M5 16l1 3"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13M12 8c-2-3-5-3-5-1s2 1 5 1zm0 0c2-3 5-3 5-1s-2 1-5 1z"/>',
    quiz: '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3L12 3zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    masks: '<path d="M4 5h7v7a3.5 3.5 0 0 1-7 0V5zm9 2h7v7a3.5 3.5 0 0 1-7 0V7z"/><path d="M6.5 8h2M13.5 11h2"/>',
    heart: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'
  };

  function svgIcon(name, size = 20, extraClass = "") {
    const body = ICONS[name] || "";
    return `<svg class="${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function moodIconSVG(m, size = 16) {
    const mood = SF_MOODS[m];
    if (!mood) return "";
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${mood.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${mood.icon}</svg>`;
  }

  /* ---------- Гирлянда ---------- */
  function garlandHTML() {
    const colors = ["#f5c56b", "#ff8fb1", "#7fe3ff", "#9fe3c4", "#c59bff"];
    let html = '<div class="garland" aria-hidden="true">';
    for (let i = 0; i < 16; i++) {
      html += `<span style="--bulb:${colors[i % colors.length]};--delay:${(i * 0.18).toFixed(2)}s"></span>`;
    }
    return html + "</div>";
  }

  /* ---------- SVG-постеры ---------- */
  let posterSeq = 0;

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function starsSVG(seed, accent) {
    const rnd = makeRng(seed);
    let out = "";
    for (let i = 0; i < 16; i++) {
      const x = (rnd() * 300).toFixed(1);
      const y = (rnd() * 310).toFixed(1);
      const r = (0.6 + rnd() * 1.6).toFixed(1);
      const o = (0.2 + rnd() * 0.55).toFixed(2);
      out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 5 === 0 ? accent : "#ffffff"}" opacity="${o}"/>`;
    }
    return out;
  }

  function motifSVG(motif, accent) {
    const common = `fill="${accent}" opacity="0.78"`;
    switch (motif) {
      case "torii":
        return `<g ${common}><rect x="88" y="150" width="12" height="150" rx="2"/><rect x="200" y="150" width="12" height="150" rx="2"/><path d="M64 138h172l-10 16H74z"/><rect x="82" y="176" width="136" height="11" rx="3"/></g>`;
      case "comet":
        return `<g><path d="M214 92L112 224l48-18z" fill="${accent}" opacity="0.28"/><path d="M232 70L130 214l44-16z" fill="${accent}" opacity="0.45"/><circle cx="204" cy="104" r="27" fill="${accent}" opacity="0.9"/></g>`;
      case "castle":
        return `<g ${common}><rect x="108" y="168" width="84" height="132" rx="4"/><rect x="82" y="204" width="32" height="96" rx="4"/><rect x="186" y="204" width="32" height="96" rx="4"/><path d="M82 204l16-32 16 32z"/><path d="M186 204l16-32 16 32z"/><path d="M108 168l42-44 42 44z"/></g>`;
      case "wolf":
        return `<g ${common}><path d="M104 166l24-56 24 40h28l24-40 24 56-10 64-50 32-50-32z"/></g>`;
      case "cat":
        return `<g ${common}><path d="M104 176l8-58 34 34h20l34-34 8 58-6 66-44 28-44-28z"/></g>`;
      case "star":
        return `<path d="M150 108l19 48 52 4-40 35 12 51-43-28-43 28 12-51-40-35 52-4z" ${common}/>`;
      case "forest":
        return `<g ${common}><path d="M150 112l36 96h-72z"/><path d="M150 178l46 114h-92z"/><path d="M82 176l30 74H52z"/><path d="M218 176l30 74h-60z"/></g>`;
      case "ship":
        return `<g ${common}><path d="M90 262h120l-22 38H112z"/><rect x="146" y="112" width="9" height="150" rx="3"/><path d="M155 126l62 112h-62z"/><path d="M146 138l-46 100h46z"/></g>`;
      case "train":
        return `<g ${common}><rect x="76" y="176" width="148" height="86" rx="14"/><rect x="94" y="194" width="42" height="32" rx="6" fill="#0b1026" opacity="0.55"/><rect x="152" y="194" width="42" height="32" rx="6" fill="#0b1026" opacity="0.55"/><rect x="96" y="262" width="108" height="8" rx="4"/><circle cx="110" cy="278" r="10"/><circle cx="190" cy="278" r="10"/></g>`;
      case "flower":
        return `<g ${common} transform="translate(150 186)"><ellipse cx="0" cy="-48" rx="20" ry="40"/><ellipse cx="0" cy="-48" rx="20" ry="40" transform="rotate(72)"/><ellipse cx="0" cy="-48" rx="20" ry="40" transform="rotate(144)"/><ellipse cx="0" cy="-48" rx="20" ry="40" transform="rotate(216)"/><ellipse cx="0" cy="-48" rx="20" ry="40" transform="rotate(288)"/><circle r="15" fill="${accent}" opacity="0.95"/></g>`;
      case "rain":
        return `<g ${common}><ellipse cx="112" cy="152" rx="38" ry="22"/><ellipse cx="152" cy="140" rx="46" ry="27"/><ellipse cx="192" cy="154" rx="36" ry="21"/><rect x="76" y="158" width="156" height="26" rx="13"/></g><g stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.5"><line x1="104" y1="206" x2="94" y2="238"/><line x1="140" y1="206" x2="130" y2="238"/><line x1="176" y1="206" x2="166" y2="238"/><line x1="212" y1="206" x2="202" y2="238"/></g>`;
      case "clock":
        return `<g fill="none" stroke="${accent}" stroke-width="7" opacity="0.8"><circle cx="150" cy="182" r="62"/><line x1="150" y1="182" x2="150" y2="140" stroke-linecap="round"/><line x1="150" y1="182" x2="182" y2="198" stroke-linecap="round"/></g>`;
      case "snow":
        return `<g stroke="${accent}" stroke-width="6" stroke-linecap="round" opacity="0.8"><line x1="150" y1="118" x2="150" y2="242"/><line x1="96" y1="150" x2="204" y2="210"/><line x1="204" y1="150" x2="96" y2="210"/><line x1="150" y1="138" x2="136" y2="124"/><line x1="150" y1="138" x2="164" y2="124"/><line x1="150" y1="222" x2="136" y2="236"/><line x1="150" y1="222" x2="164" y2="236"/></g>`;
      case "sword":
        return `<g ${common}><path d="M150 96l15 32v104h-30V128z"/><rect x="110" y="232" width="80" height="11" rx="5"/><rect x="144" y="243" width="12" height="40" rx="4"/><circle cx="150" cy="288" r="9"/></g>`;
      case "lantern":
        return `<g ${common}><rect x="132" y="126" width="36" height="8" rx="4"/><path d="M124 140h52l10 72-10 72h-52l-10-72z"/><rect x="140" y="288" width="20" height="14" rx="4"/></g>`;
      case "book":
        return `<g ${common}><path d="M78 152c32-13 57-9 72 5v104c-15-14-40-18-72-5z"/><path d="M222 152c-32-13-57-9-72 5v104c15-14 40-18 72-5z"/></g>`;
      default:
        return `<path d="M150 108l19 48 52 4-40 35 12 51-43-28-43 28 12-51-40-35 52-4z" ${common}/>`;
    }
  }

  function typeMeta(t) {
    if (t.type === "сериал") return t.episodes ? t.episodes + " эп." : "сериал";
    return t.runtimeMin ? t.runtimeMin + " мин" : "фильм";
  }

  function posterSVG(t) {
    const p = t.palette || { a: "#1a2a6b", b: "#3a6ea5", accent: "#ffd166" };
    const uid = "p" + (++posterSeq);
    const stars = starsSVG(hashStr(t.id), p.accent);
    const titleSize = t.title.length > 26 ? 12 : t.title.length > 18 ? 13.5 : 15.5;
    const meta = `${t.year} · ${typeMeta(t)} · ★ ${t.rating.toFixed(1)}`;
    return `<svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(t.title)}">
      <defs>
        <linearGradient id="${uid}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.a}"/><stop offset="1" stop-color="${p.b}"/></linearGradient>
        <radialGradient id="${uid}r" cx="50%" cy="32%" r="62%"><stop offset="0" stop-color="${p.accent}" stop-opacity="0.34"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></radialGradient>
        <linearGradient id="${uid}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1c" stop-opacity="0"/><stop offset="1" stop-color="#060a1c" stop-opacity="0.78"/></linearGradient>
      </defs>
      <rect width="300" height="420" fill="url(#${uid}g)"/>
      <rect width="300" height="420" fill="url(#${uid}r)"/>
      ${stars}
      ${t.kanji ? `<text x="22" y="56" text-anchor="start" font-family="Shippori Mincho, serif" font-size="24" fill="${p.accent}" opacity="0.82">${esc(t.kanji)}</text>` : `<text x="278" y="56" text-anchor="end" font-family="Golos Text, sans-serif" font-size="13" font-weight="600" fill="${p.accent}" opacity="0.7">${esc(t.year)}</text>`}
      ${motifSVG(t.motif, p.accent)}
      <rect x="0" y="316" width="300" height="104" fill="url(#${uid}f)"/>
      <text x="22" y="374" font-family="Golos Text, sans-serif" font-size="${titleSize}" font-weight="600" fill="#ffffff">${esc(t.title)}</text>
      <text x="22" y="396" font-family="Golos Text, sans-serif" font-size="11.5" fill="#ffffff" opacity="0.72">${esc(t.titleEn ? t.titleEn + " · " : "")}${esc(meta)}</text>
    </svg>`;
  }

  /* Реальная обложка (если есть) с фолбэком на SVG-постер */
  function posterHTML(t) {
    if (!t.poster) return posterSVG(t);
    return `<img class="poster-img" src="${esc(t.poster)}" alt="Обложка: ${esc(t.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="var s=this.nextElementSibling; if(s){s.hidden=false;} this.remove();">` +
      `<div class="poster-svg" hidden>${posterSVG(t)}</div>`;
  }

  /* ---------- Карточки ---------- */
  function titleCardHTML(t) {
    const fav = state.favorites.includes(t.id);
    const meta = `${t.year} · ${typeMeta(t)} · ★ ${t.rating.toFixed(1)}`;
    return `<article class="title-card" data-id="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title)}">
      <div class="title-card__poster">${posterHTML(t)}</div>
      <button class="fav-btn ${fav ? "is-fav" : ""}" data-fav="${esc(t.id)}" type="button" aria-label="${fav ? "Убрать из избранного" : "Добавить в избранное"}" aria-pressed="${fav ? "true" : "false"}">${svgIcon("heart", 20)}</button>
      <div class="title-card__body">
        <div class="title-card__name">${esc(t.title)}</div>
        <div class="title-card__meta">${esc(meta)}</div>
        <div class="title-card__moods">${t.moods.slice(0, 3).map((m) => `<span class="mood-dot" style="--mood-color:${SF_MOODS[m].color}">${moodIconSVG(m, 12)}${esc(SF_MOODS[m].label)}</span>`).join("")}</div>
      </div>
    </article>`;
  }

  /* ---------- Тосты ---------- */
  let toastTimer = null;
  let toastUndo = null;

  function showToast(text, undoLabel, undoFn, ms = 6000) {
    toastEl.innerHTML = `<span>${esc(text)}</span>` + (undoFn ? `<button class="toast__action" type="button">${esc(undoLabel || "Вернуть")}</button>` : "");
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastUndo = undoFn || null;
    if (undoFn) {
      const btn = $(".toast__action", toastEl);
      btn.onclick = () => {
        const fn = toastUndo;
        hideToast();
        if (fn) fn();
      };
    }
    toastTimer = setTimeout(hideToast, ms);
  }

  function hideToast() {
    toastEl.classList.remove("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 260);
  }

  /* ---------- Избранное ---------- */
  function updateFavUI(id) {
    const fav = state.favorites.includes(id);
    const sel = '[data-fav="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]';
    Array.from(document.querySelectorAll(sel)).forEach((b) => {
      if (b.classList.contains("fav-btn")) {
        b.classList.toggle("is-fav", fav);
        b.setAttribute("aria-pressed", fav ? "true" : "false");
        b.setAttribute("aria-label", fav ? "Убрать из избранного" : "Добавить в избранное");
      } else {
        b.textContent = fav ? "В избранном" : "В избранное";
        b.classList.toggle("btn--primary", fav);
        b.classList.toggle("btn--soft", !fav);
      }
    });
  }

  function toggleFavorite(id) {
    const idx = state.favorites.indexOf(id);
    if (idx === -1) {
      state.favorites.push(id);
      save();
      if (document.querySelectorAll(".fav-item").length) rerender(); else updateFavUI(id);
      showToast("Добавлено в избранное");
    } else {
      removeFavorite(id);
    }
  }

  function removeFavorite(id) {
    const idx = state.favorites.indexOf(id);
    if (idx === -1) return;
    state.favorites.splice(idx, 1);
    save();
    if (document.querySelectorAll(".fav-item").length) rerender(); else updateFavUI(id);
    showToast("Убрано из избранного", "Вернуть", () => {
      state.favorites.splice(Math.min(idx, state.favorites.length), 0, id);
      save();
      if (document.querySelectorAll(".fav-item").length) rerender(); else updateFavUI(id);
    });
  }

  /* ---------- Приветствие ---------- */
  function renderWelcome() {
    const hint = state.confirmed
      ? `<p class="welcome__hint"><a href="#/menu">← Вернуться в меню</a></p>`
      : `<p class="welcome__hint">Если что, тут всё по-честному: подарок один и предназначен только ей</p>`;
    app.innerHTML = `
      <section class="screen welcome">
        ${garlandHTML()}
        <span class="welcome__badge">${svgIcon("gift", 14)} Подарок доставлен</span>
        <div class="welcome__card">
          <span class="welcome__emoji">${svgIcon("snowflake", 46)}</span>
          <div class="welcome__kanji" lang="ja">こんにちは</div>
          <h1><span class="welcome__name">Коннчива!</span></h1>
          <p class="welcome__lead">Вы Анастасия?</p>
          <div class="welcome__actions">
            <button class="btn btn--primary" data-action="yes" type="button">Да, это я</button>
            <button class="btn btn--ghost" data-action="no" type="button">Нет</button>
          </div>
          ${hint}
        </div>
        <div class="welcome__steps" aria-hidden="true"><span class="is-active"></span><span></span><span></span></div>
      </section>`;
    $('[data-action="yes"]', app).addEventListener("click", () => {
      state.confirmed = true;
      save();
      location.hash = "#/congrats";
    });
    $('[data-action="no"]', app).addEventListener("click", () => {
      location.hash = "#/not-nastya";
    });
  }

  function renderNotNastya() {
    const name = esc(SF_CONFIG.nameAcc || "Настю");
    app.innerHTML = `
      <section class="screen welcome">
        ${garlandHTML()}
        <span class="welcome__badge">Проверка адресата</span>
        <div class="welcome__card">
          <span class="welcome__emoji">${svgIcon("snowflake", 46)}</span>
          <div class="welcome__kanji" lang="ja">すみません</div>
          <h1>Сумимасен, незнакомец-сан</h1>
          <p class="welcome__lead">Позовите пожалуйста ${name} — этот подарок ждёт именно её.</p>
          <div class="welcome__actions">
            <button class="btn btn--primary" data-action="iam" type="button">Это Я</button>
            <button class="btn btn--ghost" data-action="no" type="button">Нет, это не я</button>
          </div>
        </div>
        <div class="welcome__steps" aria-hidden="true"><span></span><span class="is-active"></span><span></span></div>
      </section>`;
    $('[data-action="iam"]', app).addEventListener("click", () => {
      state.confirmed = true;
      save();
      location.hash = "#/congrats";
    });
    $('[data-action="no"]', app).addEventListener("click", () => {
      location.hash = "#/not-nastya-2";
    });
  }

  function renderNotNastya2() {
    app.innerHTML = `
      <section class="screen welcome">
        ${garlandHTML()}
        <span class="welcome__badge">Последний шанс</span>
        <div class="welcome__card">
          <span class="welcome__emoji">${svgIcon("snowflake", 46)}</span>
          <h1>Очень жаль</h1>
          <p class="welcome__lead">Тогда мне придётся уничтожить подарок, простите, может все-таки позовёте Настю?</p>
          <div class="welcome__actions">
            <button class="btn btn--primary" data-action="iam" type="button">Настя тут.</button>
            <button class="btn btn--danger" data-action="destroy" type="button">Уничтожение.</button>
          </div>
        </div>
        <div class="welcome__steps" aria-hidden="true"><span></span><span></span><span class="is-active"></span></div>
      </section>`;
    $('[data-action="iam"]', app).addEventListener("click", () => {
      state.confirmed = true;
      save();
      location.hash = "#/congrats";
    });
    $('[data-action="destroy"]', app).addEventListener("click", () => {
      location.hash = "#/destroyed";
    });
  }

  function renderDestroyed() {
    app.innerHTML = `
      <section class="destroyed" aria-label="Подарок уничтожен">
        <div class="bsod">
          <div class="bsod__face">:(</div>
          <p class="bsod__title">Подарок столкнулся с проблемой и был уничтожен.</p>
          <p class="bsod__text">Настя не подтвердила свою личность — и конфетти сделали своё дело.</p>
          <p class="bsod__text">Сбор данных об ошибке: 100%</p>
          <p class="bsod__code">Код остановки: GIFT_DESTROYED</p>
          <button class="bsod__revive" data-action="revive" type="button">Воскрешение</button>
        </div>
        <canvas id="confetti" class="confetti" aria-hidden="true"></canvas>
      </section>`;
    $('[data-action="revive"]', app).addEventListener("click", () => {
      location.hash = "#/welcome";
    });
    initConfetti();
  }

  function renderCongrats() {
    const name = esc(SF_CONFIG.name);
    const sender = esc(SF_CONFIG.sender);
    app.innerHTML = `
      <section class="screen welcome">
        ${garlandHTML()}
        <span class="welcome__badge">${esc(SF_CONFIG.greeting)} · ${SF_CONFIG.newYear}</span>
        <div class="welcome__card">
          <span class="welcome__emoji">${svgIcon("gift", 46)}</span>
          <h1>${esc(SF_CONFIG.greeting)},<br><span class="welcome__name">${name}</span>!</h1>
          <p class="welcome__lead">${esc(SF_CONFIG.intro)}</p>
          <div class="welcome__actions">
            <button class="btn btn--primary" data-action="next" type="button">Дальше</button>
          </div>
          <p class="welcome__hint">С вниманием, ${sender}</p>
        </div>
        <div class="welcome__steps" aria-hidden="true"><span></span><span></span><span class="is-active"></span></div>
      </section>`;
    $('[data-action="next"]', app).addEventListener("click", () => {
      location.hash = "#/menu";
    });
  }

  function renderMenu() {
    const name = esc(SF_CONFIG.name);
    const favs = state.favorites.map((id) => SF_TITLES.find((t) => t.id === id)).filter(Boolean);
    const favPreview = favs.slice(0, 3);
    const total = SF_TITLES.length;
    app.innerHTML = `
      <section class="screen">
        ${garlandHTML()}
        <div class="menu-hero">
          <span class="welcome__badge">${svgIcon("snowflake", 14)} ${esc(SF_CONFIG.title)}</span>
          <h1>Привет, <span class="welcome__name">${name}</span>!</h1>
          <p class="menu-hero__lead">Что посмотрим сегодня?</p>
        </div>
        <div class="menu-grid">
          <button class="menu-tile menu-tile--accent" data-go="#/quiz" type="button">
            <span class="menu-tile__icon">${svgIcon("quiz", 28)}</span>
            <span class="menu-tile__title">Пройти квиз</span>
            <span class="menu-tile__desc">Пять вопросов — и я подберу три тайтла под твоё настроение.</span>
          </button>
          <button class="menu-tile" data-go="#/genres" type="button">
            <span class="menu-tile__icon">${svgIcon("masks", 28)}</span>
            <span class="menu-tile__title">Выбрать по жанру</span>
            <span class="menu-tile__desc">Фэнтези, романтика, детектив и ещё восемь жанров.</span>
          </button>
          <button class="menu-tile" data-go="#/moods" type="button">
            <span class="menu-tile__icon">${svgIcon("heart", 28)}</span>
            <span class="menu-tile__title">Выбрать по настроению</span>
            <span class="menu-tile__desc">Уют, магия, приключения, «поплакать» — что ближе?</span>
          </button>
          <button class="menu-tile" data-go="#/catalog/all" type="button">
            <span class="menu-tile__icon">${svgIcon("list", 28)}</span>
            <span class="menu-tile__title">Общий список тайтлов</span>
            <span class="menu-tile__desc">Все ${total} ${plural(total, ["тайтл", "тайтла", "тайтлов"])} с поиском, фильтрами и сортировкой.</span>
          </button>
        </div>
        ${favPreview.length ? `
          <div class="section-head" style="margin-top:34px">
            <div><h2>Твоё избранное</h2><p>Тайтлы, которые уже зацепили.</p></div>
            <a class="btn btn--ghost btn--sm" href="#/favorites">Весь список</a>
          </div>
          <div class="grid">${favPreview.map(titleCardHTML).join("")}</div>` : ""}
      </section>`;
    $$("[data-go]", app).forEach((b) => b.addEventListener("click", () => { location.hash = b.dataset.go; }));
  }

  function renderMoods() {
    const cards = SF_MOOD_ORDER.map((m) => {
      const mood = SF_MOODS[m];
      const count = SF_TITLES.filter((t) => t.moods.includes(m)).length;
      return `<button class="menu-tile" data-mood-pick="${esc(m)}" type="button" style="border-color:color-mix(in srgb, ${mood.color} 42%, transparent)">
        <span class="menu-tile__icon">${moodIconSVG(m, 28)}</span>
        <span class="menu-tile__title">${esc(mood.label)}</span>
        <span class="menu-tile__desc">${count} ${plural(count, ["тайтл", "тайтла", "тайтлов"])}</span>
      </button>`;
    }).join("");
    app.innerHTML = `
      <section class="screen">
        <a class="back-link" href="#/menu">← В меню</a>
        <div class="section-head">
          <div><h1>Какое настроение?</h1><p>Выбери, чего хочется сегодня, — и увидишь подходящие тайтлы.</p></div>
        </div>
        <div class="menu-grid">${cards}</div>
      </section>`;
    $$("[data-mood-pick]", app).forEach((b) => b.addEventListener("click", () => {
      location.hash = "#/mood/" + encodeURIComponent(b.dataset.moodPick);
    }));
  }

  function renderGenres() {
    const cards = SF_GENRES.map((g) => {
      const count = SF_TITLES.filter((t) => t.genres.includes(g)).length;
      return `<button class="menu-tile" data-genre-pick="${esc(g)}" type="button">
        <span class="menu-tile__icon" style="color:var(--cyan)">${svgIcon("masks", 26)}</span>
        <span class="menu-tile__title">${esc(g)}</span>
        <span class="menu-tile__desc">${count} ${plural(count, ["тайтл", "тайтла", "тайтлов"])}</span>
      </button>`;
    }).join("");
    app.innerHTML = `
      <section class="screen">
        <a class="back-link" href="#/menu">← В меню</a>
        <div class="section-head">
          <div><h1>Какой жанр?</h1><p>Выбери жанр — и увидишь подходящие тайтлы.</p></div>
        </div>
        <div class="menu-grid">${cards}</div>
      </section>`;
    $$("[data-genre-pick]", app).forEach((b) => b.addEventListener("click", () => {
      location.hash = "#/genre/" + encodeURIComponent(b.dataset.genrePick);
    }));
  }

  /* ---------- Каталог ---------- */
  const catalogState = { query: "", mood: "", genre: "", sort: "rating", onlyFav: false };

  function filteredTitles() {
    const q = catalogState.query.trim().toLowerCase();
    const list = SF_TITLES.filter((t) => {
      if (catalogState.mood && !t.moods.includes(catalogState.mood)) return false;
      if (catalogState.genre && !t.genres.includes(catalogState.genre)) return false;
      if (catalogState.onlyFav && !state.favorites.includes(t.id)) return false;
      if (q) {
        const hay = [t.title, t.titleEn, t.titleJp, t.kanji].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (catalogState.sort === "rating") list.sort((a, b) => b.rating - a.rating);
    else if (catalogState.sort === "year") list.sort((a, b) => b.year - a.year);
    else if (catalogState.sort === "title") list.sort((a, b) => a.title.localeCompare(b.title, "ru"));
    else if (catalogState.sort === "duration") {
      const dur = (t) => (t.type === "сериал" ? (t.episodes || 0) * 24 : (t.runtimeMin || 0));
      list.sort((a, b) => dur(a) - dur(b));
    }
    return list;
  }

  function updateCatalogGrid() {
    const grid = $("#catalogGrid");
    if (!grid) return;
    const list = filteredTitles();
    const count = $("#resultCount");
    if (count) count.textContent = `Найдено: ${list.length}`;
    if (!list.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
        <span class="empty__emoji">${svgIcon("search", 34)}</span>
        <p>Ничего не нашлось. Попробуй изменить фильтры или сбросить их.</p>
        <button class="btn btn--soft btn--sm" data-reset-filters type="button">Сбросить фильтры</button>
      </div>`;
    } else {
      grid.innerHTML = list.map(titleCardHTML).join("");
    }
  }

  function resetCatalogFilters() {
    catalogState.query = "";
    catalogState.mood = "";
    catalogState.genre = "";
    catalogState.onlyFav = false;
    if (location.hash !== "#/catalog/all") {
      location.hash = "#/catalog/all";
    } else {
      rerender();
    }
  }

  function renderCatalog() {
    const moodLabel = catalogState.mood ? (SF_MOODS[catalogState.mood] ? SF_MOODS[catalogState.mood].label : catalogState.mood) : "";
    const heading = catalogState.mood ? `Настроение: ${moodLabel}` : catalogState.genre ? `Жанр: ${catalogState.genre}` : "Общий список";
    const backHref = catalogState.mood ? "#/moods" : catalogState.genre ? "#/genres" : "#/menu";
    const backLabel = catalogState.mood ? "← К настроениям" : catalogState.genre ? "← К жанрам" : "← В меню";

    app.innerHTML = `
      <section class="screen">
        <a class="back-link" href="${backHref}">${backLabel}</a>
        <div class="section-head">
          <div>
            <h1>${esc(heading)}</h1>
            <p>Выбирай, что по душе. Ссылки ведут на внешние ресурсы, где можно посмотреть тайтл.</p>
          </div>
        </div>
        <div class="controls">
          <div class="controls__row">
            <input class="search" id="catalogSearch" type="search" placeholder="Поиск по названию (ru / en / jp)..." value="${esc(catalogState.query)}" aria-label="Поиск по названию">
            <select class="select" id="catalogSort" aria-label="Сортировка">
              <option value="rating" ${catalogState.sort === "rating" ? "selected" : ""}>По рейтингу</option>
              <option value="year" ${catalogState.sort === "year" ? "selected" : ""}>По году</option>
              <option value="title" ${catalogState.sort === "title" ? "selected" : ""}>По алфавиту</option>
              <option value="duration" ${catalogState.sort === "duration" ? "selected" : ""}>По длительности</option>
            </select>
          </div>
          <div class="controls__group">
            <span class="controls__label">Настроение:</span>
            ${SF_MOOD_ORDER.map((m) => `<button class="chip chip--mood ${catalogState.mood === m ? "is-active" : ""}" data-mood="${esc(m)}" type="button" style="--mood-color:${SF_MOODS[m].color}">${moodIconSVG(m, 15)}${esc(SF_MOODS[m].label)}</button>`).join("")}
          </div>
          <div class="controls__group">
            <span class="controls__label">Жанр:</span>
            ${SF_GENRES.map((g) => `<button class="chip chip--genre ${catalogState.genre === g ? "is-active" : ""}" data-genre="${esc(g)}" type="button">${esc(g)}</button>`).join("")}
          </div>
          <div class="controls__row">
            <button class="chip ${catalogState.onlyFav ? "is-active" : ""}" data-onlyfav="1" type="button" style="--mood-color:var(--pink)">${svgIcon("heart", 15)} Только избранное</button>
            <button class="btn btn--ghost btn--sm" id="resetFilters" type="button">Сбросить фильтры</button>
            <span class="result-count" id="resultCount"></span>
          </div>
        </div>
        <div class="grid" id="catalogGrid"></div>
      </section>`;

    const search = $("#catalogSearch", app);
    let searchTimer = null;
    search.addEventListener("input", () => {
      catalogState.query = search.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(updateCatalogGrid, 80);
    });
    $("#catalogSort", app).addEventListener("change", (e) => {
      catalogState.sort = e.target.value;
      updateCatalogGrid();
    });
    $$("[data-mood]", app).forEach((btn) => btn.addEventListener("click", () => {
      catalogState.mood = catalogState.mood === btn.dataset.mood ? "" : btn.dataset.mood;
      rerender();
    }));
    $$("[data-genre]", app).forEach((btn) => btn.addEventListener("click", () => {
      catalogState.genre = catalogState.genre === btn.dataset.genre ? "" : btn.dataset.genre;
      rerender();
    }));
    $("[data-onlyfav]", app).addEventListener("click", () => {
      catalogState.onlyFav = !catalogState.onlyFav;
      rerender();
    });
    $("#resetFilters", app).addEventListener("click", resetCatalogFilters);
    updateCatalogGrid();
  }

  /* ---------- Карточка тайтла ---------- */
  function sourceLabel(url) {
    if (!url) return "Открыть страницу";
    if (url.includes("yummyani")) return "Смотреть на YummyAnime";
    if (url.includes("shikimori")) return "Открыть на Shikimori";
    if (url.includes("kinopoisk")) return "Смотреть на Кинопоиск";
    if (url.includes("okko.tv")) return "Смотреть на Okko";
    if (url.includes("rutube")) return "Смотреть на RUTUBE";
    if (url.includes("ivi")) return "Смотреть на ivi";
    if (url.includes("youtube.com") || url.includes("youtu.be")) return "Смотреть на YouTube";
    if (url.includes("deep-ent")) return "Смотреть на DEEP";
    return "Открыть страницу тайтла";
  }

  function titleLinks(t) {
    const q = encodeURIComponent(t.title);
    const list = [];
    if (t.link) {
      list.push({
        label: sourceLabel(t.link),
        url: t.link,
        note: t.linkNote || "Страница тайтла — там все серии",
        primary: true
      });
    }
    // Ручные альтернативы (для тайтлов, где на основном ресурсе нет видео)
    (t.altLinks || []).forEach((a) => {
      if (!a || !a.url) return;
      list.push({ label: a.label || sourceLabel(a.url), url: a.url, note: a.note || "" });
    });
    // Авто-ссылки добавляем только если ресурс ещё не указан вручную
    const has = (fragment) => list.some((l) => l.url.includes(fragment));
    if (!has("shikimori")) {
      list.push({
        label: "Shikimori",
        url: `https://shikimori.io/animes?search=${q}`,
        note: "Рейтинг, отзывы и альтернативные озвучки"
      });
    }
    if (!has("kinopoisk")) {
      list.push({
        label: "Кинопоиск",
        url: `https://www.kinopoisk.ru/index.php?kp_query=${q}`,
        note: "Если хочется посмотреть с другой озвучкой"
      });
    }
    list.push({
      label: "Трейлер на YouTube",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(t.title + " трейлер")}`,
      note: "Чтобы поймать настроение"
    });
    return list;
  }

  function renderTitle(id) {
    const t = SF_TITLES.find((x) => x.id === id);
    if (!t) {
      app.innerHTML = `
        <section class="screen">
          <a class="back-link" href="#/catalog/all">← В каталог</a>
          <div class="empty">
            <span class="empty__emoji">${svgIcon("search", 34)}</span>
            <p>Тайтл не найден.</p>
            <a class="btn btn--primary" href="#/catalog/all">В каталог</a>
          </div>
        </section>`;
      return;
    }

    const fav = state.favorites.includes(t.id);
    const note = state.notes[t.id] || "";
    const moodChips = t.moods.map((m) => `<a class="chip chip--mood chip--static" href="#/mood/${encodeURIComponent(m)}" style="--mood-color:${SF_MOODS[m].color}">${moodIconSVG(m, 15)}${esc(SF_MOODS[m].label)}</a>`).join("");
    const genreChips = t.genres.map((g) => `<a class="chip chip--genre chip--static" href="#/genre/${encodeURIComponent(g)}">${esc(g)}</a>`).join("");
    const subParts = [t.titleEn, t.titleJp].filter(Boolean).map(esc);
    const meta = `
      <span class="meta-pill"><b>Год</b> ${t.year}</span>
      <span class="meta-pill"><b>Тип</b> ${esc(t.type)}</span>
      ${t.type === "сериал" && t.episodes ? `<span class="meta-pill"><b>Серий</b> ${t.episodes}</span>` : ""}
      <span class="meta-pill"><b>Рейтинг</b> ★ ${t.rating.toFixed(1)}</span>`;
    const quote = t.comment
      ? `<blockquote class="quote">«${esc(t.comment)}»<span class="quote__author">— ${esc(SF_CONFIG.sender)}</span></blockquote>`
      : "";
    const fromFav = location.hash.split("/").includes("fav");
    const backHref = fromFav ? "#/favorites" : "#/catalog";
    const backLabel = fromFav ? "← В мой список" : "← Назад в каталог";

    app.innerHTML = `
      <section class="screen">
        <a class="back-link" href="${backHref}">${backLabel}</a>
        <div class="detail">
          <div class="detail__poster">${posterHTML(t)}</div>
          <div class="detail__info">
            <div>
              <h1 class="detail__title">${esc(t.title)}</h1>
              ${subParts.length ? `<div class="detail__sub">${subParts.join(" · ")}</div>` : ""}
            </div>
            <div class="detail__meta">${meta}</div>
            <div class="chips">${moodChips}${genreChips}</div>
            <p class="detail__desc">${esc(t.description)}</p>
            ${quote}
            <div class="panel">
              <div class="panel__title">Где посмотреть</div>
              <div class="links">
                ${titleLinks(t).map((l) => `<a class="link-card${l.primary ? " link-card--primary" : ""}" href="${l.url}" target="_blank" rel="noopener noreferrer">
                  <span class="link-card__main"><span class="link-card__label">${esc(l.label)}</span><span class="link-card__note">${esc(l.note)}</span></span>
                  <span class="link-card__arrow" aria-hidden="true">↗</span>
                </a>`).join("")}
              </div>
            </div>
            <div class="panel">
              <div class="panel__title">Мои заметки</div>
              <textarea class="note-area" id="noteArea" placeholder="Что думаешь об этом тайтле? Можно записать впечатление...">${esc(note)}</textarea>
              <div class="note-status" id="noteStatus" aria-live="polite"></div>
            </div>
            <div class="detail__actions">
              <button class="btn ${fav ? "btn--primary" : "btn--soft"}" data-fav="${esc(t.id)}" type="button">${fav ? "В избранном" : "В избранное"}</button>
              <a class="btn btn--ghost" href="${backHref}">К списку</a>
            </div>
          </div>
        </div>
      </section>`;

    const noteArea = $("#noteArea", app);
    const noteStatus = $("#noteStatus", app);
    let noteTimer = null;
    noteArea.addEventListener("input", () => {
      const value = noteArea.value;
      if (value.trim()) state.notes[t.id] = value;
      else delete state.notes[t.id];
      save();
      noteStatus.textContent = "Сохраняю…";
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { noteStatus.textContent = "Сохранено"; }, 350);
    });
  }

  /* ---------- Квиз ---------- */
  let quizState = null;

  function scoreTitles(answers) {
    const scored = SF_TITLES.map((t) => {
      let score = 0;
      const reasons = [];
      answers.forEach((opt) => {
        if (!opt || !opt.weight) return;
        const w = opt.weight;
        if (w.moods) {
          Object.entries(w.moods).forEach(([m, v]) => {
            if (t.moods.includes(m)) { score += v; reasons.push(opt.reason); }
          });
        }
        if (w.type && t.type === w.type) { score += w.bonus || 1; reasons.push(opt.reason); }
        if (w.company && t.company.includes(w.company)) { score += w.bonus || 1; reasons.push(opt.reason); }
        if (w.focus && t.focus.includes(w.focus)) { score += w.bonus || 1; reasons.push(opt.reason); }
        if (w.ending && t.ending === w.ending) { score += w.bonus || 1; reasons.push(opt.reason); }
      });
      score += Math.max(0, t.rating - 8) * 0.5;
      return { title: t, score, reasons: Array.from(new Set(reasons)) };
    });
    scored.sort((a, b) => b.score - a.score || b.title.rating - a.title.rating);
    return scored;
  }

  function pickQuizOption(opt) {
    quizState.answers[quizState.step] = opt;
    if (quizState.step + 1 < SF_QUIZ.length) {
      quizState.step++;
      renderQuiz();
    } else {
      quizState.answers.length = SF_QUIZ.length;
      quizState.done = true;
      renderQuiz();
    }
  }

  function quizBack() {
    if (quizState && quizState.step > 0) {
      quizState.step--;
      quizState.answers.length = quizState.step;
      renderQuiz();
    }
  }

  function renderQuiz() {
    if (!quizState) quizState = { step: 0, answers: [], done: false };
    if (quizState.done) return renderQuizResult();

    const q = SF_QUIZ[quizState.step];
    const total = SF_QUIZ.length;
    const progress = Math.round(((quizState.step + 1) / total) * 100);
    const picked = quizState.answers[quizState.step];

    app.innerHTML = `
      <section class="screen quiz">
        <a class="back-link" href="#/menu">← В меню</a>
        <div class="quiz__progress">
          <div class="quiz__bar"><div class="quiz__fill" style="width:${progress}%"></div></div>
          <span class="quiz__step">Вопрос ${quizState.step + 1} из ${total}</span>
        </div>
        <div class="quiz__card">
          <h2 class="quiz__question">${esc(q.question)}</h2>
          <div class="quiz__options">
            ${q.options.map((o, i) => `<button class="quiz__option ${picked === o ? "is-picked" : ""}" data-quiz-opt="${i}" type="button"><span class="quiz__emoji" aria-hidden="true">${o.emoji}</span><span>${esc(o.label)}</span></button>`).join("")}
          </div>
          <div class="quiz__nav">
            ${quizState.step > 0 ? `<button class="btn btn--ghost" data-quiz-back type="button">← Назад</button>` : `<span></span>`}
            <span class="muted small">Ответы остаются только у тебя в браузере.</span>
          </div>
        </div>
      </section>`;

    $$("[data-quiz-opt]", app).forEach((btn) => btn.addEventListener("click", () => {
      pickQuizOption(q.options[Number(btn.dataset.quizOpt)]);
    }));
    const backBtn = $("[data-quiz-back]", app);
    if (backBtn) backBtn.addEventListener("click", quizBack);
  }

  function renderQuizResult() {
    const scored = scoreTitles(quizState.answers);
    const maxPossible = SF_QUIZ.length * 2 + 1;
    const top = scored.slice(0, 3).map((r) => ({
      title: r.title,
      match: Math.min(100, Math.round((r.score / maxPossible) * 100)),
      reasons: r.reasons.length ? r.reasons.slice(0, 3) : ["высокий рейтинг"]
    }));
    const first = quizState.answers[0];
    const moodKey = first && first.weight && first.weight.moods ? Object.keys(first.weight.moods)[0] : "уют";

    app.innerHTML = `
      <section class="screen quiz">
        <a class="back-link" href="#/menu">← В меню</a>
        <div class="quiz__card">
          <h1>Твоя подборка</h1>
          <p class="muted">Вот что подошло тебе больше всего — с процентами и причинами.</p>
          <div class="quiz__result">
            ${top.map((r) => `
              <article class="result-card">
                <div class="result-card__poster">${posterHTML(r.title)}</div>
                <div>
                  <div class="result-card__name">${esc(r.title.title)}</div>
                  <div class="result-card__match">
                    <span>${r.match}% совпадение</span>
                    <span class="result-card__match-bar"><span class="result-card__match-fill" style="display:block;width:${r.match}%"></span></span>
                  </div>
                  <div class="result-card__reasons">${r.reasons.map((x) => `<span class="reason">${esc(x)}</span>`).join("")}</div>
                  <a class="btn btn--primary btn--sm" href="#/title/${encodeURIComponent(r.title.id)}">Смотреть</a>
                </div>
              </article>`).join("")}
          </div>
          <div class="btn-row" style="margin-top:18px">
            <a class="btn btn--soft" href="#/mood/${encodeURIComponent(moodKey)}">Показать все подходящие</a>
            <button class="btn btn--ghost" data-quiz-restart type="button">Пройти заново</button>
          </div>
        </div>
      </section>`;

    $("[data-quiz-restart]", app).addEventListener("click", () => {
      quizState = { step: 0, answers: [], done: false };
      renderQuiz();
    });
  }

  /* ---------- Мой список ---------- */
  function renderFavorites() {
    const favs = state.favorites.map((id) => SF_TITLES.find((t) => t.id === id)).filter(Boolean);
    if (!favs.length) {
      app.innerHTML = `
        <section class="screen">
          <a class="back-link" href="#/menu">← В меню</a>
          <div class="section-head"><div><h1>Мой список</h1><p>Тайтлы, которые ты отметила сердечком.</p></div></div>
          <div class="empty">
            <span class="empty__emoji">${svgIcon("heart", 38)}</span>
            <p>Пока здесь пусто. Отмечай тайтлы сердечком в каталоге — они появятся тут.</p>
            <a class="btn btn--primary" href="#/catalog/all">В каталог</a>
          </div>
        </section>`;
      return;
    }

    app.innerHTML = `
      <section class="screen">
        <a class="back-link" href="#/menu">← В меню</a>
        <div class="section-head"><div><h1>Мой список</h1><p>Тайтлы, которые ты отметила сердечком, и твои заметки к ним.</p></div></div>
        <div class="fav-list">
          ${favs.map((t) => {
            const note = state.notes[t.id];
            return `<article class="fav-item">
              <div class="fav-item__poster">${posterHTML(t)}</div>
              <div>
                <div class="fav-item__name">${esc(t.title)}</div>
                <div class="fav-item__note">${note ? esc(note) : '<span class="muted">Заметок пока нет</span>'}</div>
              </div>
              <div class="fav-item__actions">
                <a class="btn btn--soft btn--sm" href="#/title/${encodeURIComponent(t.id)}/fav">Открыть</a>
                <button class="btn btn--danger btn--sm" data-unfav="${esc(t.id)}" type="button">Убрать</button>
              </div>
            </article>`;
          }).join("")}
        </div>
      </section>`;

    $$("[data-unfav]", app).forEach((b) => b.addEventListener("click", () => removeFavorite(b.dataset.unfav)));
  }

  /* ---------- Роутер ---------- */
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean).map(safeDecode);
    return { name: parts[0] || "", param: parts[1] || "" };
  }

  function syncCatalogFromRoute() {
    const { name, param } = parseHash();
    if (name === "catalog" && param === "all") {
      catalogState.mood = "";
      catalogState.genre = "";
      catalogState.query = "";
      catalogState.onlyFav = false;
    } else if (name === "mood") {
      catalogState.mood = param;
      catalogState.genre = "";
      catalogState.query = "";
      catalogState.onlyFav = false;
    } else if (name === "genre") {
      catalogState.genre = param;
      catalogState.mood = "";
      catalogState.query = "";
      catalogState.onlyFav = false;
    }
  }

  function updatePostcard() {
    const text = SF_CONFIG.postcard.replace(/\{name\}/g, SF_CONFIG.name).replace(/\{sender\}/g, SF_CONFIG.sender);
    postcard.innerHTML = `<span>${esc(text)}</span>`;
  }

  function updateChrome(name) {
    const intro = name === "welcome" || name === "not-nastya" || name === "not-nastya-2" || name === "destroyed" || name === "congrats";
    const showChrome = state.confirmed && !intro;
    topbar.hidden = !showChrome;
    footer.hidden = !showChrome;
    const active = {
      menu: "#/menu",
      catalog: "#/catalog/all",
      mood: "#/catalog/all",
      genre: "#/catalog/all",
      title: "#/catalog/all",
      quiz: "#/quiz",
      favorites: "#/favorites"
    }[name] || "";
    $$(".topbar__nav a").forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === active));
    updatePostcard();
  }

  function render() {
    const { name, param } = parseHash();

    if (!name) {
      location.replace(state.confirmed ? "#/menu" : "#/welcome");
      return;
    }

    const introNames = ["welcome", "not-nastya", "not-nastya-2", "destroyed"];
    if (!state.confirmed && !introNames.includes(name)) {
      location.replace("#/welcome");
      return;
    }

    updateChrome(name);

    switch (name) {
      case "welcome": return renderWelcome();
      case "not-nastya": return renderNotNastya();
      case "not-nastya-2": return renderNotNastya2();
      case "destroyed": return renderDestroyed();
      case "congrats": return renderCongrats();
      case "menu": return renderMenu();
      case "moods": return renderMoods();
      case "genres": return renderGenres();
      case "catalog": return renderCatalog();
      case "mood": return renderCatalog();
      case "genre": return renderCatalog();
      case "title": return renderTitle(param);
      case "quiz": return renderQuiz();
      case "favorites": return renderFavorites();
      default:
        app.innerHTML = `
          <section class="screen">
            <div class="empty">
              <span class="empty__emoji">${svgIcon("snowflake", 34)}</span>
              <p>Такой страницы нет.</p>
              <a class="btn btn--primary" href="#/menu">В меню</a>
            </div>
          </section>`;
    }
  }

  function rerender() {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }

  let lastHash = "";

  function onRoute() {
    const h = location.hash;
    if (h !== lastHash) {
      lastHash = h;
      syncCatalogFromRoute();
      window.scrollTo(0, 0);
    }
    render();
  }

  /* ---------- Снег ---------- */
  function initSnow() {
    const canvas = document.getElementById("snow");
    if (!canvas) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { canvas.style.display = "none"; return; }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const MAX = 100;
    let w = 0;
    let h = 0;
    let flakes = [];
    let raf = null;
    let last = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeFlakes() {
      flakes = [];
      for (let i = 0; i < MAX; i++) {
        flakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.6 + Math.random() * 2.2,
          vy: 0.2 + Math.random() * 0.7,
          vx: -0.25 + Math.random() * 0.5,
          o: 0.2 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    function frame(t) {
      const dt = Math.min(40, t - last || 16);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt * 0.055;
        f.x += (f.vx + Math.sin(t / 1400 + f.phase) * 0.18) * dt * 0.055;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        if (f.x < -4) f.x = w + 4;
        if (f.x > w + 4) f.x = -4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + f.o.toFixed(2) + ")";
        ctx.fill();
      }
      raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (!raf) {
        last = performance.now();
        raf = window.requestAnimationFrame(frame);
      }
    }

    function stop() {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = null;
      }
    }

    resize();
    makeFlakes();
    start();

    window.addEventListener("resize", () => {
      resize();
      makeFlakes();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });
  }

  /* ---------- Конфетти для экрана уничтожения ---------- */
  function initConfetti() {
    const canvas = document.getElementById("confetti");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const COLORS = ["#ff8fb1", "#f5c56b", "#7fd6ff", "#a78bfa", "#7ef0b2", "#ff6b6b", "#fff3b0", "#ffa94d"];

    let w = 0;
    let h = 0;
    let parts = [];
    let raf = null;
    let last = 0;
    let startedAt = 0;
    let nextBurst = 0;
    let staticMode = false;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function burst(cx, cy, count, power) {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
        const speed = power * (0.35 + Math.random() * 0.9);
        parts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          g: 0.00042 + Math.random() * 0.00028,
          w: 5 + Math.random() * 7,
          h: 8 + Math.random() * 9,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.014,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          shape: Math.random() < 0.25 ? "circle" : Math.random() < 0.5 ? "ribbon" : "rect",
          life: 1
        });
      }
    }

    function spawn() {
      // Салют из трёх точек: центр, левая и правая нижние части экрана.
      burst(w * 0.5, h * 0.55, 150, 0.55);
      burst(w * 0.18, h * 0.8, 110, 0.5);
      burst(w * 0.82, h * 0.8, 110, 0.5);
    }

    function frame(t) {
      const dt = Math.min(40, t - last || 16);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.vy += p.g * dt * dt * 0.55;
        p.vx *= 0.992;
        p.x += p.vx * dt * 0.09;
        p.y += p.vy * dt * 0.09;
        p.rot += p.vr * dt;
        p.life -= dt * 0.00016;
        if (p.y > h + 30 || p.life <= 0) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "ribbon") {
          ctx.fillRect(-p.w * 0.35, -p.h * 0.8, p.w * 0.7, p.h * 1.6);
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          ctx.fillRect(-p.w * 0.35, -p.h * 0.8, p.w * 0.7, p.h * 0.35);
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      parts = parts.filter((p) => p.y < h + 30 && p.life > 0);
      // Новые залпы в первые 1.5 секунды.
      const elapsed = t - startedAt;
      if (elapsed < 1500 && parts.length < 500) {
        if (!nextBurst || t > nextBurst) {
          nextBurst = t + 260 + Math.random() * 240;
          burst(w * (0.2 + Math.random() * 0.6), h * (0.35 + Math.random() * 0.35), 70, 0.45);
        }
      }
      if (staticMode) return;
      if (!document.body.contains(canvas)) {
        window.cancelAnimationFrame(raf);
        raf = null;
        return;
      }
      raf = window.requestAnimationFrame(frame);
    }

    resize();
    spawn();
    if (reduce) {
      // При отключённой анимации рисуем один статичный кадр.
      staticMode = true;
      last = 0;
      frame(16);
      return;
    }
    startedAt = performance.now();
    last = startedAt;
    raf = window.requestAnimationFrame(frame);

    window.addEventListener("resize", () => {
      resize();
    });
  }

  /* ---------- Запуск ---------- */
  function boot() {
    if (!location.hash || location.hash === "#" || location.hash === "#/") {
      location.replace(state.confirmed ? "#/menu" : "#/welcome");
    }
    lastHash = location.hash;
    syncCatalogFromRoute();
    render();
    initSnow();

    /* Один делегированный обработчик на всё приложение:
       сердечки, сброс фильтров и переход в карточку по клику. */
    document.addEventListener("click", (e) => {
      const fav = e.target.closest("[data-fav]");
      if (fav) { e.preventDefault(); toggleFavorite(fav.dataset.fav); return; }
      const reset = e.target.closest("[data-reset-filters]");
      if (reset) { e.preventDefault(); resetCatalogFilters(); return; }
      const card = e.target.closest(".title-card");
      if (card) { location.hash = "#/title/" + encodeURIComponent(card.dataset.id); }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("title-card")) {
        e.preventDefault();
        location.hash = "#/title/" + encodeURIComponent(e.target.dataset.id);
      }
    });

    const giftBtn = document.getElementById("giftBtn");
    if (giftBtn) {
      giftBtn.addEventListener("click", () => {
        const again = window.confirm("Открыть подарок заново? Избранное и заметки этого браузера сотрутся.");
        if (!again) return;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* localStorage недоступен */ }
        state = defaultState();
        location.hash = "#/welcome";
        render();
      });
    }
  }

  window.addEventListener("hashchange", onRoute);
  boot();
})();
