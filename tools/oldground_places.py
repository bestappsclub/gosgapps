#!/usr/bin/env python3
"""Oldground "then and now" pages: /oldground/places/<slug>.html for famous places.

Each page: the place's story (Wikipedia summary, CC BY-SA), the dated old photographs taken
within 1 km (Wikimedia Commons, each with its own author and licence) and a link to the app,
where you can stand there today in Look Around and line an old photo up with your camera.

    python3 tools/oldground_places.py          # fetch what's missing (cached) and write pages
    python3 tools/oldground_places.py --refresh

Cache: tools/oldground_places_cache.json. Places with fewer than 3 old photos are skipped.
"""
import html, json, math, re, sys, time, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "oldground" / "places"
CACHE = Path(__file__).with_name("oldground_places_cache.json")
UA = {"User-Agent": "Oldground/2.4 (https://gosgapps.com/oldground)"}
APP = "https://apps.apple.com/app/id6760963039"
APP_COPY = Path.home() / "dev/ExploreMeApp/historyApp/CodexHistory/Resources/oldground_places.json"
BASE = "https://gosgapps.com/oldground/places/"

# Singapore comes first. Its old photos are rarely geotagged on Commons, so they are found by name:
# Wikipedia title → words the photo titles use (checked 2026-12-05: each finds 3–27 dated old photos).
SG_SEARCH = {
    "Collyer Quay": "Collyer Quay", "Cavenagh Bridge": "Cavenagh Bridge", "Boat Quay": "Boat Quay",
    "Fort Canning Park": "Fort Canning", "Victoria Theatre and Concert Hall": "Victoria Memorial Hall",
    "Tanjong Pagar": "Tanjong Pagar", "Padang, Singapore": "Padang", "Singapore River": "Singapore River",
    "Thian Hock Keng": "Thian Hock Keng", "Esplanade Park": "Esplanade", "Elgin Bridge": "Elgin Bridge",
    "Sri Mariamman Temple, Singapore": "Sri Mariamman", "St Andrew's Cathedral, Singapore": "St Andrew's Cathedral",
    "Raffles Place": "Raffles Place", "Clifford Pier": "Clifford Pier", "Orchard Road": "Orchard Road",
    "Change Alley": "Change Alley", "Raffles Hotel": "Raffles Hotel",
}

