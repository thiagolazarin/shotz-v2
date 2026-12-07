// Gera o site estático em public/:
// - injeta os trechos de src/partials (<!-- @include nome -->) e os dados de src/data/store.json;
// - cria uma página por produto em public/produto/<sabor>/ a partir de src/produto.html.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const out = join(root, 'public');
const read = (p) => readFileSync(join(src, p), 'utf8');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Palavra longa demais para o cartão de sabor em celular estreito: ganha um ponto de quebra opcional (hífen só aparece se quebrar).
const soft = (s) => s.replace(/experimentação/gi, (w) => `${w.slice(0, 9)}&shy;${w.slice(9)}`);

export function build() {
  const t0 = Date.now();
  const data = JSON.parse(read('data/store.json'));
  const { store, products, kit } = data;
  const cdn = (f, w) => `${store.cdn}${f}?width=${w}`;
  const partials = {
    head: read('partials/head.html'),
    sprite: read('partials/sprite.html'),
    header: read('partials/header.html'),
    footer: read('partials/footer.html'),
    cart: read('partials/cart.html'),
    compare: read('partials/compare.html'),
    rotina: read('partials/rotina.html'),
    goles: read('partials/goles.html'),
    faq: read('partials/faq.html'),
    data: `<script type="application/json" id="shotz-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  };
  const includes = (html) => html.replace(/<!-- @include (\w+) -->/g, (_, n) => {
    if (!(n in partials)) throw new Error(`Trecho não encontrado: ${n}`);
    return partials[n];
  });

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(src, 'css'), join(out, 'css'), { recursive: true });
  cpSync(join(src, 'js'), join(out, 'js'), { recursive: true });
  cpSync(join(src, 'img'), join(out, 'img'), { recursive: true });
  writeFileSync(join(out, 'index.html'), includes(read('index.html')));
  mkdirSync(join(out, 'ciencia'), { recursive: true });
  writeFileSync(join(out, 'ciencia', 'index.html'), includes(read('ciencia.html')));

  const template = read('produto.html');
  for (const [key, p] of Object.entries(products)) {
    const n = p.media.length;
    const galleryMain = p.media.map((f, i) =>
      `<div class="gal__slide" role="group" aria-roledescription="foto" aria-label="${i + 1} de ${n}"><img src="${cdn(f, 1200)}" srcset="${cdn(f, 600)} 600w, ${cdn(f, 900)} 900w, ${cdn(f, 1200)} 1200w" sizes="(min-width: 990px) 640px, 92vw" alt="${esc(p.title)}, foto ${i + 1}" width="1200" height="1200" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></div>`).join('\n');
    const galleryThumbs = p.media.map((f, i) =>
      `<button type="button" data-gal-thumb aria-label="Ver foto ${i + 1}" aria-current="${i === 0}"><img src="${cdn(f, 200)}" alt="" width="100" height="100" loading="lazy"></button>`).join('');
    const flavorOptions = Object.entries(products).map(([k, o]) =>
      `<a class="flv" href="/produto/${k}" data-flv="${k}" ${k === key ? 'aria-current="true"' : ''}><img src="${cdn(o.tile, 300)}" alt="" width="150" height="150" loading="lazy"><span>${esc(o.flavor)}</span></a>`).join('') +
      `<a class="flv${kit.available ? '' : ' flv--off'}" href="${kit.url}" ${kit.available ? '' : 'aria-disabled="true" tabindex="-1"'}><img src="${cdn(kit.icon, 300)}" alt="" width="150" height="150" loading="lazy"><span>${soft(esc(kit.title))}${kit.available ? '' : '<small>Esgotado</small>'}</span></a>`;
    const stars = '<svg class="ic"><use href="#i-star"/></svg>'.repeat(5);
    const reviews = p.reviews ? `<a class="bb__reviews" href="${store.url}/products/${p.handle}"><span class="bb__stars" aria-hidden="true">${stars}</span>${p.reviews} avaliações na loja</a>` : '';
    const jsonld = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', name: p.title, brand: { '@type': 'Brand', name: 'SHOTZ' },
      image: p.media.slice(0, 3).map((f) => cdn(f, 1200)),
      offers: p.variants.map((v) => ({ '@type': 'Offer', sku: v.sku, price: (v.price / 100).toFixed(2), priceCurrency: store.currency, availability: 'https://schema.org/InStock', url: `${store.url}/products/${p.handle}?variant=${v.id}` })),
    })}</script>`;
    const vars = { key, accent: p.accent, accentText: p.accentText, dark: p.dark, title: esc(p.title), flavor: esc(p.flavor), handle: p.handle, ogImage: cdn(p.media[0], 1200), thumb: cdn(p.media[0], 96), galleryMain, galleryThumbs, flavorOptions, reviews, jsonld };
    const html = includes(template).replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in vars)) throw new Error(`Variável não definida no produto: ${k}`);
      return vars[k];
    });
    mkdirSync(join(out, 'produto', key), { recursive: true });
    writeFileSync(join(out, 'produto', key, 'index.html'), html);
  }
  console.log(`✔ site gerado em public/ (${Date.now() - t0} ms)`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) build();
