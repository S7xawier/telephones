/* «ГраалЬ» — интерактив сайта */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const BASE = document.body?.dataset.base || '';
  const PHONE_TEXT = '+7 (964) 699-00-16';
  const MODEL_PREFIX = { vertical: 'Вертикальный', horizontal: 'Горизонтальный', carved: 'Резной' };
  const modelTitle = (p) => `${MODEL_PREFIX[p.category] || p.type || 'Модель'} ${String(p.code || '').split('-').pop()}`;

  /* ============================================================
     ВОРОНКА — настройки в одном месте
     ------------------------------------------------------------
     1) METRIKA_ID — номер счётчика Яндекс.Метрики. 0 = выключен.
        Впишите номер (например, 12345678) — счётчик включится на всех
        страницах сам, цели уже настроены ниже (goal(...)).
        Создать счётчик: https://metrika.yandex.ru/ → «Добавить счётчик».
     2) PRICE_FROM — цены «от» по категориям каталога, в рублях.
        Это ориентиры со старого сайта. Меняете здесь — обновляется
        везде: в каталоге, на карточках моделей, на главной.
     3) FORMS_ENDPOINT — куда уходят заявки: свой send.php на хостинге
        (письмо на почту + резервный лог в leads/leads.jsonl). Если он
        недоступен, форма автоматически уходит на FormSubmit.
     ============================================================ */
  const METRIKA_ID = 0;
  const PRICE_FROM = { vertical: 25000, horizontal: 42000, carved: 25000 };
  const FORMS_ENDPOINT = '/send.php';
  const FORMS_ENDPOINT_FALLBACK = 'https://formsubmit.co/ajax/Ravrilov.mixail2015@mail.ru';

  const fmtPrice = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const priceLabel = (p) => {
    const v = PRICE_FROM[p?.category];
    return v ? `от ${fmtPrice(v)} ₽` : (p?.priceNote || 'Стоимость по запросу');
  };

  /* ---------- Яндекс.Метрика ---------- */
  const goal = (name, data) => {
    try {
      if (METRIKA_ID && typeof window.ym === 'function') window.ym(METRIKA_ID, 'reachGoal', name, data);
    } catch (e) { /* Метрики нет — просто игнорируем */ }
  };
  if (METRIKA_ID) {
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = +new Date();
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://mc.yandex.ru/metrika/tag.js';
    const first = document.getElementsByTagName('script')[0];
    first.parentNode.insertBefore(tag, first);
    window.ym(METRIKA_ID, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false, // поставьте true, чтобы смотреть записи визитов (Вебвизор)
    });
  }

  /* ---------- Источник трафика (UTM) ---------- */
  const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content'];
  const utm = {};
  try {
    const q = new URLSearchParams(window.location.search);
    UTM_KEYS.forEach((k) => { const v = q.get('utm_' + k); if (v) utm[k] = v; });
    if (!Object.keys(utm).length) {
      const saved = sessionStorage.getItem('graal_utm');
      if (saved) Object.assign(utm, JSON.parse(saved));
    } else {
      sessionStorage.setItem('graal_utm', JSON.stringify(utm));
    }
  } catch (e) { /* приватный режим — работаем без UTM */ }
  const utmText = () => Object.entries(utm).map(([k, v]) => `${k}=${v}`).join(', ');

  /* ---------- Цены «от» на статичных карточках ---------- */
  const fillPrices = (root = document) => {
    $$('[data-price-from]', root).forEach((el) => {
      if (el.dataset.priceFilled) return;
      const holder = el.dataset.cat ? el : el.closest('[data-cat]');
      const cat = holder?.dataset.cat || '';
      el.textContent = priceLabel({ category: cat, priceNote: el.textContent.trim() });
      el.dataset.priceFilled = '1';
    });
  };

  /* ---------- Ленивая загрузка данных (каталог 641 КБ не грузим на каждой странице) ---------- */
  const loadScript = (src) => {
    if (document.querySelector(`script[src="${src}"]`)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  };
  let catalog = window.GRAAL_CATALOG || null;
  let byId = new Map();
  const rebuildById = () => { byId = new Map((catalog?.products || []).map((p) => [p.id, p])); };
  rebuildById();
  let catalogPromise = null;
  const ensureCatalog = () => {
    if (catalog) return Promise.resolve(catalog);
    if (!catalogPromise) {
      catalogPromise = loadScript(BASE + 'assets/js/catalog-data.js').then(() => {
        catalog = window.GRAAL_CATALOG || null;
        rebuildById();
        return catalog;
      });
    }
    return catalogPromise;
  };
  let worksPromise = null;
  const ensureWorks = () => {
    if (window.GRAAL_WORKS) return Promise.resolve(window.GRAAL_WORKS);
    if (!worksPromise) {
      worksPromise = loadScript(BASE + 'assets/js/works-data.js').then(() => window.GRAAL_WORKS);
    }
    return worksPromise;
  };

  /* ---------- Шапка и мобильное меню ---------- */
  const header = $('.site-header');
  const onScroll = () => header && header.classList.toggle('is-solid', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = $('#burger, .burger, [data-menu-toggle]');
  const nav = $('#nav, .mobile-nav');
  const navMeta = $('#navMeta');
  const refreshBodyLock = () => {
    const locked = !!(nav?.classList.contains('is-open') || document.querySelector('.modal.is-open') || document.querySelector('.lightbox.is-open'));
    document.body.classList.toggle('is-locked', locked);
    document.body.style.overflow = locked ? 'hidden' : '';
  };
  const setMenu = (open) => {
    if (!burger || !nav) return;
    burger.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    navMeta?.classList.toggle('is-open', open);
    refreshBodyLock();
  };
  if (burger && nav) {
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 960) setMenu(false); });
  }

  /* ---------- Модальные окна ---------- */
  const openModal = (id) => {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    refreshBodyLock();
    const close = $('.modal__close', m);
    if (close) close.focus();
  };
  const closeModals = () => {
    $$('.modal.is-open').forEach((m) => { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); });
    refreshBodyLock();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    setMenu(false);
    closeModals();
  });

  /* ---------- Быстрый просмотр модели ---------- */
  const fillQuick = (p) => {
    const box = $('#modalQuick .quick');
    if (!box || !p) return;
    $('#quickImg').src = BASE + p.images[0].src;
    $('#quickImg').alt = p.images[0].alt;
    $('#quickCode').textContent = p.code;
    $('#quickTitle').textContent = modelTitle(p);
    $('#quickMeta').textContent = `${p.term} · ${priceLabel(p)}`;
    $('#quickList').innerHTML = p.includes.map((x) => `<li>${esc(x)}</li>`).join('');
    $('#quickOpen').href = BASE + 'models/' + p.id + '/';
    $('#quickRequest').dataset.product = p.code;
  };

  /* ---------- Подбор модели ---------- */
  let quiz = { purpose: '', kind: '', mood: '' };
  const quizSteps = $$('[data-quiz-step]');
  const showQuizStep = (n) => {
    quizSteps.forEach((el) => { el.hidden = Number(el.dataset.quizStep) !== n; });
    const bar = $('#quizProgress');
    if (bar) bar.textContent = `Шаг ${n} из 3`;
  };
  const showQuizResult = async () => {
    await ensureCatalog();
    const products = (catalog?.products || []).slice();
    let pool = products;
    if (quiz.kind === 'vertical') pool = products.filter((p) => p.category === 'vertical');
    else if (quiz.kind === 'horizontal') pool = products.filter((p) => p.category === 'horizontal');
    else if (quiz.kind === 'carved') pool = products.filter((p) => p.category === 'carved');
    if (quiz.purpose === 'double') pool = pool.filter((p) => p.category === 'horizontal' || p.code.startsWith('Р-'));
    if (quiz.mood === 'classic') pool = pool.filter((p) => p.category !== 'carved');
    if (quiz.mood === 'carved') pool = pool.filter((p) => p.category === 'carved');
    if (!pool.length) pool = products;
    const picks = pool.filter((_, i) => i % Math.max(1, Math.floor(pool.length / 3)) === 0).slice(0, 3);
    const box = $('#quizResults');
    if (box) box.innerHTML = picks.map(cardHTML).join('');
    showQuizStep(4);
    goal('quiz_gotovo');
  };

  /* ---------- Сравнение моделей ---------- */
  let compare = [];
  const tray = $('#compareTray');
  const syncCompare = () => {
    if (tray) {
      tray.classList.toggle('is-visible', compare.length > 0);
      const list = $('#compareItems');
      if (list) list.innerHTML = compare.map((id) => {
        const p = byId.get(id);
        return `<span class="compare-tray__item">${esc(p?.code || id)} <button type="button" data-compare-remove="${esc(id)}" aria-label="Убрать ${esc(p?.code || id)}">×</button></span>`;
      }).join('');
      const cnt = $('#compareCount'); if (cnt) cnt.textContent = String(compare.length);
    }
    $$('button[data-compare]').forEach((b) => {
      b.setAttribute('aria-pressed', String(compare.includes(b.dataset.compare)));
    });
  };
  if (tray) syncCompare();

  /* ---------- Каталог 428 моделей ---------- */
  const grid = $('#catalogGrid');
  let catState = { cat: 'all', q: '', limit: 36 };
  function cardHTML(p) {
    return `<article class="mcard" data-product-card data-quick-view="${esc(p.id)}" data-id="${esc(p.id)}" data-cat="${esc(p.category)}" data-code="${esc(p.code)}" data-name="${esc(p.name)}">
      <div class="mcard__media">
        <img src="${esc(BASE + p.images[0].src)}" alt="${esc(p.images[0].alt)}" loading="lazy" width="520" height="760">
        <span class="mcard__code">${esc(p.code)}</span>
      </div>
      <div class="mcard__body">
        <h3 class="mcard__title"><a href="${esc(BASE)}models/${esc(p.id)}/">${esc(modelTitle(p))}</a></h3>
        <div class="mcard__foot">
          <span class="mcard__price" data-price-from>${esc(priceLabel(p))}</span>
          <button type="button" class="mcard__compare" data-compare="${esc(p.id)}" aria-pressed="${compare.includes(p.id)}">≡ Сравнить</button>
        </div>
      </div>
    </article>`;
  }
  const updateChips = () => {
    const box = $('#activeChips');
    if (!box) return;
    const chips = [];
    if (catState.q) chips.push(`<span class="chip">Поиск: ${esc(catState.q)} <button type="button" data-clear="q" aria-label="Сбросить поиск">×</button></span>`);
    if (catState.cat !== 'all') chips.push(`<span class="chip">${esc(catState.cat === 'vertical' ? 'Вертикальные' : catState.cat === 'horizontal' ? 'Горизонтальные' : 'Резные')} <button type="button" data-clear="cat" aria-label="Сбросить категорию">×</button></span>`);
    box.innerHTML = chips.join('');
    box.hidden = chips.length === 0;
  };
  const syncControls = () => {
    $$('[data-cat-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.catTab === catState.cat));
  };
  function filtered() {
    let list = (catalog?.products || []).slice();
    if (catState.cat !== 'all') list = list.filter((p) => p.category === catState.cat);
    const q = catState.q.trim().toLowerCase();
    if (q) list = list.filter((p) => [p.code, modelTitle(p), priceLabel(p)].join(' ').toLowerCase().includes(q));
    return list;
  }
  function renderCatalog(reset = false) {
    if (!grid) return;
    if (reset) catState.limit = 36;
    const list = filtered();
    grid.innerHTML = list.slice(0, catState.limit).map(cardHTML).join('');
    const cnt = $('#catalogCount');
    if (cnt) cnt.innerHTML = `Показано <strong>${Math.min(list.length, catState.limit)}</strong> моделей`;
    const empty = $('#catalogEmpty'); if (empty) empty.hidden = list.length > 0;
    const more = $('#catalogMore'); if (more) more.hidden = list.length <= catState.limit;
    updateChips(); syncControls();
  }
  let catSearch = null;
  if (grid) {
    const params = new URLSearchParams(location.search);
    if (params.has('cat')) catState.cat = params.get('cat');
    if (params.has('q')) catState.q = params.get('q');
    catSearch = $('#catSearch');
    if (catSearch) { catSearch.value = catState.q; catSearch.addEventListener('input', () => { catState.q = catSearch.value; renderCatalog(true); }); }
    ensureCatalog().then(() => renderCatalog(true));
  }

  /* ---------- Подстановка модели в форму ---------- */
  let lastProduct = '';
  const setProduct = (code) => {
    lastProduct = code || '';
    const field = $('#f-comment') || $('form textarea');
    if (field) field.value = `Интересует модель ${code}. Подскажите стоимость и сроки.`;
    closeModals();
    const req = $('#request') || $('form');
    if (req) req.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => { const n = $('#f-name'); if (n) n.focus({ preventScroll: true }); }, 450);
  };

  /* ---------- Единый делегированный обработчик кликов (было 6 document.addEventListener('click')) ---------- */
  document.addEventListener('click', async (e) => {
    // Модалки: закрытие и открытие
    if (e.target.closest('[data-modal-close]') || e.target.classList.contains('modal')) closeModals();
    const trigger = e.target.closest('[data-modal]');
    if (trigger && !e.target.closest('[data-quick-view]')) openModal('modal-' + trigger.dataset.modal);

    // Цели Метрики: клики по контактам
    const contact = e.target.closest('a[href^="tel:"], a[href*="max.ru"], a[href*="vk.com"]');
    if (contact) {
      const href = contact.getAttribute('href') || '';
      if (href.startsWith('tel:')) goal('zvonok');
      else if (href.includes('max.ru')) goal('max');
      else goal('vk');
    }

    // Быстрый просмотр
    const q = e.target.closest('[data-quick-view]');
    if (q) {
      if (e.target.closest('[data-compare]')) return;
      const link = e.target.closest('a');
      if (link && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1)) return;
      if (link) e.preventDefault();
      await ensureCatalog();
      const p = byId.get(q.dataset.quickView);
      if (p) { fillQuick(p); openModal('modalQuick'); }
      return;
    }

    // Подбор модели (квиз)
    const quizOpen = e.target.closest('[data-quiz-open]');
    if (quizOpen) { quiz = { purpose:'', kind:'', mood:'' }; showQuizStep(1); openModal('modalQuiz'); goal('quiz_start'); return; }
    const quizOpt = e.target.closest('[data-quiz-opt]');
    if (quizOpt) {
      const step = Number(quizOpt.closest('[data-quiz-step]').dataset.quizStep);
      const group = ['purpose', 'kind', 'mood'][step - 1];
      quiz[group] = quizOpt.dataset.quizOpt;
      $$('[data-quiz-opt]', quizOpt.closest('[data-quiz-step]')).forEach((b) => b.classList.toggle('is-selected', b === quizOpt));
      if (step < 3) showQuizStep(step + 1); else await showQuizResult();
      return;
    }

    // Сравнение
    const cmpBtn = e.target.closest('button[data-compare]');
    if (cmpBtn) {
      const id = cmpBtn.dataset.compare;
      if (compare.includes(id)) compare = compare.filter((x) => x !== id);
      else if (compare.length < 3) compare.push(id);
      else compare = [...compare.slice(1), id];
      if (!catalog) await ensureCatalog();
      syncCompare();
      return;
    }
    const cmpRemove = e.target.closest('[data-compare-remove]');
    if (cmpRemove) { compare = compare.filter((x) => x !== cmpRemove.dataset.compareRemove); syncCompare(); return; }
    if (e.target.closest('[data-compare-open]')) {
      await ensureCatalog();
      syncCompare();
      const box = $('#compareBody');
      if (box) box.innerHTML = compare.map((id) => {
        const p = byId.get(id); if (!p) return '';
        return `<div><img class="compare-item__img" src="${esc(BASE + p.images[0].src)}" alt="${esc(p.images[0].alt)}" loading="lazy"><h4 class="compare-item__title">${esc(modelTitle(p))}</h4><a class="link-arrow" href="${esc(BASE)}models/${esc(p.id)}/">Открыть карточку</a></div>`;
      }).join('');
      openModal('modalCompare');
      return;
    }

    // Каталог: вкладки, чипы, «показать ещё», сброс
    const tab = e.target.closest('[data-cat-tab]');
    if (tab) { catState.cat = tab.dataset.catTab; renderCatalog(true); return; }
    const clear = e.target.closest('[data-clear]');
    if (clear) {
      const k = clear.dataset.clear;
      catState[k] = k === 'cat' ? 'all' : '';
      if (k === 'q' && catSearch) catSearch.value = '';
      renderCatalog(true); return;
    }
    if (e.target.closest('#catalogMoreBtn')) { catState.limit += 48; renderCatalog(); return; }
    if (e.target.closest('#catalogReset')) {
      catState = { cat:'all', q:'', limit:36 };
      if (catSearch) catSearch.value = '';
      renderCatalog(true); return;
    }

    // Подстановка модели в форму
    const prod = e.target.closest('[data-product]');
    if (prod) setProduct(prod.dataset.product);
  });

  /* ---------- Валидация и отправка формы ---------- */
  const forms = $$('form[data-request-form]');
  forms.forEach((form) => {
    const status = $('#formStatus', form) || $('.form-status', form);
    const show = (msg, ok = false) => {
      if (!status) return;
      status.textContent = msg;
      status.className = 'form-status ' + (ok ? 'is-ok' : 'is-error');
      status.setAttribute('role', ok ? 'status' : 'alert');
    };
    const err = (field, text) => {
      if (field) field.setAttribute('aria-invalid', text ? 'true' : 'false');
      const box = field?.closest('.field')?.querySelector('.field__err');
      if (box) box.textContent = text || '';
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.querySelector('.hp-field')?.value) return;
      const name = form.querySelector('[name="name"], #f-name');
      const phone = form.querySelector('[name="phone"], [name="tel"], #f-phone');
      const comment = form.querySelector('textarea, [name="comment"]');
      const consent = form.querySelector('input[type="checkbox"]:not(.hp-field)');
      const nameVal = (name?.value || '').trim();
      const phoneVal = (phone?.value || '').trim();
      const digits = phoneVal.replace(/\D/g, '');
      err(name, ''); err(phone, '');
      if (nameVal.length < 2) {
        err(name, 'Укажите имя — хотя бы два символа');
        show('Укажите ваше имя, чтобы мы знали, как к вам обращаться');
        name?.focus(); return;
      }
      if (!digits) {
        err(phone, 'Укажите номер телефона');
        show('Укажите номер телефона, чтобы мы могли перезвонить');
        phone?.focus(); return;
      }
      if (digits.length < 10) {
        err(phone, 'Проверьте номер телефона: нужно не меньше 10 цифр');
        show('Проверьте номер телефона: нужно не меньше 10 цифр');
        phone?.focus(); return;
      }
      if (consent && !consent.checked) {
        show('Нужно согласие на обработку персональных данных');
        consent.focus(); return;
      }
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      const payload = {
        name: nameVal, phone: '+7' + digits, phone_digits: digits,
        location: form.querySelector('[name="location"]')?.value || '',
        comment: (comment?.value || '').trim(),
        product: form.dataset.product || lastProduct || '',
        page: location.href,
        source: utmText(),
        referrer: document.referrer || '',
        _subject: 'Заявка с сайта «ГраалЬ»',
      };
      const endpoint = form.dataset.endpoint || FORMS_ENDPOINT;
      const post = async (url) => {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        // send.php сообщает ok=false, если заявка не попала ни в лог, ни в письмо
        try {
          const body = await res.json();
          if (body && body.ok === false) throw new Error('rejected');
        } catch (e) {
          if (e.message === 'rejected') throw e;
          // ответ не JSON (FormSubmit) — считаем, что заявка принята
        }
        return res;
      };
      goal('zayavka_otpravlena');
      try {
        let res;
        try {
          res = await post(endpoint);
          if (!res.ok) throw new Error('HTTP ' + res.status);
        } catch (primary) {
          // Свой send.php недоступен (ещё не выложен или хостинг без PHP) —
          // дублируем заявку на FormSubmit, чтобы она точно дошла.
          res = await post(FORMS_ENDPOINT_FALLBACK);
          if (!res.ok) throw new Error('HTTP ' + res.status);
        }
        show('Спасибо! Заявка отправлена — мы скоро перезвоним и рассчитаем стоимость.', true);
        goal('zayavka_prinyata');
        form.reset();
        err(name, ''); err(phone, '');
      } catch {
        show('Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам: ' + PHONE_TEXT, false);
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  });

  /* ---------- Карусели (прокрутка ленты) ---------- */
  $$('[data-svc], [data-rev]').forEach((root) => {
    const track = $('[data-svc-track], [data-rev-track]', root);
    const item = $('.svc-card, .review-card', root);
    const next = $('[data-svc-next], [data-rev-next]', root);
    const prev = $('[data-svc-prev], [data-rev-prev]', root);
    const dots = $('[data-svc-dots], [data-rev-dots]', root);
    if (!track || !item) return;
    const stepPx = () => item.getBoundingClientRect().width + 20;
    const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
    const pageCount = () => Math.max(1, Math.ceil(maxScroll() / Math.max(1, stepPx())) + 1);
    const sync = () => {
      const s = Math.round(track.scrollLeft);
      const max = maxScroll();
      if (prev) prev.disabled = s <= 2;
      if (next) next.disabled = s >= max - 2;
      const step = Math.round(s / Math.max(1, stepPx()));
      if (dots) $$('button', dots).forEach((b, i) => b.classList.toggle('is-active', i === step));
    };
    const go = (n) => {
      const target = Math.max(0, Math.min(pageCount() - 1, n)) * stepPx();
      track.scrollTo({ left: target, behavior: 'smooth' });
    };
    const buildDots = () => {
      if (!dots) return;
      const n = pageCount();
      dots.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" aria-label="Слайд ${i+1}"${i===0?' class="is-active"':''}></button>`).join('');
      $$('button', dots).forEach((b, i) => b.addEventListener('click', () => go(i)));
    };
    next?.addEventListener('click', () => go(Math.round(track.scrollLeft / Math.max(1, stepPx())) + 1));
    prev?.addEventListener('click', () => go(Math.round(track.scrollLeft / Math.max(1, stepPx())) - 1));
    track.addEventListener('scroll', sync, { passive: true });
    buildDots(); sync();
    window.addEventListener('resize', () => { buildDots(); sync(); });
  });

  /* ---------- Галерея работ и лайтбокс ---------- */
  const wg = $('[data-wg-grid], .wg-grid, [data-gallery-grid]');
  let lbList = [], lbIdx = 0, lbTrigger = null;
  const lb = $('#lightbox, [data-lightbox]');
  const lbRender = () => {
    if (!lb) return;
    const item = lbList[lbIdx]; if (!item) return;
    const img = $('.lightbox__img', lb);
    img.src = item.full; img.alt = item.alt;
    const c = $('.lightbox__counter', lb); if (c) c.textContent = `${lbIdx + 1} / ${lbList.length}`;
    const cap = $('.lightbox__caption', lb); if (cap) cap.textContent = item.title;
  };
  const lbOpen = (list, idx, trigger) => { lbList = list; lbIdx = idx; lbTrigger = trigger; lbRender(); lb?.classList.add('is-open'); lb?.setAttribute('aria-hidden','false'); refreshBodyLock(); $('.lightbox__close', lb)?.focus(); };
  const lbClose = () => { lb?.classList.remove('is-open'); lb?.setAttribute('aria-hidden','true'); refreshBodyLock(); lbTrigger?.focus(); };
  if (wg && lb) {
    ensureWorks().then(() => {
      const works = window.GRAAL_WORKS?.items || [];
      const applyFilter = (f, updateUrl = true) => {
        const btn = $$('[data-filter]').find((x) => x.dataset.filter === f);
        $$('[data-filter]').forEach((x) => x.classList.toggle('is-active', x === btn));
        const list = f === 'all' ? works : works.filter((w) => w.category === f);
        wg.innerHTML = list.map((w) => `<figure class="work-card" data-cat="${esc(w.category)}"><a href="${esc(BASE + w.full)}" data-lightbox-item="${esc(w.id)}"><img src="${esc(BASE + w.thumb)}" alt="${esc(w.alt)}" loading="lazy" width="${w.width}" height="${w.height}"><figcaption>${esc(w.title)}</figcaption></a></figure>`).join('');
        const c = $('[data-wg-count], [data-gallery-count], .works-toolbar__count');
        if (c) c.textContent = String(list.length);
        const h = $('[data-wg-heading]');
        if (h) h.textContent = btn?.dataset.label || (f === 'all' ? 'Все работы' : btn?.textContent.replace(/\s*\d+\s*$/, '').trim() || '');
        const emp = $('[data-wg-empty], [data-gallery-empty]'); if (emp) emp.hidden = list.length > 0;
        if (updateUrl) {
          const u = new URL(location.href);
          if (f === 'all') u.searchParams.delete('cat'); else u.searchParams.set('cat', f);
          history.replaceState(null, '', u.pathname + u.search + u.hash);
        }
      };
      $$('[data-filter]').forEach((b) => b.addEventListener('click', () => applyFilter(b.dataset.filter)));
      const initialCat = new URLSearchParams(location.search).get('cat');
      const initialBtn = $$('[data-filter]').find((b) => b.dataset.filter === initialCat) || $$('[data-filter]')[0];
      if (initialBtn) applyFilter(initialBtn.dataset.filter, false);
      wg.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-lightbox-item]');
        if (!a) return;
        e.preventDefault();
        const visible = $$('a[data-lightbox-item]', wg);
        const list = visible.map((x) => {
          const w = works.find((y) => y.id === x.dataset.lightboxItem);
          return w ? { ...w, full: BASE + w.full, thumb: BASE + w.thumb } : null;
        }).filter(Boolean);
        lbOpen(list, visible.indexOf(a), a);
      });
      $('.lightbox__nav--next', lb)?.addEventListener('click', () => { lbIdx = (lbIdx + 1) % lbList.length; lbRender(); });
      $('.lightbox__nav--prev', lb)?.addEventListener('click', () => { lbIdx = (lbIdx - 1 + lbList.length) % lbList.length; lbRender(); });
      $('.lightbox__close', lb)?.addEventListener('click', lbClose);
      lb.addEventListener('click', (e) => { if (e.target === lb) lbClose(); });
      document.addEventListener('keydown', (e) => {
        if (!lb.classList.contains('is-open')) return;
        if (e.key === 'Escape') lbClose();
        if (e.key === 'ArrowRight') { lbIdx = (lbIdx + 1) % lbList.length; lbRender(); }
        if (e.key === 'ArrowLeft') { lbIdx = (lbIdx - 1 + lbList.length) % lbList.length; lbRender(); }
      });
    });
  }

  /* ---------- Переключатель адресов на карте ---------- */
  $$('[data-map]').forEach((tab) => tab.addEventListener('click', () => {
    $$('[data-map]').forEach((x) => { x.classList.toggle('is-active', x === tab); x.setAttribute('aria-selected', String(x === tab)); });
    const frame = $('#yandexMap, iframe[src*="map"]');
    if (frame && tab.dataset.mapUrl) frame.src = tab.dataset.mapUrl;
    const label = $('#mapCaption, #mapLabel');
    if (label) label.textContent = tab.dataset.mapCaption || tab.dataset.mapLabel || tab.textContent.trim();
    const link = $('#mapLink');
    if (link && tab.dataset.mapLink) link.href = tab.dataset.mapLink;
    if (frame) frame.title = 'Карта: ' + (tab.dataset.mapCaption || tab.textContent.trim());
  }));

  /* ---------- Воронка: цены «от» на статичных карточках ---------- */
  fillPrices();
})();
