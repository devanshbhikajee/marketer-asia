// One-off importer: converts the WordPress archive (../archive) into Markdown content for this site.
// Usage: node scripts/import-wordpress.mjs ../archive
import fs from 'node:fs';
import path from 'node:path';
import TurndownService from 'turndown';

const ARCHIVE = path.resolve(process.argv[2] ?? '../archive');
const SITE = path.resolve('.');
const ORIGIN = 'https://marketerasia.com';

const read = (p) => JSON.parse(fs.readFileSync(path.join(ARCHIVE, 'api', p), 'utf8'));
const posts = read('posts.json');
const pages = read('pages.json');
const media = new Map(read('media.json').map((m) => [m.id, m]));
const categories = read('categories.json');
const tags = read('tags.json');
const catById = new Map(categories.map((c) => [c.id, c]));
const tagById = new Map(tags.map((t) => [t.id, t]));

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—' };
const decode = (s = '') =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
const stripTags = (s = '') => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
// Titles in WordPress sometimes carry stray zero-width spaces.
const cleanText = (s) => stripTags(s).replace(/[​‌‍﻿]/g, '').trim();

// SEO tags from the archived rendered page (Rank Math output).
function seoFor(slug) {
  const file = path.join(ARCHIVE, 'html', slug, 'index.html');
  if (!fs.existsSync(file)) return {};
  const h = fs.readFileSync(file, 'utf8');
  const meta = (attr, key) => {
    const m = h.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`));
    return m ? decode(m[1]) : undefined;
  };
  const title = h.match(/<title>(.*?)<\/title>/s);
  const zw = (s) => s?.replace(/[​‌‍﻿]/g, '').trim();
  // Rank Math's "Time to read" label (twitter:label1/2 + data1/2).
  let readingTime;
  for (const n of [1, 2]) if (meta('name', `twitter:label${n}`) === 'Time to read') readingTime = meta('name', `twitter:data${n}`);
  return {
    seoTitle: zw(title ? decode(title[1]) : undefined),
    description: zw(meta('name', 'description')),
    ogTitle: zw(meta('property', 'og:title')),
    ogDescription: zw(meta('property', 'og:description')),
    ogImage: localUrl(meta('property', 'og:image')),
    readingTime,
  };
}

// LuckyWP table of contents: entries with WordPress's original anchor ids.
function tocFor(slug) {
  const file = path.join(ARCHIVE, 'html', slug, 'index.html');
  if (!fs.existsSync(file)) return undefined;
  const h = fs.readFileSync(file, 'utf8');
  const start = h.indexOf('class="lwptoc ');
  if (start < 0) return undefined;
  const block = h.slice(start, h.indexOf('</div></div></div>', start));
  const items = [...block.matchAll(/<a href="#([^"]+)">\s*<span class="lwptoc_item_label">([^<]*)<\/span>/g)];
  return items.map(([, id, label]) => ({ id, label: decode(label).trim() }));
}

const twitterImages = new Set();
function localUrl(u) {
  if (!u) return u;
  if (u.startsWith(ORIGIN + '/wp-content/uploads/')) return u.slice(ORIGIN.length);
  const tw = u.match(/^https:\/\/pbs\.twimg\.com\/media\/([\w-]+\.(?:jpg|jpeg|png|gif|webp))/i);
  if (tw) {
    twitterImages.add(u);
    return `/images/twitter/${tw[1]}`;
  }
  if (u.startsWith(ORIGIN + '/')) return u.slice(ORIGIN.length);
  if (u === ORIGIN) return '/';
  return u;
}

function cleanHtml(html) {
  return (
    html
      // ConvertKit signup forms: the newsletter is retired.
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      // YouTube embeds -> privacy-friendly lazy iframe in a responsive wrapper.
      // Captions are kept.
      .replace(/<figure class="wp-block-embed[^"]*is-provider-youtube[^"]*">[\s\S]*?<iframe[^>]*title="([^"]*)"[^>]*src="https:\/\/www\.youtube\.com\/embed\/([\w-]+)[^"]*"[^>]*><\/iframe>[\s\S]*?<\/div>\s*(<figcaption[^>]*>[\s\S]*?<\/figcaption>)?\s*<\/figure>/gi,
        (_, title, id, caption = '') =>
          `<figure class="video-embed"><div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${title}" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>${caption.replace(/<figcaption[^>]*>/, '<figcaption>')}</figure>`)
      // Empty image blocks (no file attached) exist in the WordPress source; drop them.
      .replace(/<figure class="wp-block-image[^"]*">\s*<img(?![^>]*\ssrc=)[^>]*>\s*<\/figure>/gi, '')
      .replace(/\s(?:srcset|sizes|loading|decoding)="[^"]*"/gi, '')
      .replace(/\sclass="wp-image-\d+"/gi, '')
      .replace(/\s(?:width|height)="\d+"/gi, '')
      .replace(/(src|href)="([^"]+)"/gi, (_, a, u) => `${a}="${localUrl(decode(u))}"`)
      .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '')
  );
}

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*', codeBlockStyle: 'fenced' });
const oneLine = (node) => node.outerHTML.replace(/\s*\n\s*/g, ' ');
// Plain image figures become Markdown images; galleries and captioned figures stay HTML.
td.addRule('figure', {
  filter: 'figure',
  replacement(_, node) {
    const img = Array.from(node.childNodes).find((n) => n.nodeName === 'IMG');
    const simple = node.getAttribute('class')?.includes('wp-block-image') && img && !node.querySelector('figcaption') && !node.querySelector('a');
    if (simple) return `\n\n![${img.getAttribute('alt') ?? ''}](${img.getAttribute('src')})\n\n`;
    return `\n\n${oneLine(node)}\n\n`;
  },
});
// Quotes with an attribution keep their <cite>.
td.addRule('citedQuote', {
  filter: (node) => node.nodeName === 'BLOCKQUOTE' && !!node.querySelector('cite'),
  replacement: (_, node) => `\n\n${oneLine(node)}\n\n`,
});
// Quotes set in the accent colour keep it, as a class: the CSP allows no inline styles.
td.addRule('accentQuote', {
  filter: (node) => node.nodeName === 'BLOCKQUOTE' && /color:\s*#df5b57/i.test(node.getAttribute('style') ?? ''),
  replacement(_, node) {
    node.removeAttribute('style');
    node.setAttribute('class', `${node.getAttribute('class') ?? ''} has-accent-color`.trim());
    return `\n\n${oneLine(node)}\n\n`;
  },
});
td.addRule('video', {
  filter: (node) => node.nodeName === 'DIV' && node.getAttribute('class') === 'video',
  replacement: (_, node) => `\n\n${oneLine(node)}\n\n`,
});

