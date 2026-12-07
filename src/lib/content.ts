import { getCollection } from 'astro:content';
import taxonomies from '../data/taxonomies.json';

export const SITE_NAME = 'Marketer Asia';
export const SITE_TAGLINE = 'Marketing Playbook for Asia';
// The homepage meta description set in Rank Math on the WordPress site.
export const SITE_DESCRIPTION =
  'Marketer Asia is a digital publication aimed at defining the marketing playbook for Asia. It provides actionable insights through interviews and case studies.';
export const DEFAULT_IMAGE = '/wp-content/uploads/2020/10/Featured-Image-Marketer-Asia-.png';
export const AUTHOR = { name: 'Devansh Bhikajee', shortName: 'Devansh', url: 'https://www.linkedin.com/in/devanshbhikajee/' };

export const categories = taxonomies.categories;
export const tags = taxonomies.tags;
export const tagName = (slug: string) => tags.find((t) => t.slug === slug)?.name ?? slug;

/** All posts, newest first. */
export async function allPosts() {
  const posts = await getCollection('posts');
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
