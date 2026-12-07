// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import rehypeRaw from 'rehype-raw';
import { responsiveAttrs } from './src/lib/images.mjs';

const SITE = 'https://marketerasia.com';
const CONTENT_WIDTH = 670; // 750px column minus padding

/** @param {any} node @param {(n: any) => void} fn */
function visit(node, fn) {
  fn(node);
  node.children?.forEach((/** @type {any} */ c) => visit(c, fn));
}
/** @param {any} node @returns {string} */
const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));

/** Opens off-site links in a new tab, as the WordPress site did. */
function rehypeExternalLinks() {
  return (/** @type {any} */ tree) =>
    visit(tree, (node) => {
      if (node.type !== 'element' || node.tagName !== 'a') return;
      const href = String(node.properties?.href ?? '');
      if (/^https?:\/\//.test(href) && !href.startsWith(SITE)) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener'];
      }
    });
}

/** Adds dimensions, srcset and lazy loading to every image in article bodies. */
function rehypeResponsiveImages() {
  return (/** @type {any} */ tree) =>
    visit(tree, (node) => {
      if (node.type !== 'element') return;
      if (node.tagName === 'figure' && String(node.properties?.className ?? '').includes('wp-block-gallery')) {
        node.data = { ...(node.data ?? {}), gallery: true };
        node.children?.forEach((/** @type {any} */ c) => visit(c, (n) => { if (n.tagName === 'img') n.data = { ...(n.data ?? {}), inGallery: true }; }));
      }
      if (node.tagName === 'iframe') node.properties.loading = 'lazy';
      if (node.tagName !== 'img') return;
      const { width, height, srcset } = responsiveAttrs(String(node.properties?.src ?? ''));
      if (width && !node.properties.width) Object.assign(node.properties, { width, height });
      if (srcset) {
        node.properties.srcset = srcset;
        node.properties.sizes = node.data?.inGallery ? '(max-width: 768px) 50vw, 230px' : `(max-width: 768px) 100vw, ${CONTENT_WIDTH}px`;
      }
      node.properties.loading = 'lazy';
      node.properties.decoding = 'async';
    });
}

/**
 * Interviews had a LuckyWP "In this interview:" table of contents. The importer stores its entries
 * (with WordPress's original anchor ids) in frontmatter as `toc`; this gives each <h2> its old id and
 * inserts the table of contents before the first one.
 */
function rehypeTableOfContents() {
  return (/** @type {any} */ tree, /** @type {any} */ file) => {
    const toc = file.data?.astro?.frontmatter?.toc;
    if (!Array.isArray(toc) || !toc.length) return;
    const h2s = tree.children.filter((/** @type {any} */ n) => n.type === 'element' && n.tagName === 'h2');
    if (h2s.length !== toc.length) throw new Error(`${file.path}: ${toc.length} TOC entries but ${h2s.length} h2 headings`);
    h2s.forEach((/** @type {any} */ h, /** @type {number} */ i) => (h.properties.id = toc[i].id));
    const el = (/** @type {string} */ tagName, /** @type {any} */ properties, /** @type {any[]} */ children) => ({ type: 'element', tagName, properties, children });
    const nav = el('nav', { className: ['toc'], ariaLabel: 'In this interview' }, [
      el('p', { className: ['toc-title'] }, [el('b', {}, [{ type: 'text', value: 'In this interview:' }])]),
      el('ul', {}, toc.map((/** @type {any} */ t) => el('li', {}, [el('a', { href: `#${t.id}` }, [{ type: 'text', value: t.label }])]))),
    ]);
    tree.children.splice(tree.children.indexOf(h2s[0]), 0, nav);
  };
}

/** Last-modified dates for the sitemap, read from article frontmatter. */
function lastModified() {
  /** @type {Record<string, string>} */
  const map = {};
  for (const dir of ['posts', 'pages']) {
    const base = path.resolve('src/content', dir);
    for (const f of fs.readdirSync(base)) {
      const m = fs.readFileSync(path.join(base, f), 'utf8').match(/^updated: "([^"]+)"/m);
      if (m) map[`${SITE}/${f.replace(/\.md$/, '')}/`] = new Date(m[1] + 'Z').toISOString();
    }
  }
  return map;
}
const LASTMOD = lastModified();

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  // Never inline CSS, so the Content-Security-Policy in vercel.json can stay strict.
  build: { format: 'directory', inlineStylesheets: 'never' },
  integrations: [
    sitemap({
      // Tag archives are thin listing pages; WordPress kept them out of search (noindex) and so do we.
      filter: (page) => !page.includes('/tag/'),
      serialize: (item) => (LASTMOD[item.url] ? { ...item, lastmod: LASTMOD[item.url] } : item),
    }),
  ],
  // rehype-raw first, so images and iframes inside the HTML blocks (galleries, captioned figures) are processed too.
  markdown: { rehypePlugins: [rehypeRaw, rehypeTableOfContents, rehypeExternalLinks, rehypeResponsiveImages] },
});