# (city, Wikipedia title)
PLACES = [("Singapore", t) for t in SG_SEARCH] + [
    ("London", "Tower of London"), ("London", "Tower Bridge"), ("London", "St Paul's Cathedral"),
    ("London", "Palace of Westminster"), ("London", "Westminster Abbey"), ("London", "Trafalgar Square"),
    ("London", "Piccadilly Circus"), ("London", "London Bridge"), ("London", "Buckingham Palace"),
    ("London", "Covent Garden"), ("London", "British Museum"), ("London", "Royal Exchange, London"),
    ("London", "Fleet Street"), ("London", "Oxford Street"), ("London", "Greenwich"),
    ("Edinburgh", "Edinburgh Castle"), ("Edinburgh", "Royal Mile"), ("Edinburgh", "Princes Street"),
    ("Dublin", "O'Connell Street"), ("Dublin", "Trinity College Dublin"),
    ("Paris", "Eiffel Tower"), ("Paris", "Notre-Dame de Paris"), ("Paris", "Arc de Triomphe"),
    ("Paris", "Louvre"), ("Paris", "Sacré-Cœur, Paris"), ("Paris", "Place de la Concorde"),
    ("Paris", "Pont Neuf"), ("Paris", "Champs-Élysées"), ("Paris", "Moulin Rouge"),
    ("Rome", "Colosseum"), ("Rome", "Pantheon, Rome"), ("Rome", "Trevi Fountain"),
    ("Rome", "St. Peter's Basilica"), ("Rome", "Roman Forum"), ("Rome", "Spanish Steps"), ("Rome", "Piazza Navona"),
    ("Venice", "St Mark's Basilica"), ("Venice", "Rialto Bridge"),
    ("Florence", "Ponte Vecchio"), ("Florence", "Florence Cathedral"),
    ("Barcelona", "Sagrada Família"), ("Barcelona", "La Rambla"), ("Madrid", "Puerta del Sol"),
    ("Amsterdam", "Dam Square"), ("Amsterdam", "Rijksmuseum"),
    ("Berlin", "Brandenburg Gate"), ("Berlin", "Reichstag building"), ("Berlin", "Unter den Linden"),
    ("Vienna", "St. Stephen's Cathedral, Vienna"), ("Vienna", "Vienna State Opera"),
    ("Prague", "Charles Bridge"), ("Prague", "Old Town Square"),
    ("Budapest", "Hungarian Parliament Building"), ("Budapest", "Széchenyi Chain Bridge"),
    ("Istanbul", "Hagia Sophia"), ("Istanbul", "Galata Tower"),
    ("Athens", "Parthenon"), ("Moscow", "Red Square"), ("Moscow", "Saint Basil's Cathedral"),
    ("Saint Petersburg", "Winter Palace"), ("Stockholm", "Gamla stan"), ("Copenhagen", "Nyhavn"),
    ("New York", "Brooklyn Bridge"), ("New York", "Times Square"), ("New York", "Flatiron Building"),
    ("New York", "Grand Central Terminal"), ("New York", "Statue of Liberty"), ("New York", "Empire State Building"),
    ("New York", "Wall Street"), ("New York", "Fifth Avenue"), ("New York", "Central Park"),
    ("Washington", "United States Capitol"), ("Washington", "Washington Monument"),
    ("Boston", "Faneuil Hall"), ("Chicago", "Chicago Water Tower"),
    ("San Francisco", "Golden Gate Bridge"), ("San Francisco", "Ferry Building"),
    ("Toronto", "Old City Hall (Toronto)"), ("Montreal", "Notre-Dame Basilica (Montreal)"),
    ("Hong Kong", "Victoria Harbour"), ("Shanghai", "The Bund"),
    ("Tokyo", "Nihonbashi (bridge)"), ("Tokyo", "Ginza"), ("Tokyo", "Sensō-ji"),
    ("Sydney", "Sydney Harbour Bridge"), ("Melbourne", "Flinders Street railway station"),
    ("Cairo", "Great Pyramid of Giza"),
]


def get(url):
    for i in range(4):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
        except Exception as e:
            if i == 3: raise
            time.sleep(2 + i * 3)


def summary(title):
    d = get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe=""))
    c = d.get("coordinates") or {}
    return {"title": d.get("title", title), "extract": d.get("extract", ""), "description": d.get("description", ""),
            "url": d.get("content_urls", {}).get("desktop", {}).get("page", ""), "lat": c.get("lat"), "lon": c.get("lon")}