const yaml = (obj) =>
  '---\n' +
  Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join('\n') +
  '\n---\n';

function featured(id) {
  const m = media.get(id);
  if (!m) return {};
  return { image: localUrl(m.source_url), imageAlt: decode(m.alt_text || ''), imageWidth: m.media_details?.width, imageHeight: m.media_details?.height };
}

function write(dir, slug, front, html) {
  const out = path.join(SITE, 'src/content', dir, `${slug}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const body = td.turndown(cleanHtml(html)).replace(/\n{3,}/g, '\n\n').trim();
  fs.writeFileSync(out, yaml(front) + '\n' + body + '\n');
}

for (const p of posts) {
  write('posts', p.slug, {
    title: cleanText(p.title.rendered),
    date: p.date,
    updated: p.modified,
    excerpt: cleanText(p.excerpt.rendered),
    category: catById.get(p.categories[0])?.slug,
    tags: p.tags.map((t) => tagById.get(t)?.slug).filter(Boolean),
    ...featured(p.featured_media),
    ...seoFor(p.slug),
    toc: tocFor(p.slug),
  }, p.content.rendered);
}

for (const p of pages.filter((p) => p.slug !== 'subscription-confirmed')) {
  write('pages', p.slug, { title: cleanText(p.title.rendered), date: p.date, updated: p.modified, ...seoFor(p.slug) }, p.content.rendered);
}

fs.mkdirSync(path.join(SITE, 'src/data'), { recursive: true });
fs.writeFileSync(
  path.join(SITE, 'src/data/taxonomies.json'),
  JSON.stringify(
    {
      categories: categories.filter((c) => c.count > 0).map((c) => ({ slug: c.slug, name: decode(c.name), ...seoFor(c.slug) })),
      tags: tags.filter((t) => t.count > 0).map((t) => ({ slug: t.slug, name: decode(t.name) })),
    },
    null,
    2,
  ),
);
fs.writeFileSync(path.join(SITE, 'scripts/twitter-images.txt'), [...twitterImages].sort().join('\n') + '\n');
console.log(`posts ${posts.length}, pages ${pages.length - 1}, twitter images ${twitterImages.size}`);
