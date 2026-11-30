/* ГраалЬ — интерактив без зависимостей */
(function () {
  "use strict";

  /* ---------- Шапка: тень при прокрутке ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Мобильное меню ---------- */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");

  function closeMenu() {
    if (!nav || !burger) return;
    nav.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Открыть меню");
    document.body.classList.remove("is-locked");
  }

  if (burger && nav) {
    burger.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", String(isOpen));
      burger.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
      document.body.classList.toggle("is-locked", isOpen);
    });

    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        closeMenu();
        burger.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 960) closeMenu();
    });
  }

  /* ---------- Фильтр каталога ---------- */
  var filters = Array.prototype.slice.call(document.querySelectorAll(".filter"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".catalog-card"));

  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-filter");

      filters.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      cards.forEach(function (card) {
        var match = value === "all" || card.getAttribute("data-category") === value;
        card.hidden = !match;
      });
    });
  });

  /* ---------- «Узнать цену» — подставить модель в форму ---------- */
  var commentField = document.getElementById("f-comment");
  var nameField = document.getElementById("f-name");

  Array.prototype.forEach.call(document.querySelectorAll("[data-product]"), function (btn) {
    btn.addEventListener("click", function () {
      var product = btn.getAttribute("data-product");
      if (commentField) {
        commentField.value = "Здравствуйте! Интересует «" + product + "». Подскажите, пожалуйста, стоимость.";
      }
      var request = document.getElementById("request");
      if (request && request.scrollIntoView) {
        request.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (nameField) window.setTimeout(function () { nameField.focus({ preventScroll: true }); }, 600);
    });
  });

  /* ---------- Форма: валидация и отправка заявки на почту ---------- */
  var form = document.getElementById("request-form");
  var status = document.getElementById("formStatus");

  function digits(value) {
    return (value || "").replace(/\D/g, "");
  }

  function showError(field, message) {
    field.classList.add("is-invalid");
    field.setAttribute("aria-invalid", "true");
    if (status) {
      status.textContent = message;
      status.className = "form-status is-visible is-error";
    }
  }

  function clearError(field) {
    field.classList.remove("is-invalid");
    field.removeAttribute("aria-invalid");
  }

  if (form) {
    var nameInput = form.querySelector('[name="name"]');
    var phoneInput = form.querySelector('[name="phone"]');
    var placeSelect = form.querySelector('[name="place"]');
    var consent = form.querySelector('[name="consent"]') || document.getElementById("f-consent");

    [nameInput, phoneInput].forEach(function (input) {
      if (!input) return;
      input.addEventListener("input", function () { clearError(input); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = (nameInput.value || "").trim();
      var phone = digits(phoneInput.value);
      var place = placeSelect ? placeSelect.value : "petushki";
      var comment = (commentField.value || "").trim();
      var placeLabel = place === "pokrov" ? "Покров" : place === "other" ? "другой район" : "Петушки";

      if (name.length < 2) {
        showError(nameInput, "Укажите имя — хотя бы два символа.");
        nameInput.focus();
        return;
      }
      if (phone.length < 10) {
        showError(phoneInput, "Проверьте номер телефона — не хватает цифр.");
        phoneInput.focus();
        return;
      }
      if (consent && !consent.checked) {
        if (status) {
          status.textContent = "Нужно согласие на обработку персональных данных.";
          status.className = "form-status is-visible is-error";
        }
        consent.focus();
        return;
      }

      var phoneFormatted = phone.charAt(0) === "8" ? "7" + phone.slice(1) : phone;
      if (phoneFormatted.charAt(0) !== "7") phoneFormatted = "7" + phoneFormatted;

      var text = "Здравствуйте! Меня зовут " + name + ".\n" +
        "Кладбище: " + placeLabel + ".\n" +
        "Интересует: " + (comment || "памятник из гранита") + ".\n" +
        "Телефон: +" + phoneFormatted;

      /* Заявка приходит на почту мастерской через сервис formsubmit.co.
         Первое письмо после подключения нужно подтвердить — оно придёт на этот адрес. */
      var endpoint = "https://formsubmit.co/ajax/Ravrilov.mixail2015@mail.ru";
      var submitBtn = form.querySelector('button[type="submit"]');

      if (status) {
        status.textContent = "Отправляем заявку…";
        status.className = "form-status is-visible";
      }
      if (submitBtn) submitBtn.disabled = true;

      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          name: name,
          phone: "+" + phoneFormatted,
          message: text,
          place: placeLabel,
          _subject: "Заявка с сайта ГраалЬ — " + name,
          _template: "table"
        })
      }).then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      }).then(function () {
        if (status) {
          status.textContent = "Спасибо! Заявка отправлена — перезвоним в рабочее время.";
          status.className = "form-status is-visible";
        }
        form.reset();
      }).catch(function () {
        if (status) {
          status.textContent = "Не удалось отправить заявку. Позвоните: +7 (964) 699-00-16 " +
            "или напишите на Ravrilov.mixail2015@mail.ru.";
          status.className = "form-status is-visible is-error";
        }
      }).then(function () {
        if (submitBtn) submitBtn.disabled = false;
      });
    });
  }

  /* ---------- Подсветка активного пункта меню при прокрутке ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav a[href^='#']"));
  var navItems = navLinks
    .map(function (a) {
      var el = document.getElementById(a.getAttribute("href").slice(1));
      return el ? { link: a, el: el } : null;
    })
    .filter(Boolean);

  if (navItems.length) {
    var navTick = false;

    var syncNav = function () {
      navTick = false;
      var probe = window.scrollY + window.innerHeight * 0.3;
      var current = null;
      navItems.forEach(function (item) {
        var box = item.el.getBoundingClientRect();
        var top = box.top + window.scrollY;
        var bottom = top + Math.min(box.height, window.innerHeight * 0.9);
        if (top <= probe && probe < bottom) current = item;
      });
      navLinks.forEach(function (a) { a.classList.toggle("is-current", !!current && a === current.link); });
    };

    var requestNav = function () {
      if (navTick) return;
      navTick = true;
      window.requestAnimationFrame(syncNav);
    };

    window.addEventListener("scroll", requestNav, { passive: true });
    window.addEventListener("resize", requestNav);
    window.addEventListener("load", requestNav);
    syncNav();
  }

  /* ---------- Появление блоков при прокрутке ---------- */
  var revealSelectors = [
    ".section-head",
    ".svc",
    ".formats",
    ".start",
    ".adv-band",
    ".catalog-grid",
    ".need-grid",
    ".workgallery",
    ".works-toolbar",
    ".wg-grid",
    ".promo-inner",
    ".steps",
    ".faq-grid",
    ".contact-grid",
    ".contacts-map",
    ".reviews-head",
    ".rev"
  ].join(", ");

  /* ---------- Яндекс Карта: переключение адресов ---------- */
  var mapFrame = document.getElementById("yandexMap");
  var mapCaption = document.getElementById("mapCaption");
  var mapLink = document.getElementById("mapLink");
  var mapTabs = Array.prototype.slice.call(document.querySelectorAll(".map-tab"));
  var MAPS = {
    petushki: {
      src: "https://yandex.ru/map-widget/v1/?ll=39.4675%2C55.9314&z=16&pt=39.4675%2C55.9314%2Cpm2rdm&l=map",
      caption: "Петушки, ул. Ленина, д.\u00a09",
      href: "https://yandex.ru/maps/?text=%D0%9F%D0%B5%D1%82%D1%83%D1%88%D0%BA%D0%B8%2C%20%D1%83%D0%BB.%20%D0%9B%D0%B5%D0%BD%D0%B8%D0%BD%D0%B0%209"
    },
    pokrov: {
      src: "https://yandex.ru/map-widget/v1/?ll=39.1689%2C55.9200&z=16&pt=39.1689%2C55.9200%2Cpm2rdm&l=map",
      caption: "Покров, ул. 3-го Интернационала, д.\u00a064В — гаражи напротив старого кладбища",
      href: "https://yandex.ru/maps/?text=%D0%9F%D0%BE%D0%BA%D1%80%D0%BE%D0%B2%2C%20%D1%83%D0%BB.%203-%D0%B3%D0%BE%20%D0%98%D0%BD%D1%82%D0%B5%D1%80%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D0%B0%2064%D0%92"
    },
    ceh: {
      src: "https://yandex.ru/map-widget/v1/?ll=39.4325%2C55.9391&z=16&pt=39.4325%2C55.9391%2Cpm2rdm&l=map",
      caption: "Петушки, ул. Ленковой, д.\u00a046 — производственный цех",
      href: "https://yandex.ru/maps/?text=%D0%9F%D0%B5%D1%82%D1%83%D1%88%D0%BA%D0%B8%2C%20%D1%83%D0%BB%D0%B8%D1%86%D0%B0%20%D0%9B%D0%B5%D0%BD%D0%BA%D0%BE%D0%B2%D0%BE%D0%B9%2C%2046"
    }
  };
  function setMap(key) {
    var cfg = MAPS[key];
    if (!cfg || !mapFrame) return;
    if (mapFrame.getAttribute("src") !== cfg.src) mapFrame.setAttribute("src", cfg.src);
    if (mapCaption) mapCaption.innerHTML = cfg.caption;
    if (mapLink) mapLink.setAttribute("href", cfg.href);
    mapTabs.forEach(function (b) {
      var active = b.getAttribute("data-map") === key;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
  }
  mapTabs.forEach(function (btn) {
    btn.addEventListener("click", function () { setMap(btn.getAttribute("data-map")); });
  });
  // клик по адресу в карточках — подсветить нужный таб
  Array.prototype.forEach.call(document.querySelectorAll(".contact-card a[href*='yandex.ru/maps']"), function (a) {
    a.addEventListener("click", function () {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("%D0%9B%D0%B5%D0%BD%D0%BA%D0%BE%D0%B2%D0%BE%D0%B9") !== -1) setMap("ceh");
      else if (href.indexOf("Покров") !== -1) setMap("pokrov");
      else if (href.indexOf("Петушки") !== -1) setMap("petushki");
    });
  });

  var blocks = Array.prototype.slice.call(document.querySelectorAll(revealSelectors));

  if ("IntersectionObserver" in window && blocks.length) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    blocks.forEach(function (el) {
      el.classList.add("reveal");
      io.observe(el);
    });
  } else {
    blocks.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Год в подвале ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();

// Compact need modals
(function(){
  var cards = document.querySelectorAll('.need-compact');
  var modals = document.querySelectorAll('.need-modal');
  function openModal(id){
    var dlg = document.getElementById('modal-'+id);
    if(dlg && dlg.showModal) dlg.showModal();
    else if(dlg) dlg.setAttribute('open','');
    document.body.style.overflow='hidden';
  }
  function closeModal(dlg){
    if(dlg.close) dlg.close();
    else dlg.removeAttribute('open');
    document.body.style.overflow='';
  }
  cards.forEach(function(card){
    card.addEventListener('click', function(){ openModal(card.getAttribute('data-modal')); });
    card.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); openModal(card.getAttribute('data-modal')); }});
    card.setAttribute('tabindex','0');
    card.setAttribute('role','button');
  });
  modals.forEach(function(dlg){
    var closeBtn = dlg.querySelector('.need-modal__close');
    if(closeBtn) closeBtn.addEventListener('click', function(){ closeModal(dlg); });
    dlg.addEventListener('click', function(e){
      var rect = dlg.getBoundingClientRect();
      if(e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom){
        closeModal(dlg);
      }
    });
    dlg.addEventListener('close', function(){ document.body.style.overflow=''; });
  });
})();