def plain(s):
    t = html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
    if len(t) % 2 == 0 and len(t) > 1 and t[: len(t) // 2] == t[len(t) // 2:]:
        t = t[: len(t) // 2]
    return re.sub(r"\s+", " ", t)


def old_photos(lat, lon, metres=1000):
    # Whole metres: Commons ignores a decimal radius and then searches the whole world.
    decades = " OR ".join(f"{d}0s" for d in range(185, 197))
    q = f'nearcoord:{metres}m,{lat:.5f},{lon:.5f} filetype:bitmap ({decades} OR "old photograph" OR photochrom)'
    return search_old(q)


def old_photos_named(term):
    """Old photos whose title or description names the place (for Singapore, where few are geotagged)."""
    keep = [term.lower(), "singapore", "s'pore", "singapura"]
    return [p for p in search_old(f'"{term}" Singapore filetype:bitmap')
            if any(k in (p["title"] + " " + p["desc"]).lower() for k in keep)]


def search_old(q):
    d = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(
        action="query", format="json", generator="search", gsrsearch=q, gsrnamespace=6, gsrlimit=50,
        prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=640,
        iiextmetadatafilter="DateTimeOriginal|Artist|LicenseShortName|LicenseUrl|ImageDescription")))
    out, seen = [], set()
    for p in sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p["title"]):
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata") or {}
        if not isinstance(m, dict): continue
        y = re.search(r"\b1[6-9]\d\d\b", plain(m.get("DateTimeOriginal", {}).get("value")))
        if not y or int(y.group()) >= 1980 or not ii.get("thumburl"): continue
        key = p["title"][:40]
        if key in seen: continue
        seen.add(key)
        desc = plain(m.get("ImageDescription", {}).get("value"))
        name = re.sub(r"\.(jpe?g|png|tiff?|gif)$", "", p["title"][5:], flags=re.I).replace("_", " ")
        out.append({"year": int(y.group()), "title": name[:120], "desc": desc[:220],
                    "thumb": ii["thumburl"], "w": ii.get("thumbwidth"), "h": ii.get("thumbheight"),
                    "page": ii.get("descriptionurl", ""), "artist": plain(m.get("Artist", {}).get("value"))[:80],
                    "licence": plain(m.get("LicenseShortName", {}).get("value")),
                    "licenceUrl": plain(m.get("LicenseUrl", {}).get("value"))})
    return sorted(out, key=lambda x: x["year"])[:12]


def slug(s):
    s = s.lower().replace("&", "and").replace("'", "").replace("’", "")
    s = re.sub(r"[àáâäã]", "a", s); s = re.sub(r"[èéêë]", "e", s); s = re.sub(r"[ìíîï]", "i", s)
    s = re.sub(r"[òóôöõ]", "o", s); s = re.sub(r"[ùúûü]", "u", s); s = s.replace("ç", "c").replace("ß", "ss").replace("ō", "o").replace("ő", "o")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def fetch(refresh=False):
    cache = {} if refresh or not CACHE.exists() else json.loads(CACHE.read_text())
    for city, title in PLACES:
        if title in cache: continue
        try:
            s = summary(title)
            s["city"] = city
            if title in SG_SEARCH: s["photos"] = old_photos_named(SG_SEARCH[title])
            else: s["photos"] = old_photos(s["lat"], s["lon"]) if s["lat"] is not None else []
            cache[title] = s
            print(f"{title}: {len(s['photos'])} old photos", flush=True)
        except Exception as e:
            print(f"{title}: failed {e}", flush=True)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
        time.sleep(0.5)
    return cache


CSS = """
:root{--paper:#F3ECDF;--ink:#2A2119;--sub:#7A6B5A;--terra:#B4532A;--card:#FBF7EF;--line:#E3D7C3}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
a{color:var(--terra)}h1,h2{font-family:"New York","Iowan Old Style",Georgia,serif;line-height:1.15;letter-spacing:-.01em}
h1{font-size:clamp(30px,5vw,46px);margin:.2em 0 .3em}h2{font-size:26px;margin:1.6em 0 .5em}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}.bar{border-bottom:1px solid var(--line);padding:14px 0}
.bar a{color:var(--ink);text-decoration:none;font-weight:700;font-family:Georgia,serif;font-size:20px}
.crumb{font-size:14px;color:var(--sub);margin-top:22px}.crumb a{color:var(--sub)}
.lead{color:var(--sub);font-size:19px;max-width:760px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px}
figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
figure img{width:100%;height:190px;object-fit:cover;display:block;filter:grayscale(.1)}
figcaption{padding:10px 12px 12px;font-size:14px;color:var(--sub)}figcaption b{color:var(--terra);font-size:18px;display:block}
.story{max-width:760px}.src{font-size:13px;color:var(--sub)}
.cta{margin:34px 0;padding:26px;border-radius:20px;background:var(--ink);color:#F3ECDF;display:flex;gap:22px;align-items:center;flex-wrap:wrap}
.cta h2{margin:0 0 6px;color:#fff}.cta p{margin:0;color:#d9ccb6}.cta .btn{background:var(--terra);color:#fff;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:700;white-space:nowrap}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.cards a{display:block;padding:14px 16px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink)}
.cards small{display:block;color:var(--sub)}footer{margin:50px 0 30px;font-size:13px;color:var(--sub)}
"""


