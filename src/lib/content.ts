import { getCollection } from 'astro:content';
import taxonomies from '../data/taxonomies.json';

export const SITE_NAME = 'Marketer Asia';
export const SITE_TAGLINE = 'Marketing Playbook for Asia';
export const DEFAULT_IMAGE = '/wp-content/uploads/2020/10/Featured-Image-Marketer-Asia-.png';

export const categories = taxonomies.categories;
export const tags = taxonomies.tags;
export const tagName = (slug: string) => tags.find((t) => t.slug === slug)?.name ?? slug;

/** All posts, newest first. */
export async function allPosts() {
  const posts = await getCollection('posts');
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