/* ---------- Лайтбокс: один экземпляр на страницу ---------- */
(function () {
  var box = null, img, caption, counter, links = [], current = 0, lastFocus = null;

  function ensure() {
    if (box) return;
    box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Просмотр работы");
    box.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Закрыть">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>' +
      "</button>" +
      '<button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Предыдущая работа">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>' +
      "</button>" +
      '<figure class="lightbox__figure"><img class="lightbox__img" alt=""></figure>' +
      '<button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Следующая работа">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>' +
      "</button>" +
      '<p class="lightbox__caption" aria-live="polite"></p>' +
      '<p class="lightbox__counter" aria-live="polite"></p>';
    document.body.appendChild(box);

    img = box.querySelector(".lightbox__img");
    caption = box.querySelector(".lightbox__caption");
    counter = box.querySelector(".lightbox__counter");

    box.querySelector(".lightbox__close").addEventListener("click", close);
    box.querySelector(".lightbox__nav--prev").addEventListener("click", function () { show(current - 1); });
    box.querySelector(".lightbox__nav--next").addEventListener("click", function () { show(current + 1); });

    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.classList.contains("lightbox__figure")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (!box.classList.contains("is-open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });

    var startX = null;
    box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 45) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  }

  function show(index) {
    if (!links.length) return;
    current = (index + links.length) % links.length;
    var link = links[current];
    var thumb = link.querySelector("img");
    img.src = link.getAttribute("href");
    img.alt = thumb ? thumb.alt : "";
    counter.textContent = (current + 1) + " / " + links.length;
  }

  function open(index) {
    ensure();
    lastFocus = document.activeElement;
    show(index);
    box.classList.add("is-open");
    document.body.classList.add("is-locked");
    box.querySelector(".lightbox__close").focus();
  }

  function close() {
    if (!box) return;
    box.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* Привязывает лайтбокс к текущему набору ссылок (вызывать после смены фильтра) */
  window.bindLightbox = function (selector) {
    ensure();
    links = Array.prototype.slice.call(document.querySelectorAll(selector));
    links.forEach(function (link, i) {
      if (link.dataset.lbBound) return;
      link.dataset.lbBound = "1";
      link.addEventListener("click", function (e) {
        e.preventDefault();
        open(links.indexOf(link));
      });
    });
    if (box.classList.contains("is-open") && current >= links.length) show(0);
    return { count: links.length };
  };
})();

/* ---------- Карусель работ на главной ---------- */
(function () {
  var root = document.querySelector("[data-workgallery]");
  if (!root) return;

  var track = root.querySelector("[data-wg-track]");
  var prev = root.querySelector("[data-wg-prev]");
  var next = root.querySelector("[data-wg-next]");
  var bar = root.querySelector("[data-wg-progress]");
  var filters = Array.prototype.slice.call(root.querySelectorAll(".wg-filter"));
  var allSlides = Array.prototype.slice.call(root.querySelectorAll(".wg-slide"));
  var LINK_SEL = "[data-workgallery] .wg-slide:not([hidden]) .wg-slide__link";

  function step() {
    var slide = track.querySelector(".wg-slide:not([hidden])");
    if (!slide) return 0;
    var gap = parseFloat(getComputedStyle(track).columnGap || 16) || 16;
    return slide.getBoundingClientRect().width + gap;
  }

  function update() {
    var max = track.scrollWidth - track.clientWidth;
    var ratio = max > 0 ? track.scrollLeft / max : 0;
    if (bar) bar.style.width = (max > 0 ? 14 + ratio * 86 : 100) + "%";
    if (prev) prev.disabled = track.scrollLeft <= 2;
    if (next) next.disabled = track.scrollLeft >= max - 2;
    root.classList.toggle("is-start", track.scrollLeft <= 2);
    root.classList.toggle("is-end", track.scrollLeft >= max - 2);
  }

  function go(dir) { track.scrollBy({ left: dir * step(), behavior: "smooth" }); }

  if (prev) prev.addEventListener("click", function () { go(-1); });
  if (next) next.addEventListener("click", function () { go(1); });
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);

  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-filter");
      filters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });
      allSlides.forEach(function (slide) {
        var match = value === "all" || slide.getAttribute("data-cat") === value;
        slide.hidden = !match;
      });
      track.scrollTo({ left: 0 });
      window.bindLightbox(LINK_SEL);
      window.setTimeout(update, 60);
    });
  });

  // перетаскивание мышью
  var down = false, startX = 0, startScroll = 0, moved = false;
  track.addEventListener("mousedown", function (e) {
    if (e.button !== 0) return;
    down = true; moved = false; startX = e.pageX; startScroll = track.scrollLeft;
  });
  window.addEventListener("mousemove", function (e) {
    if (!down) return;
    var dx = e.pageX - startX;
    if (Math.abs(dx) > 4 && !moved) {
      moved = true;
      track.classList.add("is-dragging");
    }
    if (moved) track.scrollLeft = startScroll - dx;
  });
  window.addEventListener("mouseup", function () {
    down = false; track.classList.remove("is-dragging");
  });
  track.addEventListener("click", function (e) {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
  }, true);

  window.bindLightbox(LINK_SEL);
  update();
})();