def head(title, desc, url, image):
    return f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id=6760963039, app-argument={url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:site_name" content="Oldground">
<meta property="og:url" content="{url}"><meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">{f'<meta property="og:image" content="{html.escape(image)}">' if image else ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="google-adsense-account" content="ca-pub-4700173493911987">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4700173493911987" crossorigin="anonymous"></script>
<link rel="icon" href="../img/icon.jpg">
<style>{CSS}</style>
</head><body>
<div class="bar"><div class="wrap"><a href="../">Oldground</a></div></div>
<main class="wrap">"""


FOOT = """<footer>Old photographs from <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, each under the licence shown, linked to its source page.
Stories from <a href="https://en.wikipedia.org/">Wikipedia</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>).
Street views in the app: Apple Look Around. <a href="../">About Oldground</a> · <a href="./">All places</a></footer>
</main></body></html>
"""


def page(p, others):
    s, photos = slug(p["title"]), p["photos"]
    url = BASE + s + ".html"
    years = f"{photos[0]['year']}–{photos[-1]['year']}" if photos[0]["year"] != photos[-1]["year"] else str(photos[0]["year"])
    title = f"{p['title']}: old photos, then and now ({years}) | Oldground"
    desc = f"{len(photos)} dated old photographs taken near {p['title']}, {p['city']}, from {years}, and the story of the place. Stand there today and line one up with your camera in Oldground."
    figs = []
    for ph in photos:
        lic = f'<a href="{html.escape(ph["licenceUrl"])}" rel="license nofollow">{html.escape(ph["licence"])}</a>' if ph["licenceUrl"] else html.escape(ph["licence"])
        figs.append(f"""<figure><a href="{html.escape(ph['page'])}" rel="nofollow"><img src="{html.escape(ph['thumb'])}" alt="{html.escape(p['title'])} in {ph['year']}: {html.escape(ph['title'])}" loading="lazy" width="{ph['w'] or 640}" height="{ph['h'] or 480}"></a>
<figcaption><b>{ph['year']}</b>{html.escape(ph['title'])}<br>{html.escape(ph['artist'] or 'Unknown author')} · {lic}</figcaption></figure>""")
    near = [o for o in others if o["city"] == p["city"] and o["title"] != p["title"]][:6] or others[:6]
    cards = "".join(f'<a href="{slug(o["title"])}.html">{html.escape(o["title"])}<small>{o["city"]} · {len(o["photos"])} old photos</small></a>' for o in near)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "TouristAttraction", "name": p["title"], "description": p["description"] or p["extract"][:200],
         "geo": {"@type": "GeoCoordinates", "latitude": p["lat"], "longitude": p["lon"]}, "url": url, "sameAs": p["url"],
         "image": [{"@type": "ImageObject", "contentUrl": ph["thumb"], "creator": {"@type": "Person", "name": ph["artist"] or "Unknown"},
                    "license": ph["licenceUrl"] or None, "dateCreated": str(ph["year"]), "acquireLicensePage": ph["page"]} for ph in photos]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Oldground", "item": "https://gosgapps.com/oldground/"},
            {"@type": "ListItem", "position": 2, "name": "Then and now", "item": BASE},
            {"@type": "ListItem", "position": 3, "name": p["title"], "item": url}]}]}
    return head(title, desc, url, photos[0]["thumb"]) + f"""
