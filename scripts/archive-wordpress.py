"""Archive marketerasia.com's public WordPress content (REST API JSON, rendered HTML, theme CSS, uploads).

Usage: python3 scripts/archive-wordpress.py <output-dir>
"""
import json, os, re, sys, time, urllib.request, urllib.parse, html

BASE = "https://marketerasia.com"
OUT = sys.argv[1]
UA = {"User-Agent": "Mozilla/5.0 (compatible; site-archive)"}


def get(url, binary=False):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                data = r.read()
                return data if binary else data.decode("utf-8")
        except Exception as e:
            if attempt == 2:
                print("FAIL", url, e)
                return None
            time.sleep(2)


def save(rel, data):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb" if isinstance(data, bytes) else "w") as f:
        f.write(data)


# 1. REST API collections (context=view, everything public)
api = {}
for t in ["posts", "pages", "media", "categories", "tags", "users"]:
    items, page = [], 1
    while True:
        body = get(f"{BASE}/wp-json/wp/v2/{t}?per_page=100&page={page}")
        if not body:
            break
        batch = json.loads(body)
        if not isinstance(batch, list) or not batch:
            break
        items += batch
        if len(batch) < 100:
            break
        page += 1
    api[t] = items
    save(f"api/{t}.json", json.dumps(items, indent=2, ensure_ascii=False))
    print(t, len(items))

# 2. Rendered HTML of every public URL (keeps Rank Math SEO head, theme markup)
urls = {BASE + "/"}
for t in ["posts", "pages", "categories"]:
    urls |= {i["link"] for i in api[t] if i.get("count", 1)}
for extra in ["/feed/", "/sitemap_index.xml", "/post-sitemap.xml", "/page-sitemap.xml", "/category-sitemap.xml", "/robots.txt"]:
    urls.add(BASE + extra)
pages_html = {}
for u in sorted(urls):
    body = get(u)
    if body is None:
        continue
    path = urllib.parse.urlparse(u).path.strip("/") or "home"
    name = path if "." in path.split("/")[-1] else path + "/index.html"
    save(f"html/{name}", body)
    pages_html[u] = body
print("html pages", len(pages_html))

# 3. Theme / plugin CSS for design matching
css_urls = set()
for body in pages_html.values():
    for href in re.findall(r"<link[^>]+rel=['\"]stylesheet['\"][^>]+href=['\"]([^'\"]+)", body):
        css_urls.add(html.unescape(href))
    for href in re.findall(r"<link[^>]+href=['\"]([^'\"]+)['\"][^>]+rel=['\"]stylesheet['\"]", body):
        css_urls.add(html.unescape(href))
for u in sorted(css_urls):
    if u.startswith("//"):
        u = "https:" + u
    if not u.startswith(BASE):
        continue
    body = get(u)
    if body:
        save("css/" + urllib.parse.urlparse(u).path.strip("/").replace("/", "__"), body)
# inline styles (GeneratePress dynamic CSS lives inline)
home = pages_html.get(BASE + "/", "")
save("css/inline-home.css", "\n\n".join(re.findall(r"<style[^>]*>(.*?)</style>", home, re.S)))
print("css files", len(css_urls))

# 4. Uploads: media originals + every /wp-content/uploads/ URL referenced anywhere
up = set(m["source_url"] for m in api["media"])
blob = json.dumps(api, ensure_ascii=False) + "".join(pages_html.values())
up |= set(re.findall(r"https?://marketerasia\.com/wp-content/uploads/[^\s\"'<>)\\]+?\.(?:png|jpe?g|gif|webp|svg|ico|pdf)", blob, re.I))
ok = 0
for u in sorted(up):
    rel = urllib.parse.urlparse(u).path.lstrip("/")
    if os.path.exists(os.path.join(OUT, rel)):
        ok += 1
        continue
    data = get(u, binary=True)
    if data:
        save(rel, data)
        ok += 1
print("uploads", ok, "/", len(up))
