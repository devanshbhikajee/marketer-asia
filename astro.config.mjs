// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE = 'https://marketerasia.com';

/** Opens off-site links in a new tab, as the WordPress site did. */
function rehypeExternalLinks() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'a') {
      const href = String(node.properties?.href ?? '');
      if (/^https?:\/\//.test(href) && !href.startsWith(SITE)) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener'];
      }
    }
    node.children?.forEach(walk);
  };
  return (/** @type {any} */ tree) => walk(tree);
}

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  // Never inline CSS, so the Content-Security-Policy in vercel.json can stay strict.
  build: { format: 'directory', inlineStylesheets: 'never' },
  integrations: [sitemap()],
  markdown: { rehypePlugins: [rehypeExternalLinks] },
});
