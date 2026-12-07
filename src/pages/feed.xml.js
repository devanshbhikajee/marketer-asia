import rss from '@astrojs/rss';
import { allPosts, SITE_NAME, SITE_TAGLINE } from '../lib/content';

// Served at /feed/ via a rewrite in vercel.json, matching the old WordPress feed URL.
export async function GET(context) {
  const posts = await allPosts();
  return rss({
    title: SITE_NAME,
    description: SITE_TAGLINE,
    site: context.site,
    trailingSlash: true,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: p.data.excerpt,
      link: `/${p.id}/`,
      categories: [p.data.category, ...p.data.tags],
    })),
  });
}
