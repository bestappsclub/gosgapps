#!/usr/bin/env python3
"""Build the per-app landing pages (/<slug>/index.html + og-card) from tools/apps_content.py.

Usage:  python3 tools/apppages.py            # all apps
        python3 tools/apppages.py mezo map

Live facts (price, rating, version, languages) come from the iTunes lookup API at build time,
so the page never claims a price or rating the App Store does not show.
Screenshots: <slug>/img/sN.jpg, pulled once from the App Store at 720x1565 (see fetch_shots()).
"""
import json, os, re, sys, html, urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apps_content import APPS, ORDER  # noqa: E402

SITE = "https://gosgapps.com"
TODAY = date.today().isoformat()
PT = "127920570"
DEV_URL = "https://apps.apple.com/developer/id1632188995"
APPLE_EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
LEGAL = "https://bestappsclub.github.io/application/"
GTAG = ('<script async src="https://www.googletagmanager.com/gtag/js?id=G-153BDPCC9N"></script>\n'
        "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());"
        "gtag('config','G-153BDPCC9N',{allow_google_signals:false,allow_ad_personalization_signals:false});</script>")
APPLE_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.65.8-3.33.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.19-.02 1.94-1.08 2.66-2.14.84-1.23 1.18-2.42 1.2-2.48-.03-.01-2.3-.88-2.32-3.54zM14.2 6.1c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.56-1.23z"/></svg>')

LANG_NAMES = {"EN": "English", "ZH": "Chinese", "AR": "Arabic", "NL": "Dutch", "FR": "French", "DE": "German",
              "HE": "Hebrew", "HI": "Hindi", "ID": "Indonesian", "IT": "Italian", "JA": "Japanese", "KO": "Korean",
              "MS": "Malay", "PL": "Polish", "PT": "Portuguese", "RO": "Romanian", "RU": "Russian", "ES": "Spanish",
              "SV": "Swedish", "TA": "Tamil", "TH": "Thai", "TR": "Turkish", "UK": "Ukrainian", "VI": "Vietnamese"}

T = {
    "en": dict(features="Features", faq="FAQ", glance="At a glance", get="Get the app", dl="Download on the",
               more="And there's more", privacy="Privacy", questions="Common questions", related="More apps from Best Apps Club",
               product="Product", help="Help", legal="Legal", support="Support", contact="Contact", pp="Privacy policy",
               terms="Terms of use", updated="Last updated", home="All apps", dev="Developer", price="Price",
               devices="Devices", langs="Languages", version="Current version", rating="App Store rating",
               ratings="ratings", rating1="rating", free="Free", lang_more="and {n} more"),
    "zh": dict(features="功能", faq="常见问题", glance="一览", get="下载 App", dl="在 App Store",
               more="还有更多", privacy="隐私", questions="常见问题", related="Best Apps Club 的其他 App",
               product="产品", help="帮助", legal="法律", support="支持", contact="联系我们", pp="隐私政策",
               terms="使用条款", updated="最后更新", home="全部 App", dev="开发者", price="价格",
               devices="设备", langs="语言", version="当前版本", rating="App Store 评分",
               ratings="个评分", rating1="个评分", free="免费", lang_more="等 {n} 种"),
}


def lookup(app_id, country):
    url = f"https://itunes.apple.com/lookup?id={app_id}&country={country}"
    import time
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                d = json.load(r)
            break
        except OSError:
            cache = os.environ.get("LOOKUP_CACHE")
            if cache and os.path.exists(os.path.join(cache, f"{app_id}-{country}.json")):
                d = json.load(open(os.path.join(cache, f"{app_id}-{country}.json")))
                break
            if attempt == 4:
                raise
            time.sleep(3 * (attempt + 1))
    return d["results"][0] if d.get("resultCount") else None


def live_facts(a):
    """Price from the storefront we link to; rating from whichever storefront has the most ratings."""
    stores = {c: lookup(a["id"], c) for c in ("us", "sg")}
    link_c = a.get("store") or "us"
    main = stores.get(link_c) or stores["us"] or stores["sg"]
    if not main:
        raise SystemExit(f"{a['slug']}: not on the App Store (lookup empty)")
    best = max((s for s in stores.values() if s), key=lambda s: s.get("userRatingCount", 0))
    return dict(r=main, price=main.get("price", 0), currency=main.get("currency", "USD"),
                fprice=main.get("formattedPrice", "Free"), version=main["version"],
                minos=main.get("minimumOsVersion", "17.0"), langs=main.get("languageCodesISO2A", ["EN"]),
                store_name=main["trackName"], rating=best.get("averageUserRating", 0),
                rcount=best.get("userRatingCount", 0), shots=main.get("screenshotUrls", []),
                ipad=bool(main.get("ipadScreenshotUrls")), released=main.get("currentVersionReleaseDate", "")[:10])


