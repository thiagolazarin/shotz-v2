/* SHOTZ · comportamento do site
   Dados comerciais: src/data/store.json (injetado na página como #shotz-data).
   Carrinho local + checkout real na loja Shopify (link permanente do carrinho). */

const DATA = JSON.parse(document.getElementById('shotz-data').textContent);
const STORE = DATA.store;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: STORE.currency });
const fmt = (c) => money.format(c / 100);
const img = (file, w) => `${STORE.cdn}${file}?width=${w}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const shotsOf = (v) => v.boxes * STORE.unitsPerBox;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

function store(key, value) {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* navegação privada: segue sem salvar */ }
  return value;
}

const announcer = $('[data-announcer]');
function announce(msg) { if (announcer) { announcer.textContent = ''; setTimeout(() => { announcer.textContent = msg; }, 50); } }

function findVariant(id) {
  for (const [key, p] of Object.entries(DATA.products)) {
    const v = p.variants.find((x) => x.id === id);
    if (v) return { key, product: p, variant: v };
  }
  return null;
}
const planPrice = (v, plan) => (plan === 'sub' && v.subPrice ? v.subPrice : v.price);
const refPrice = (v) => Math.max(v.compareAt || 0, v.price);

/* ---------------- Carrinho ---------------- */
const Cart = {
  key: 'shotz-cart-v1',
  items: (store('shotz-cart-v1') || []).filter((i) => findVariant(i.id)),
  save() { store(this.key, this.items); },
  lines() {
    return this.items.map((i) => {
      const f = findVariant(i.id);
      const unit = planPrice(f.variant, i.plan);
      return { ...i, ...f, unit, total: unit * i.qty, ref: refPrice(f.variant) * i.qty };
    });
  },
  add(id, plan) {
    const it = this.items.find((x) => x.id === id && x.plan === plan);
    if (it) it.qty = Math.min(it.qty + 1, 10); else this.items.push({ id, plan, qty: 1 });
    this.save(); this.render(`${id}:${plan}`);
  },
  set(id, plan, qty) {
    const i = this.items.findIndex((x) => x.id === id && x.plan === plan);
    if (i < 0) return;
    if (qty <= 0) this.items.splice(i, 1); else this.items[i].qty = Math.min(qty, 10);
    this.save(); this.render();
  },
  checkoutUrl() {
    const base = STORE.url;
    if (!this.items.length) return `${base}/cart`;
    if (!this.items.some((i) => i.plan === 'sub')) return `${base}/cart/${this.items.map((i) => `${i.id}:${i.qty}`).join(',')}`;
    const add = this.items.map((i) => `items[][id]=${i.id}&items[][quantity]=${i.qty}${i.plan === 'sub' ? `&items[][selling_plan]=${STORE.sellingPlan.id}` : ''}`).join('&');
    return `${base}/cart/clear?return_to=${encodeURIComponent(`/cart/add?${add}&return_to=/checkout`)}`;
  },
  render(highlight) {
    const lines = this.lines();
    const count = lines.reduce((s, l) => s + l.qty, 0);
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const ref = lines.reduce((s, l) => s + l.ref, 0);
    $$('[data-cart-count]').forEach((el) => {
      const prev = Number(el.textContent);
      el.textContent = count; el.hidden = !count;
      if (count > prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    });
    $$('[data-cart-open]').forEach((b) => b.setAttribute('aria-label', count ? `Abrir carrinho, ${plural(count, 'item', 'itens')}` : 'Abrir carrinho'));
    const list = $('[data-cart-lines]');
    if (list) list.innerHTML = lines.map((l) => `
      <li class="line${highlight === `${l.id}:${l.plan}` ? ' is-new' : ''}" data-line="${l.id}:${l.plan}">
        <img src="${img(l.product.media[0], 200)}" alt="" width="72" height="72" loading="lazy">
        <div class="line__info">
          <b>${l.product.title}</b>
          <span>${plural(l.variant.boxes, 'caixa', 'caixas')} · ${shotsOf(l.variant)} shots</span>
          ${l.plan === 'sub' ? `<span class="line__plan">Assinatura mensal · −${STORE.sellingPlan.percentage}%</span>` : ''}
          <div class="step" role="group" aria-label="Quantidade de ${l.product.title}">
            <button type="button" data-dec aria-label="Diminuir quantidade" ${l.qty <= 1 ? 'disabled' : ''}><svg class="ic"><use href="#i-minus"/></svg></button>
            <output>${l.qty}</output>
            <button type="button" data-inc aria-label="Aumentar quantidade" ${l.qty >= 10 ? 'disabled' : ''}><svg class="ic"><use href="#i-plus"/></svg></button>
          </div>
        </div>
        <div class="line__side">
          <p class="line__price">${l.ref > l.total ? `<s>${fmt(l.ref)}</s>` : ''}${fmt(l.total)}</p>
          <button class="line__remove" type="button" data-remove aria-label="Remover ${l.product.title}"><svg class="ic"><use href="#i-trash"/></svg></button>
        </div>
      </li>`).join('');

    // "Experimente também": sabores que ainda não estão no carrinho
    const inCart = new Set(lines.map((l) => l.key));
    const others = Object.entries(DATA.products).filter(([k]) => !inCart.has(k));
    const more = $('[data-cart-more]'); const moreList = $('[data-cart-more-list]');
    if (more && moreList) {
      more.hidden = !lines.length || !others.length;
      moreList.innerHTML = others.map(([k, p]) => {
        const v = p.variants[0];
        return `<li class="more" style="--acc:${p.accent}">
          <img src="${img(p.tile, 160)}" alt="" width="56" height="56" loading="lazy">
          <div><b>${p.flavor}</b><span>1 caixa · ${fmt(v.price)}</span></div>
          <button class="btn btn--line btn--sm" type="button" data-more-add="${v.id}" aria-label="Adicionar ${p.title}, 1 caixa">Adicionar</button>
        </li>`;
      }).join('');
    }

    $('[data-cart-empty]')?.toggleAttribute('hidden', lines.length > 0);
    $('[data-cart-foot]')?.toggleAttribute('hidden', lines.length === 0);
    const sub = $('[data-cart-subtotal]'); if (sub) sub.textContent = fmt(subtotal);
    const save = $('[data-cart-save]'); if (save) save.textContent = ref > subtotal ? `Você economiza ${fmt(ref - subtotal)}` : '';
    const left = STORE.freeShippingThreshold - subtotal;
    const pct = Math.min(100, Math.round((subtotal / STORE.freeShippingThreshold) * 100));
    const t = $('[data-ship-text]');
    if (t) t.innerHTML = left <= 0 ? '<b>Você ganhou frete grátis.</b>' : subtotal ? `Faltam <b>${fmt(left)}</b> para o frete grátis.` : `Frete grátis acima de ${fmt(STORE.freeShippingThreshold)}.`;
    const bar = $('[data-ship-bar]'); if (bar) { bar.setAttribute('aria-valuenow', pct); bar.firstElementChild.style.setProperty('--p', pct); }
    const co = $('[data-checkout]'); if (co) co.href = this.checkoutUrl();
  },
};

const Drawer = {
  el: $('[data-cart]'), panel: $('[data-cart-panel]'), last: null, open: false,
  show(trigger) {
    if (!this.el || this.open) return;
    this.open = true; this.last = trigger || document.activeElement;
    this.el.hidden = false; void this.el.offsetWidth; this.el.classList.add('is-open');
    document.body.classList.add('locked'); this.panel.focus({ preventScroll: true });
  },
  hide() {
    if (!this.open) return;
    this.open = false; this.el.classList.remove('is-open'); document.body.classList.remove('locked');
    setTimeout(() => { if (!this.open) this.el.hidden = true; }, reduceMotion ? 0 : 320);
    this.last?.focus?.({ preventScroll: true });
  },
  init() {
    $$('[data-cart-open]').forEach((b) => b.addEventListener('click', () => this.show(b)));
    this.el?.addEventListener('click', (e) => { if (e.target.closest('[data-cart-close]')) this.hide(); });
    this.el?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.hide();
      if (e.key !== 'Tab') return;
      const f = $$('a[href], button:not([disabled])', this.panel).filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    $('[data-cart-lines]')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button'); const li = e.target.closest('[data-line]');
      if (!btn || !li) return;
      const [id, plan] = li.dataset.line.split(':'); const it = Cart.items.find((x) => x.id === Number(id) && x.plan === plan);
      if (!it) return;
      if (btn.hasAttribute('data-inc')) Cart.set(it.id, plan, it.qty + 1);
      else if (btn.hasAttribute('data-dec')) Cart.set(it.id, plan, it.qty - 1);
      else if (btn.hasAttribute('data-remove')) { Cart.set(it.id, plan, 0); announce('Item removido do carrinho.'); this.panel.focus(); }
    });
    $('[data-cart-more-list]')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-more-add]'); if (!btn) return;
      const id = Number(btn.dataset.moreAdd); const f = findVariant(id);
      Cart.add(id, 'once'); announce(`${f.product.title}, 1 caixa, adicionado ao carrinho.`); this.panel.focus();
    });
  },
};

/* ---------------- Cabeçalho, menu, avisos ---------------- */
function initChrome() {
  const hdr = $('[data-header]');
  const onScroll = () => hdr?.classList.toggle('is-scrolled', scrollY > 4);
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  const navKey = { product: 'produto', science: 'ciencia' }[document.body.dataset.page];
  if (navKey) $$(`[data-nav="${navKey}"]`).forEach((a) => a.setAttribute('aria-current', 'page'));

  const menu = $('[data-menu]'); const openBtn = $('[data-menu-open]');
  const setMenu = (open) => {
    menu.hidden = !open; openBtn.setAttribute('aria-expanded', open); document.body.classList.toggle('locked', open);
    if (open) $('a', menu)?.focus(); else openBtn.focus();
  };
  openBtn?.addEventListener('click', () => setMenu(true));
  menu?.addEventListener('click', (e) => { if (e.target === menu || e.target.closest('[data-menu-close]') || e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu && !menu.hidden) setMenu(false); });

  const track = $('[data-ann-track]'); const msgs = STORE.announcements; let i = 0; let paused = false;
  const show = (animate) => {
    if (!track) return;
    track.textContent = msgs[i];
    // troca com leve desfoque: os dois textos leem como um só objeto mudando
    if (animate && !reduceMotion) track.animate([{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 400, easing: EASE_OUT });
  };
  show();
  $('[data-ann-prev]')?.addEventListener('click', () => { i = (i - 1 + msgs.length) % msgs.length; show(true); });
  $('[data-ann-next]')?.addEventListener('click', () => { i = (i + 1) % msgs.length; show(true); });
  track?.parentElement.addEventListener('mouseenter', () => { paused = true; });
  track?.parentElement.addEventListener('mouseleave', () => { paused = false; });
  if (!reduceMotion) setInterval(() => { if (!paused && !document.hidden) { i = (i + 1) % msgs.length; show(true); } }, 4500);

  const wa = $('[data-whatsapp]'); if (wa && STORE.whatsappUrl) { wa.href = STORE.whatsappUrl; wa.hidden = false; }

  initHeroVideo();

  const form = $('[data-newsletter]');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('input', form); const msg = $('[data-newsletter-msg]', form);
    if (!input.checkValidity()) { msg.textContent = 'Digite um e-mail válido.'; input.focus(); return; }
    msg.textContent = 'Cadastro ainda não está ligado a uma lista de e-mails.';
  });
}

/* ---------------- Vídeo do topo ----------------
   Toca só quando está na tela, respeita "reduzir movimento" e tem botão de pausar. */
function initHeroVideo() {
  const video = $('[data-hero-video]'); const btn = $('[data-video-toggle]');
  if (!video) return;
  let userPaused = reduceMotion; let visible = true;
  const sync = () => {
    const paused = userPaused || !visible;
    if (paused) video.pause(); else video.play().catch(() => {});
    if (btn) {
      btn.classList.toggle('is-paused', userPaused);
      btn.setAttribute('aria-label', userPaused ? 'Reproduzir vídeo' : 'Pausar vídeo');
    }
  };
  if (reduceMotion) video.removeAttribute('autoplay');
  btn?.addEventListener('click', () => { userPaused = !userPaused; sync(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { threshold: 0.15 }).observe(video);
  }
  sync();
}

/* ---------------- Home: cards dos sabores ---------------- */
function initHome() {
  const grid = $('[data-choose]');
  if (!grid) return;
  const stars = '<svg class="ic"><use href="#i-star"/></svg>'.repeat(5);
  grid.innerHTML = Object.entries(DATA.products).map(([key, p]) => {
    const min = Math.min(...p.variants.map((v) => v.price));
    const varies = new Set(p.variants.map((v) => v.price)).size > 1;
    return `<article class="pc" style="--pc-bg:${p.dark};--acc:${p.accent};--acc-ink:${p.accentText};--acc-light:${p.accentLight}">
      <div class="pc__top">
        <span class="pc__badge">${p.flavor}</span>
        ${p.reviews ? `<p class="pc__reviews"><span aria-hidden="true">${stars}</span>${p.reviews} avaliações na loja</p>` : ''}
      </div>
      <h3 class="pc__title"><small>Shotz</small><span>${p.flavor}</span></h3>
      <div class="pc__art drift"><img class="pc__bottle" src="/img/${p.bottle}-400.webp" srcset="/img/${p.bottle}-200.webp 200w, /img/${p.bottle}-400.webp 400w" sizes="(min-width: 750px) 262px, 130px" alt="" width="400" height="984" loading="lazy"></div>
      <ul class="pc__stats">
        <li><b>23g</b><span>Proteína</span></li>
        <li><b>95</b><span>kcal</span></li>
        <li><b>0g</b><span>Gordura</span></li>
      </ul>
      <a class="pc__cta" href="/produto/${key}"><span>${varies ? 'A partir de ' : ''}${fmt(min)}</span><svg class="ic"><use href="#i-arrow"/></svg><span class="sr"> · comprar ${p.title}</span></a>
    </article>`;
  }).join('');
}

/* ---------------- Página de produto ---------------- */
function initGallery() {
  const track = $('[data-gal-track]');
  if (!track) return;
  const slides = $$('.gal__slide', track); const thumbs = $$('[data-gal-thumb]');
  const current = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const go = (i) => {
    const k = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[k].offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  let raf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { const i = current(); thumbs.forEach((b, k) => b.setAttribute('aria-current', String(k === i))); });
  }, { passive: true });
  thumbs.forEach((b, i) => b.addEventListener('click', () => go(i)));
  $('[data-gal-prev]')?.addEventListener('click', () => go(current() - 1));
  $('[data-gal-next]')?.addEventListener('click', () => go(current() + 1));
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
  });
}

function initProduct() {
  const form = $('[data-buybox]');
  if (!form) return;
  const p = DATA.products[document.body.dataset.product];
  const q = new URLSearchParams(location.search);
  const state = {
    plan: q.get('plano') === 'assinatura' ? 'sub' : 'once',
    boxes: p.variants.some((v) => v.boxes === Number(q.get('caixas'))) ? Number(q.get('caixas')) : 1,
  };
  const variant = () => p.variants.find((v) => v.boxes === state.boxes) || p.variants[0];
  $$('input[name="plan"]', form).forEach((r) => { r.checked = r.value === state.plan; });

  initGallery();

  const tiers = $('[data-tiers]');
  const renderTiers = () => {
    const base = planPrice(p.variants[0], state.plan);
    const per = p.variants.map((v) => planPrice(v, state.plan) / shotsOf(v));
    const best = new Set(per.map((x) => Math.round(x))).size > 1 ? per.indexOf(Math.min(...per)) : -1;
    const idx = p.variants.findIndex((v) => v.boxes === state.boxes);
    tiers.style.setProperty('--p', p.variants.length > 1 ? idx / (p.variants.length - 1) : 0);
    tiers.innerHTML = `<div class="tiers__track" aria-hidden="true"><span></span></div>` + p.variants.map((v, i) => {
      const price = planPrice(v, state.plan);
      const save = base * v.boxes - price;
      const chips = [save > 0 ? `Economize ${fmt(save)}` : '', price >= STORE.freeShippingThreshold ? 'Frete grátis' : ''].filter(Boolean);
      return `<label class="tier${i <= idx ? ' is-on' : ''}">
        <input class="tier__input" type="radio" name="boxes" value="${v.boxes}" ${v.boxes === state.boxes ? 'checked' : ''}>
        ${i === best ? '<span class="tier__badge">Melhor preço</span>' : ''}
        <span class="tier__name">${plural(v.boxes, 'caixa', 'caixas')}</span>
        <span class="tier__per"><span>${fmt(Math.round(per[i]))}</span><span>/shot</span></span>
        <span class="tier__dot" aria-hidden="true"></span>
        <span class="tier__chips">${chips.map((c) => `<span>${c}</span>`).join('')}</span>
      </label>`;
    }).join('');
    const next = p.variants[idx + 1];
    const hint = $('[data-tier-hint]');
    if (hint) hint.textContent = next ? `Com ${plural(next.boxes, 'caixa', 'caixas')}, o shot sai por ${fmt(Math.round(planPrice(next, state.plan) / shotsOf(next)))}.` : `${shotsOf(variant())} shots no total.`;
  };

  const render = () => {
    const v = variant(); const shots = shotsOf(v);
    const sub = planPrice(v, 'sub');
    $('[data-freq-price="sub"]').innerHTML = `${fmt(sub)} <s>${fmt(v.price)}</s>`;
    $('[data-freq-meta="sub"]').textContent = `${shots} shots · ${fmt(Math.round(sub / shots))} por shot`;
    $('[data-freq-price="once"]').innerHTML = `${fmt(v.price)}${refPrice(v) > v.price ? ` <s>${fmt(refPrice(v))}</s>` : ''}`;
    $('[data-freq-meta="once"]').textContent = `${shots} shots · ${fmt(Math.round(v.price / shots))} por shot`;
    const total = planPrice(v, state.plan); const ref = state.plan === 'sub' ? v.price : refPrice(v);
    $('[data-add-label]').innerHTML = `Adicionar ao carrinho · ${fmt(total)}${ref > total ? ` <s>${fmt(ref)}</s>` : ''}`;
    const ship = $('[data-bb-ship] span');
    if (ship) ship.textContent = total >= STORE.freeShippingThreshold ? 'Este pedido tem frete grátis.' : `Frete grátis acima de ${fmt(STORE.freeShippingThreshold)}.`;
    const meta = $('[data-sticky-meta]'); if (meta) meta.textContent = `${plural(v.boxes, 'caixa', 'caixas')}${state.plan === 'sub' ? ' · assinatura' : ''}`;
    const sp = $('[data-sticky-price]'); if (sp) sp.textContent = fmt(total);
    // troca de sabor mantém quantidade e frequência
    $$('[data-flv]').forEach((a) => {
      const u = new URLSearchParams({ caixas: state.boxes, plano: state.plan === 'sub' ? 'assinatura' : 'unica' });
      a.href = `/produto/${a.dataset.flv}?${u}`;
    });
    renderTiers();
  };
  render();

  form.addEventListener('change', (e) => {
    if (e.target.name === 'plan') state.plan = e.target.value;
    if (e.target.name === 'boxes') state.boxes = Number(e.target.value);
    const focusBoxes = e.target.name === 'boxes';
    render();
    if (focusBoxes) $(`input[name="boxes"][value="${state.boxes}"]`, form)?.focus();
  });

  const add = (btn) => {
    const v = variant();
    btn.classList.add('is-busy');
    setTimeout(() => {
      Cart.add(v.id, state.plan);
      btn.classList.remove('is-busy');
      announce(`${p.title}, ${plural(v.boxes, 'caixa', 'caixas')}, adicionado ao carrinho.`);
      Drawer.show(btn);
    }, reduceMotion ? 0 : 250);
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); add($('[data-add]')); });
  $('[data-sticky-add]')?.addEventListener('click', (e) => add(e.currentTarget));
  $$('[data-scroll-buy]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }));

  // Barra fixa: aparece quando o botão principal sai da tela
  const sticky = $('[data-sticky]'); const addBtn = $('[data-add]');
  if (sticky && addBtn && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      const on = !en.isIntersecting && en.boundingClientRect.top < 0;
      sticky.classList.toggle('is-on', on); sticky.setAttribute('aria-hidden', String(!on));
      if (on) sticky.removeAttribute('inert'); else sticky.setAttribute('inert', '');
      document.body.classList.toggle('has-sticky', on);
    }).observe(addBtn);
  }
}

/* ---------------- Movimento ----------------
   Entradas acontecem uma vez, quando o bloco entra na tela. Os atrasos encolhem a cada item
   (0, 95, 164, 213 ms...) para o grupo ler como uma onda, não como uma fila. */
const waveDelay = (i, base = 340, k = 0.72) => Math.round(base * (1 - k ** i));

function splitWords(el, cls) {
  const out = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = cls;
          if (cls === 'w') { const inner = document.createElement('span'); inner.textContent = part; w.append(inner); out.push(inner); }
          else { w.textContent = part; out.push(w); }
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('sr')) walk(n);
    });
  };
  walk(el);
  return out;
}

function initMotion() {
  $$('main .h2, [data-split]').forEach((h) => {
    h.setAttribute('data-split', '');
    splitWords(h, 'w').forEach((w, i) => w.style.setProperty('--d', `${waveDelay(i, 300, 0.8)}ms`));
  });
  $$('[data-fill]').forEach((p) => {
    const words = splitWords(p, 'fw');
    p.style.setProperty('--n', words.length);
    words.forEach((w, i) => w.style.setProperty('--i', i));
  });
  $$('[data-stagger]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--d', `${waveDelay(i)}ms`)));

  const targets = $$('[data-reveal], [data-split], [data-stagger]');
  const show = (el) => el.setAttribute('data-visible', '');
  if (!('IntersectionObserver' in window)) { targets.forEach(show); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { show(en.target); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
  targets.forEach((t) => io.observe(t));
}

/* Perguntas frequentes: abre e fecha com altura animada (curta, porque custa layout). */
function initAccordions() {
  $$('.acc details').forEach((d) => {
    const body = $('.acc__body', d); let anim = null; let closing = false;
    $('summary', d).addEventListener('click', (e) => {
      if (reduceMotion || !body.animate) return;
      e.preventDefault();
      const opening = anim ? closing : !d.open;
      const from = anim || !opening ? body.offsetHeight : 0;
      if (anim) anim.cancel();
      d.open = true; closing = !opening;
      const to = opening ? body.scrollHeight : 0;
      anim = body.animate([{ height: `${from}px`, opacity: opening ? 0 : 1 }, { height: `${to}px`, opacity: opening ? 1 : 0 }], { duration: opening ? 260 : 200, easing: EASE_OUT });
      anim.onfinish = () => { if (!opening) d.open = false; closing = false; anim = null; };
    });
  });
}

initChrome();
Drawer.init();
Cart.render();
initHome();
initProduct();
initAccordions();
initMotion();
window.__shotz = true;