/* ---------- Общий контроллер карусели (услуги, отзывы) ---------- */
window.initCarousel = function (opts) {
  var root = document.querySelector(opts.root);
  if (!root) return;

  var track = root.querySelector(opts.track);
  var prev = opts.prev ? root.querySelector(opts.prev) : null;
  var next = opts.next ? root.querySelector(opts.next) : null;
  var dotsBox = opts.dots ? root.querySelector(opts.dots) : null;
  var cards = Array.prototype.slice.call(track.querySelectorAll(opts.item));
  if (!track || !cards.length) return;

  function gap() {
    return parseFloat(getComputedStyle(track).columnGap || 16) || 16;
  }

  function step() {
    return cards[0].getBoundingClientRect().width + gap();
  }

  function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }

  function canScroll() { return maxScroll() > 4; }

  function activeIndex() {
    var s = step();
    if (!s) return 0;
    var i = Math.round(track.scrollLeft / s);
    return Math.max(0, Math.min(cards.length - 1, i));
  }

  function buildDots() {
    if (!dotsBox) return;
    var n = cards.length;
    if (dotsBox.children.length !== n) {
      dotsBox.innerHTML = "";
      for (var i = 0; i < n; i++) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", (opts.label || "Слайд") + " " + (i + 1));
        (function (idx) {
          b.addEventListener("click", function () {
            track.scrollTo({ left: idx * step(), behavior: "smooth" });
          });
        })(i);
        dotsBox.appendChild(b);
      }
    }
    dotsBox.hidden = !canScroll();
  }

  function update() {
    var max = maxScroll();
    var left = track.scrollLeft;
    if (prev) prev.disabled = left <= 2;
    if (next) next.disabled = left >= max - 2;
    if (dotsBox) {
      dotsBox.hidden = !canScroll();
      if (!dotsBox.children.length) buildDots();
      var active = activeIndex();
      Array.prototype.forEach.call(dotsBox.children, function (d, i) {
        d.classList.toggle("is-active", i === active);
        d.setAttribute("aria-current", i === active ? "true" : "false");
      });
    }
  }

  function go(dir) {
    var s = step();
    var left = track.scrollLeft;
    var target = left + dir * s;
    if (dir > 0 && target > maxScroll() - s / 2) target = maxScroll();
    if (dir < 0 && left <= s / 2) target = 0;
    track.scrollTo({ left: Math.max(0, Math.min(maxScroll(), target)), behavior: "smooth" });
  }

  if (prev) prev.addEventListener("click", function () { go(-1); });
  if (next) next.addEventListener("click", function () { go(1); });
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", function () { buildDots(); update(); });

  function refresh() { buildDots(); update(); }
  refresh();
  window.addEventListener("load", refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.setTimeout(refresh, 300);
};