def fetch_shots(a, f):
    d = os.path.join(ROOT, a["slug"], "img")
    os.makedirs(d, exist_ok=True)
    for n, u in enumerate(f["shots"], 1):
        p = os.path.join(d, f"s{n}.jpg")
        if not os.path.exists(p):
            urllib.request.urlretrieve(re.sub(r"/[^/]+$", "/720x1565bb.jpg", u), p)
    p = os.path.join(d, "icon.jpg")
    if not os.path.exists(p):
        urllib.request.urlretrieve(re.sub(r"/[^/]+$", "/512x512bb.jpg", f["r"]["artworkUrl512"]), p)


def store_url(a, ct):
    region = f"{a['store']}/" if a.get("store") else ""
    base = a.get("ct_base") or f"web-{a['slug']}"
    return f"https://apps.apple.com/{region}app/id{a['id']}?pt={PT}&amp;ct={base}{('-' + ct) if ct else ''}"


def lang_list(codes, t, lang):
    seen, names = set(), []
    for c in codes:
        if c not in seen:
            seen.add(c)
            names.append(LANG_NAMES.get(c, c))
    if "EN" in seen:
        names.remove("English")
        names.insert(0, "English")
    if len(names) <= 6:
        return ", ".join(names) if lang == "en" else "、".join({"English": "英语", "Chinese": "中文（简体、繁體）"}.get(n, n) for n in names)
    return ", ".join(names[:5]) + " " + t["lang_more"].format(n=len(names) - 5)


def og_card(a, f):
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1200, 630
    c = a["theme"]["brand"].lstrip("#")
    bg = tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img)
    font = "/System/Library/Fonts/Hiragino Sans GB.ttc"
    big = None
    small = ImageFont.truetype(font, 32, index=0)
    icon = Image.open(os.path.join(ROOT, a["slug"], "img", "icon.jpg")).convert("RGB").resize((150, 150))
    m = Image.new("L", (150, 150), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, 149, 149), 34, fill=255)
    img.paste(icon, (64, 70), m)
    def fit(line, size, idx):
        while size > 18:
            fo = ImageFont.truetype(font, size, index=idx)
            if d.textlength(line, font=fo) <= 550:
                return fo
            size -= 2
        return ImageFont.truetype(font, size, index=idx)
    y = 250
    for line in a["og_title"].split("\n"):
        d.text((64, y), line, font=fit(line, 64, 2), fill="white")
        y += 80
    y += 10
    for line in a["og_sub"].split("\n"):
        d.text((64, y), line, font=fit(line, 32, 0), fill=(255, 255, 255))
        y += 44
    for k, s in enumerate(a["hero"][:2]):
        sh = Image.open(os.path.join(ROOT, a["slug"], "img", s)).convert("RGB")
        sh = sh.resize((250, int(250 * sh.height / sh.width)))
        mk = Image.new("L", sh.size, 0)
        ImageDraw.Draw(mk).rounded_rectangle((0, 0, sh.width - 1, sh.height - 1), 28, fill=255)
        img.paste(sh, (W - 560 + k * 270, 60 + (1 - k) * 50), mk)
    img.save(os.path.join(ROOT, a["slug"], "img", "og-card.jpg"), quality=82)


def esc(s):
    return html.escape(s, quote=True)


def jsonld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s).replace("&amp;", "&")