<div class="crumb"><a href="../">Oldground</a> › <a href="./">Then and now</a> › {html.escape(p['city'])}</div>
<h1>{html.escape(p['title'])}, then and now</h1>
<p class="lead">{len(photos)} dated photographs taken within a kilometre of {html.escape(p['title'])} in {html.escape(p['city'])}, from {years}. Tap one to see its source.</p>
<div class="grid">{''.join(figs)}</div>
<section class="cta"><div style="flex:1;min-width:240px"><h2>Stand here today</h2><p>Open {html.escape(p['title'])} in Oldground: walk the street as it is now in Look Around, hold an old photo over your camera and take the same shot, and hear the story read aloud.</p></div>
<a class="btn" href="{APP}?ct=web-places">Get Oldground for iPhone</a></section>
<section class="story"><h2>The story of {html.escape(p['title'])}</h2><p>{html.escape(p['extract'])}</p>
<p class="src">From <a href="{html.escape(p['url'])}">Wikipedia</a>, CC BY-SA 4.0.</p></section>
<h2>More places, then and now</h2><div class="cards">{cards}</div>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
""" + FOOT


def index(places):
    by = {}
    for p in places: by.setdefault(p["city"], []).append(p)
    blocks = "".join(f'<h2>{html.escape(c)}</h2><div class="cards">' + "".join(
        f'<a href="{slug(p["title"])}.html">{html.escape(p["title"])}<small>{len(p["photos"])} old photos · {p["photos"][0]["year"]}–{p["photos"][-1]["year"]}</small></a>' for p in ps) + "</div>"
        for c, ps in by.items())
    n = sum(len(p["photos"]) for p in places)
    title = "Then and now: old photos of famous places | Oldground"
    desc = f"{n} dated old photographs of {len(places)} famous places, from Singapore to Paris, Rome and New York. See each place then, and stand there today with Oldground."
    return head(title, desc, BASE, places[0]["photos"][0]["thumb"]) + f"""
<div class="crumb"><a href="../">Oldground</a> › Then and now</div>
<h1>Then and now</h1>
<p class="lead">{n} old photographs of {len(places)} famous places, each dated and credited. Pick a place, see it as it was, then stand there today in Oldground.</p>
<section class="cta"><div style="flex:1;min-width:240px"><h2>Line it up</h2><p>In Oldground, hold an old photo over your camera where it was taken, take the same shot and share both.</p></div>
<a class="btn" href="{APP}?ct=web-places">Get Oldground for iPhone</a></section>
{blocks}
""" + FOOT


def main():
    cache = fetch("--refresh" in sys.argv)
    places = [cache[t] for _, t in PLACES if t in cache and len(cache[t]["photos"]) >= 3 and cache[t].get("lat") is not None]
    OUT.mkdir(parents=True, exist_ok=True)
    for p in places:
        (OUT / f"{slug(p['title'])}.html").write_text(page(p, places))
    (OUT / "index.html").write_text(index(places))
    today = date.today().isoformat()
    urls = [BASE] + [BASE + slug(p["title"]) + ".html" for p in places]
    (ROOT / "sitemap-oldground.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
    # The app reads this to open /oldground/places/<slug>.html links (Universal Links) and to link back here.
    index_json = [{"slug": slug(p["title"]), "title": p["title"], "city": p["city"], "lat": round(p["lat"], 5), "lon": round(p["lon"], 5),
                   "photos": len(p["photos"])} for p in places]
    (OUT.parent / "places.json").write_text(json.dumps(index_json, ensure_ascii=False, separators=(",", ":")))
    if APP_COPY.parent.exists(): APP_COPY.write_text(json.dumps(index_json, ensure_ascii=False, indent=1))
    aasa = ROOT / ".well-known" / "apple-app-site-association"
    aasa.parent.mkdir(exist_ok=True)
    aasa.write_text(json.dumps({"applinks": {"details": [{"appIDs": ["F2U8GNYR5S.com.bestappsclub.Saga"],
        "components": [{"/": "/oldground/places/*", "comment": "Oldground then-and-now place pages"}]}]}}, indent=1))
    print(f"{len(places)} pages, {sum(len(p['photos']) for p in places)} photos; skipped {len(PLACES) - len(places)}")


if __name__ == "__main__":
    main()