/* Карусель услуг на главной */
window.initCarousel({
  root: "[data-svc]", track: "[data-svc-track]", item: ".svc-card",
  prev: "[data-svc-prev]", next: "[data-svc-next]", dots: "[data-svc-dots]",
  label: "Услуга"
});

/* Карусель отзывов */
window.initCarousel({
  root: "[data-rev]", track: "[data-rev-track]", item: ".review-card",
  prev: "[data-rev-prev]", next: "[data-rev-next]", dots: "[data-rev-dots]",
  label: "Отзыв"
});

/* ---------- Каталог работ (gallery.html) ---------- */
(function () {
  var grid = document.querySelector("[data-wg-grid]");
  if (!grid) return;

  var filters = Array.prototype.slice.call(document.querySelectorAll(".wg-filter"));
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".wg-card"));
  var empty = document.querySelector("[data-wg-empty]");
  var counter = document.querySelector("[data-wg-count]");
  var heading = document.querySelector("[data-wg-heading]");
  var LINK_SEL = "[data-wg-grid] .wg-card:not([hidden]) .wg-card__link";

  function apply(value, pushUrl) {
    var shown = 0;
    cards.forEach(function (card) {
      var match = value === "all" || card.getAttribute("data-cat") === value;
      card.hidden = !match;
      if (match) shown++;
    });
    if (counter) counter.textContent = shown;
    if (heading) {
      var activeBtn = filters.filter(function (b) { return b.getAttribute("data-filter") === value; })[0];
      var label = activeBtn ? (activeBtn.getAttribute("data-label") || activeBtn.firstChild.nodeValue.trim()) : "Все работы";
      heading.textContent = label;
    }
    if (empty) empty.hidden = shown !== 0;
    window.bindLightbox(LINK_SEL);
    if (pushUrl) {
      var url = new URL(window.location.href);
      if (value === "all") url.searchParams.delete("cat");
      else url.searchParams.set("cat", value);
      window.history.replaceState(null, "", url);
    }
  }

  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });
      apply(btn.getAttribute("data-filter"), true);
    });
  });

  var initial = new URLSearchParams(window.location.search).get("cat");
  var target = initial && filters.filter(function (b) { return b.getAttribute("data-filter") === initial; })[0];
  if (target) target.click(); else apply("all", false);
})();