def build(a, f):
    lang = a.get("lang", "en")
    t = T[lang]
    slug = a["slug"]
    url = f"{SITE}/{slug}/"
    legal = a.get("legal_url") or LEGAL + a["legal"] + "/"  # GoSG apps: gosgapps.com/<slug>/ (shared/gosg-brand)
    terms = legal + "terms.html" if a.get("has_terms") else APPLE_EULA
    th = a["theme"]
    if f["price"] == 0:
        price_txt = t["free"]
    else:
        price_txt = f'{f["currency"]} {f["price"]:.2f}' + (" on the US App Store (prices vary by country)" if lang == "en" else "（美区价格，各地不同）")
    price_note = a.get("price_note", "")
    langs = lang_list(f["langs"], t, lang)
    devices = a.get("devices") or ("iPhone and iPad" if f["ipad"] else "iPhone")
    devices_full = f"{devices}, iOS {f['minos'].rstrip('0').rstrip('.') if f['minos'].endswith('.0') else f['minos']} or later"
    if lang == "zh":
        devices_full = f"{a.get('devices_zh', 'iPhone 和 iPad')}，iOS {f['minos'].split('.')[0]} 或更高版本"
    rating_txt = ""
    if f["rcount"] > 0:
        rating_txt = f"{f['rating']:.1f} / 5 ({f['rcount']} {t['ratings'] if f['rcount'] > 1 else t['rating1']})"

    app_ld = {
        "@context": "https://schema.org", "@type": "SoftwareApplication", "@id": url + "#app",
        "name": a["name"], "alternateName": a.get("alternate", f["store_name"]),
        "operatingSystem": f"iOS {f['minos']} or later", "applicationCategory": a["category"],
        "offers": {"@type": "Offer", "price": f"{f['price']:.2f}".rstrip("0").rstrip(".") if f["price"] else "0",
                   "priceCurrency": f["currency"]},
        "url": url, "downloadUrl": re.sub(r"\?.*", "", store_url(a, "")), "installUrl": re.sub(r"\?.*", "", store_url(a, "")),
        "description": strip_tags(a["summary"]), "image": f"{url}img/og-card.jpg",
        "screenshot": [f"{url}img/{s}" for s in a["hero"]],
        "softwareVersion": f["version"], "dateModified": TODAY,
        "inLanguage": sorted({c.lower() for c in f["langs"]}),
        "author": {"@id": f"{SITE}/#org"}, "publisher": {"@id": f"{SITE}/#org"},
    }
    if f["rcount"] > 0:
        app_ld["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": round(f["rating"], 1),
                                     "ratingCount": f["rcount"], "bestRating": 5, "worstRating": 1}
    org_ld = {"@context": "https://schema.org", "@type": "Organization", "@id": f"{SITE}/#org", "name": "Best Apps Club",
              "url": f"{SITE}/", "email": "bestappsclub@gmail.com", "sameAs": [DEV_URL]}
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": strip_tags(q), "acceptedAnswer": {"@type": "Answer", "text": strip_tags(ans)}}
                             for q, ans in a["faq"]]}
    crumbs_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Best Apps Club", "item": f"{SITE}/"},
        {"@type": "ListItem", "position": 2, "name": a["name"], "item": url}]}
    page_ld = {"@context": "https://schema.org", "@type": "WebPage", "url": url, "name": strip_tags(a["title"]),
               "inLanguage": "zh-Hans" if lang == "zh" else "en", "dateModified": TODAY,
               "about": {"@id": url + "#app"}, "isPartOf": {"@type": "WebSite", "@id": f"{SITE}/#site", "url": f"{SITE}/"}}

    def badge(ct):
        return (f'<a class="badge" href="{store_url(a, ct)}" aria-label="{esc(a["name"])} – {t["dl"]} App Store">{APPLE_SVG}'
                f'<span><small>{t["dl"]}</small><b>App Store</b></span></a>')

    rows = []
    for k, (eb, h3, p, img, alt) in enumerate(a["rows"]):
        # img is a screenshot file name, or {"html": ...} for an HTML illustration (e.g. an example card)
        media = (f'<img src="img/{img}" alt="{esc(alt)}" width="720" height="1565" loading="lazy">' if isinstance(img, str)
                 else img["html"])
        rows.append(f'<div class="row{" flip" if k % 2 else ""}"><div><p class="eyebrow">{eb}</p><h3>{h3}</h3><p>{p}</p></div>{media}</div>')
    cards = "".join(f'<div class="f"><i>{e}</i><h3>{h}</h3><p>{p}</p></div>' for e, h, p in a["cards"])
    faq = "".join(f"<details><summary>{q}</summary><p>{ans}</p></details>" for q, ans in a["faq"])
    glance = [(t["dev"], f'Best Apps Club (<a href="{DEV_URL}">App Store developer page</a>)' if lang == "en" else f'Best Apps Club（<a href="{DEV_URL}">App Store 开发者页面</a>）'),
              (t["price"], price_txt + (f" · {price_note}" if price_note else "")),
              (t["devices"], devices_full), (t["langs"], langs)]
    glance += a.get("facts", [])
    # Page describes a version still in review: say so until the App Store shows it.
    pending = a.get("min_version") and tuple(map(int, f["version"].split("."))) < tuple(map(int, a["min_version"].split(".")))
    if pending:
        glance.append(("Coming in " + a["min_version"], f'Some features above arrive in version {a["min_version"]}; the App Store may still show version {f["version"]} under its earlier name ({esc(f["store_name"])}) until it is released'))
    glance += [(t["version"], f'{f["version"]}' + (f" ({f['released']})" if f["released"] else ""))]
    if rating_txt:
        glance.append((t["rating"], rating_txt))
    glance.append((t["updated"], TODAY))
    glance_html = "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in glance)
    rel = []
    for s in a["related"]:
        r = APPS.get(s) or EXISTING[s]
        rel.append(f'<a class="card" href="../{s}/"><small>{r["kicker"]}</small><b>{r["name"]}</b><span>{r["blurb"]}</span></a>')
    import subprocess
    for path, kick, name, blurb in a.get("extra_cards", []):
        tracked = subprocess.run(["git", "ls-files", path.strip("/")], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if tracked:
            rel.insert(0, f'<a class="card" href="{path}"><small>{kick}</small><b>{name}</b><span>{blurb}</span></a>')
    chips = "".join(f"<span>{c}</span>" for c in a["chips"])
    ops = "".join(f"<span>{o}</span>" for o in a["ops"][1:])
    extra = a.get("extra_html", "")
    hl = "zh-Hans" if lang == "zh" else "en"
    title = a["title"]
    upd = f'{t["updated"]}: <time datetime="{TODAY}">{TODAY}</time>'
    pending_note = (f'<p class="updated">Version {a["min_version"]} with these features is rolling out; the App Store may still show version {f["version"]} as {esc(f["store_name"])}.</p>' if pending else "")

    out = f"""<!doctype html>
<html lang="{hl}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(a['desc'])}">
<link rel="canonical" href="{url}">
<meta name="apple-itunes-app" content="app-id={a['id']}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="{th['bg']}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{esc(a['name'])}">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="{'zh_CN' if lang == 'zh' else 'en_US'}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(a['desc'])}">
<meta property="og:image" content="{url}img/og-card.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(a['desc'])}">
<meta name="twitter:image" content="{url}img/og-card.jpg">
<link rel="icon" href="img/icon.jpg">
<link rel="apple-touch-icon" href="img/icon.jpg">
<link rel="stylesheet" href="site.css">
<style>
:root{{--bg:{th['bg']};--surface:#fff;--surface2:{th['soft']};--text:{th['ink']};--muted:{th['muted']};--line:{th['line']};--brand:{th['brand']};--on-brand:#fff;--shadow:0 18px 44px {th['shadow']}}}
body{{background:var(--bg)}}
.hero{{background:radial-gradient(1200px 500px at 85% -10%,{th['soft']},transparent 60%),var(--bg)}}
.hero::before,.hero::after{{display:none}}
.bar{{background:color-mix(in srgb,var(--bg) 88%,transparent)}}
.chips span{{background:var(--surface)}}
.phones img,.row img{{aspect-ratio:720/1565;height:auto;object-fit:cover}}
.row img{{max-width:280px;max-height:none;justify-self:center}}
.summary{{font-size:15px;color:var(--muted);margin-top:14px;max-width:36em}}
.updated{{font-size:13px;color:var(--muted)}}
{a.get('css', '')}
</style>
{jsonld(app_ld)}
{jsonld(faq_ld)}
{jsonld(crumbs_ld)}
{jsonld(page_ld)}
{jsonld(org_ld)}
{GTAG}
</head>
<body>
<header class="bar"><div class="wrap">
  <a class="logo" href="./"><img src="img/icon.jpg" alt="" width="30" height="30"> {a['name']}</a>
  <nav><a href="#features">{t['features']}</a><a href="#glance">{t['glance']}</a><a href="#faq">{t['faq']}</a><a href="../">{t['home']}</a>
  <a class="get" href="{store_url(a, 'nav')}">{t['get']}</a></nav>
</div></header>

<main>
<section class="hero"><div class="wrap grid2">
  <div>
    <p class="eyebrow">{a['eyebrow']}</p>
    <h1>{a['h1']}</h1>
    <p class="lead">{a['lead']}</p>
    <div class="cta">{badge('hero')}<span class="note">{a['cta_note']}</span></div>{pending_note}
    <div class="chips">{chips}</div>
    <p class="summary" id="summary">{a['summary']}</p>
    <p class="updated">{upd}</p>
  </div>
  <div class="phones"><img src="img/{a['hero'][0]}" alt="{esc(a['hero_alt'][0])}" width="720" height="1565"><img src="img/{a['hero'][1]}" alt="{esc(a['hero_alt'][1])}" width="720" height="1565"></div>
</div></section>

<section class="ops"><div class="wrap">
  <b>{a['ops'][0]}</b>{ops}
</div></section>

<section id="features"><div class="wrap">
  <p class="eyebrow">{a['features_eyebrow']}</p><h2>{a['features_h2']}</h2>
  {''.join(rows)}
</div></section>

<section class="more-grid"><div class="wrap">
  <h2>{a.get('cards_h2', t['more'])}</h2>
  <div class="grid4">{cards}</div>
</div></section>
{extra}
<section><div class="wrap narrow">
  <p class="eyebrow">{t['privacy']}</p><h2>{a['privacy'][0]}</h2>
  <p class="lead dark">{a['privacy'][1]}</p>
</div></section>

<section id="glance" class="more-grid"><div class="wrap">
  <h2>{t['glance']}</h2>
  <dl class="glance">{glance_html}</dl>
</div></section>

<section id="faq"><div class="wrap narrow">
  <h2>{t['questions']}</h2>{faq}
</div></section>

<section><div class="wrap">
  <div class="head"><h2>{t['related']}</h2><a href="../">{t['home']} →</a></div>
  <div class="cards">{''.join(rel)}</div>
</div></section>

<section class="final"><div class="wrap">
  <img src="img/icon.jpg" alt="{esc(a['name'])} icon" class="bigicon" width="84" height="84"><h2>{a['final']}</h2>{badge('bottom')}
</div></section>
</main>

<footer><div class="wrap cols">
  <div><b>{a['name']}</b><p>{a['footer']}</p><p class="updated">{upd}</p></div>
  <div><b>{t['product']}</b><a href="#features">{t['features']}</a><a href="#glance">{t['glance']}</a><a href="#faq">{t['faq']}</a><a href="{store_url(a, 'footer')}">App Store</a></div>
  <div><b>{t['help']}</b><a href="{legal}support.html">{t['support']}</a><a href="mailto:bestappsclub@gmail.com">{t['contact']}</a><a href="../">{t['home']}</a></div>
  <div><b>{t['legal']}</b><a href="{legal}privacy.html">{t['pp']}</a><a href="{terms}">{t['terms']}</a></div>
</div><div class="wrap fine">© 2026 Best Apps Club{(' · ' + a['credit']) if a.get('credit') else ''}</div></footer>
</body>
</html>
"""
    d = os.path.join(ROOT, slug)
    with open(os.path.join(d, "index.html"), "w") as fh:
        fh.write(out)
    # shared stylesheet: same file as /bus/ and /oldground/
    src = os.path.join(ROOT, "oldground", "site.css")
    with open(src) as s, open(os.path.join(d, "site.css"), "w") as o:
        o.write(s.read())


from apps_content import EXISTING  # noqa: E402

if __name__ == "__main__":
    want = sys.argv[1:] or ORDER
    fp = os.path.join(ROOT, "tools", "facts.json")
    facts = json.load(open(fp)) if os.path.exists(fp) else {}
    for s in want:
        a = APPS[s]
        f = live_facts(a)
        fetch_shots(a, f)
        og_card(a, f)
        build(a, f)
        facts[s] = {k: f[k] for k in ("price", "currency", "fprice", "version", "minos", "rating", "rcount", "store_name", "released")}
        facts[s]["langs"] = sorted(set(f["langs"]))
        json.dump(facts, open(fp, "w"), ensure_ascii=False, indent=1, sort_keys=True)
        print(f"{s}: v{f['version']} {f['fprice']} rating={f['rating']:.1f}x{f['rcount']} langs={len(set(f['langs']))}")
    import subprocess; subprocess.run([sys.executable, os.path.join(ROOT, "tools", "adsense.py")], check=False)  # AdSense in every page
