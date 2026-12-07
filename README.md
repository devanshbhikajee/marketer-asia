# Marketer Asia

**A marketing playbook for Asia, built from interviews with the marketers and case studies of the brands that have succeeded there.**

🌏 [marketerasia.com](https://marketerasia.com) · A project by [Devansh Bhikajee](https://www.linkedin.com/in/devanshbhikajee/) · 2020–2022

![Marketer Asia homepage](docs/home.png)

## About the publication

Asia is home to the world's most populous countries and nearly half of its middle class, but marketing strategies that work elsewhere rarely carry over without local knowledge. And the region is far from uniform: every market differs in how people discover, buy and talk about brands.

Marketer Asia set out to document that playbook as it was being written. It has 12 long-form pieces (about 22,000 words): in-depth case studies of global brands entering Asian markets, and interviews with the marketing leaders running APAC teams at companies such as Wise, Mixpanel, General Assembly, Contentsquare and the WTA.

### Case studies

| | Market | What it covers |
|---|---|---|
| [How Notion Launched in South Korea](https://marketerasia.com/notion-south-korea/) | 🇰🇷 South Korea | Notion's first international launch and the translation effort behind it, helped by its community |
| [How Puma Became the Leading Sportswear Brand in India](https://marketerasia.com/puma-india/) | 🇮🇳 India | How Puma overtook Nike and Adidas through localisation, celebrity partnerships and e-commerce |
| [The Complicated Expansion of LinkedIn Into China](https://marketerasia.com/linkedin-china/) | 🇨🇳 China | Local autonomy, partnerships, product localisation, and the standalone app that failed |
| [How Netflix Plans to Grow in India by Becoming More Local](https://marketerasia.com/netflix-india/) | 🇮🇳 India | Local originals, a mobile plan and dubbing, in pursuit of 100 million subscribers |

### Interviews

| Interview | With |
|---|---|
| [Promoting Women's Tennis Across Asia-Pacific](https://marketerasia.com/darrelle-eng/) | Darrelle Eng, Director of Marketing APAC, WTA |
| [Helping Twitter, Square and Slack Succeed in Japan](https://marketerasia.com/brandon-hill/) | Brandon Hill, Founder & CEO, btrax |
| [Covering the Tech Ecosystem in Southeast Asia](https://marketerasia.com/jon-russell/) | Jon Russell, Southeast Asia Editor, The Ken |
| [Bringing the Culture of Experimentation to Asia](https://marketerasia.com/simon-lalloz/) | Simon Lalloz, Marketing Manager APAC, AB Tasty |
| [Helping Brands in Asia Create Better Online Experiences](https://marketerasia.com/neha-garg/) | Neha Garg, Demand Generation Manager APAC, Contentsquare |
| [Helping Software Companies Enter the APAC Market](https://marketerasia.com/serene-ho/) | Serene Ho, Head of APAC Marketing, Mixpanel |
| [Developing Tech Talent in Asia-Pacific](https://marketerasia.com/sima-saadat/) | Sima Saadat, Head of Marketing APAC, General Assembly |
| [Building a Product Marketing Team in Asia-Pacific](https://marketerasia.com/chee-xuan-tang/) | Chee-Xuan Tang, Head of Product Marketing APAC, Wise |

## About this repository

This repository is the complete website: every article as a Markdown file, built into a static site with [Astro](https://astro.build) and hosted on [Vercel](https://vercel.com).

```
src/content/posts/     the 12 articles, one Markdown file each
src/content/pages/     the About page
src/pages/             routes: home, articles, categories, tags, RSS feed, 404
src/layouts/           page shell, SEO and social-sharing tags
src/styles/            the site's design (about 130 lines of CSS)
public/wp-content/     images, kept at their original WordPress URLs
scripts/               the one-off WordPress migration scripts
vercel.json            redirects for retired URLs and security headers
```

Run it locally:

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static output in dist/
npm run check    # type-check
```

## How it moved off WordPress

The site was originally built on WordPress with managed hosting, a premium theme and eight plugins. Once publishing stopped it still needed a yearly hosting bill and constant updates, so it was rebuilt as a static site that costs nothing to host and has nothing to patch.

| | Before | After |
|---|---|---|
| Hosting | Managed WordPress, paid yearly | Vercel, free |
| Moving parts | PHP, MySQL, 8 plugins, premium theme | Static HTML built from Markdown |
| URLs | `/netflix-india/`, `/interviews/`, `/tag/india/`, `/feed/` | Identical, with redirects for retired pages |
| SEO | Rank Math titles, descriptions, Open Graph tags | Carried over per page (including share-image sizes and reading time), plus sitemap and Article schema |
| Images | 31 images in 3 articles broken after Twitter deleted them | Restored from the Wayback Machine |

1. **Archive:** [`scripts/archive-wordpress.py`](scripts/archive-wordpress.py) pulled every post, page, category, tag and media record from the public WordPress REST API. It also saved each page's rendered HTML, which holds the SEO tags, and all 241 image files.
2. **Convert:** [`scripts/import-wordpress.mjs`](scripts/import-wordpress.mjs) turned the WordPress block-editor HTML into Markdown with [Turndown](https://github.com/mixmark-io/turndown). It keeps galleries, captioned figures and attributed quotes as HTML, switches YouTube embeds to the privacy-enhanced player, and rebuilds each interview's table of contents with its original anchor links.
3. **Recreate the design:** the original theme's colours, typography and layout, rebuilt from scratch and checked against the live site's computed styles. Images get responsive `srcset`s from the resized copies WordPress had already made.
4. **Keep every URL:** images stay at their original `/wp-content/uploads/...` paths, so existing links and image-search results keep working.
5. **Verify:** every URL in the old sitemaps resolves in the new build, no image or internal link is broken, and each article's word count matches the original.

### Security and privacy

- Strict Content-Security-Policy with no inline scripts or styles, plus `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
- Fonts are self-hosted, so pages make no requests to Google Fonts.
- YouTube videos use `youtube-nocookie.com`.
- Metadata (author names, editing software tags) is stripped from every image.
- No forms, accounts or server-side code, so there is no attack surface beyond static files.

![An article page](docs/post.png)

## Licence

The code (Astro components, styles, configuration and scripts) is available under the [MIT licence](LICENSE). The articles and images are © Marketer Asia and their respective owners, and are not covered by that licence.
