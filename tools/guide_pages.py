"""Builds the GoSG Guide web pages: 8 audio-walk pages and a vegan food list, in English and 简体中文.

Run: python3 tools/guide_pages.py
Data comes straight from the app (no copy to drift):
  - walks:  gosgGuide/android/app/src/main/assets/walks.json (generated from Walks.swift + WalksMore.swift)
  - vegan:  gosgGuide/GoSGGuide/Resources/guide-data.json  (OpenStreetMap diet:vegan / diet:vegetarian)
  - photos: gosgGuide/GoSGGuide/Resources/Spots/*.jpg + spot-photos.json (Wikimedia credits)
Writes guide/walks/, guide/zh/walks/, guide/vegan/, guide/zh/vegan/ and guide/img/walks/.
Narration is not published in full: each stop shows its first two sentences, the app plays the rest.
"""
import html
import json
import math
import pathlib
import subprocess
from urllib.parse import quote

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = pathlib.Path("/Users/iz/dev/ExploreMeApp/gosgGuide")
SITE = "https://gosgapps.com/guide/"
UPDATED = "2026-12-11"
STORE = "https://apps.apple.com/sg/app/id6845655400"
H = html.escape

walks = json.loads((APP / "android/app/src/main/assets/walks.json").read_text())
data = json.loads((APP / "GoSGGuide/Resources/guide-data.json").read_text())
credits = json.loads((APP / "GoSGGuide/Resources/spot-photos.json").read_text())

GA = ('<script async src="https://www.googletagmanager.com/gtag/js?id=G-153BDPCC9N"></script>\n'
      "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());"
      "gtag('config','G-153BDPCC9N',{allow_google_signals:false,allow_ad_personalization_signals:false});</script>")
CSS = """:root{--bg:#FFF8F3;--card:#fff;--text:#1d1b19;--sub:#5f6368;--brand:#C2410C;--line:#eadfd6;--veg:#4d7c0f}
@media (prefers-color-scheme:dark){:root{--bg:#14100D;--card:#1f1a16;--text:#f3efe9;--sub:#a8a29a;--brand:#FB923C;--line:#3a312a;--veg:#a3e635}}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif}
main{max-width:760px;margin:0 auto;padding:24px 16px 60px}a{color:var(--brand)}
h1{font-size:32px;line-height:1.2;margin:14px 0 8px}h2{font-size:22px;margin:32px 0 8px}h3{font-size:18px;margin:22px 0 4px}
.top{display:flex;gap:14px;font-size:15px;flex-wrap:wrap}.muted,.src{color:var(--sub);font-size:14px}
.lead{font-size:19px}.hero{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:18px;margin-top:8px}
.facts{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.facts span{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:15px}
.btn{display:inline-block;background:var(--brand);color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700;margin:6px 8px 6px 0}
.btn.alt{background:transparent;color:var(--brand);border:2px solid var(--brand)}
ol.stops{padding-left:22px}ol.stops li{margin:0 0 14px}ol.stops b{font-size:18px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:12px}
.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;color:inherit;text-decoration:none}
.card img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block}.card div{padding:10px 12px}.card b{display:block}.card small{color:var(--sub)}
.tryit{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:28px 0}
ul.veg{list-style:none;padding:0}ul.veg li{border-bottom:1px solid var(--line);padding:10px 0}ul.veg .tag{color:var(--veg);font-weight:600;font-size:14px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid var(--line);padding:6px 4px;text-align:left;font-size:15px}"""


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def first_sentences(text, zh, n=2):
    out, buf = [], ""
    for ch in text:
        buf += ch
        if (zh and ch in "。！？") or (not zh and ch in ".!?" and len(buf) > 25):
            out.append(buf.strip())
            buf = ""
            if len(out) == n:
                break
    return ("" if zh else " ").join(out) or text


def walk_km(w):
    s = w["stops"]
    return sum(km((s[i]["lat"], s[i]["lon"]), (s[i + 1]["lat"], s[i + 1]["lon"])) for i in range(len(s) - 1))


def gmaps_route(w):
    s = w["stops"]
    p = lambda x: f'{x["lat"]},{x["lon"]}'
    url = f"https://www.google.com/maps/dir/?api=1&travelmode=walking&origin={p(s[0])}&destination={p(s[-1])}"
    if len(s) > 2:
        url += "&waypoints=" + quote("|".join(p(x) for x in s[1:-1][:9]), safe=",")
    return url


def gmaps_place(name, lat, lon):
    return f"https://www.google.com/maps/search/?api=1&query={quote(name)}%20{lat},{lon}"


def page(path, lang, title, desc, body, alt_path, img=None, ld=None, depth=2):
    url = SITE + path
    up = "../" * depth
    hre = (f'<link rel="alternate" hreflang="{lang}" href="{url}">'
           f'<link rel="alternate" hreflang="{"zh-Hans" if lang == "en" else "en"}" href="{SITE + alt_path}">')
    og = f'<meta property="og:image" content="{img}">' if img else ""
    lds = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ""
    zh = lang != "en"
    nav = (f'<nav class="top"><a href="{up}{"zh/" if zh else ""}walks/">{"全部步行路线" if zh else "All walks"}</a>'
           f'<a href="{up}{"zh/" if zh else ""}vegan/">{"素食地图" if zh else "Vegan food"}</a>'
           f'<a href="{up}index.html">GoSG Guide</a><a href="{"/guide/" + alt_path}">{"English" if zh else "简体中文"}</a></nav>')
    return f"""<!doctype html>
<html lang="{lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{H(title)}</title>
<meta name="description" content="{H(desc)}">
<link rel="canonical" href="{url}">{hre}
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="apple-itunes-app" content="app-id=6845655400">
<meta property="og:type" content="article"><meta property="og:title" content="{H(title)}"><meta property="og:description" content="{H(desc)}"><meta property="og:url" content="{url}">{og}
<link rel="icon" href="{up}img/icon.jpg">
<style>{CSS}</style>
{GA}
{lds}
</head>
<body><main>
{nav}
{body}
<p class="muted" style="margin-top:40px"><a href="{up}support.html">Support</a> · <a href="{up}privacy.html">Privacy</a> · <a href="/">{"全部 GoSG App" if zh else "All GoSG apps"}</a> · {"更新于" if zh else "Updated"} {UPDATED} · © 2026 Best Apps Club</p>
</main><script src="/ads.js" defer></script>
</body></html>
"""


def tryit(zh, what, vegan=False):
    kind = "vegan" if vegan else "walk"
    if zh:
        head = "在 iPhone 地图上找素食" if vegan else "在 iPhone 上听完整讲解"
        return (f'<div class="tryit"><b>{head}</b><br>{what}免费、无广告、离线可用，英文和中文。'
                f'<br><a class="btn" href="{STORE}?ct=web-{kind}-zh">在 App Store 下载 GoSG Guide</a></div>')
    head = "Find vegan food on your iPhone map" if vegan else "Hear the full story on your iPhone"
    return (f'<div class="tryit"><b>{head}</b><br>{what} Free, no ads, works offline, in English and Chinese.'
            f'<br><a class="btn" href="{STORE}?ct=web-{kind}">Get GoSG Guide on the App Store</a></div>')


def credit_line(cover, zh):
    c = credits.get(cover)
    if not c:
        return ""
    return (f'<p class="src">{"封面照片" if zh else "Cover photo"}: <a href="{H(c["source"])}" rel="noopener">{H(c["author"])}</a>, {H(c["license"])}, Wikimedia Commons.</p>')


def copy_covers():
    out = ROOT / "guide/img/walks"
    out.mkdir(parents=True, exist_ok=True)
    for w in walks:
        dst = out / f'{w["cover"]}.jpg'
        if not dst.exists():
            subprocess.run(["sips", "-Z", "1200", "-s", "formatOptions", "70", str(APP / f'GoSGGuide/Resources/Spots/{w["cover"]}.jpg'),
                            "--out", str(dst)], check=True, capture_output=True)


def walk_page(w, i, zh):
    T = (lambda k: w[k + "Zh"]) if zh else (lambda k: w[k])
    stops = w["stops"]
    dist = walk_km(w)
    prefix = "zh/" if zh else ""
    path = f'{prefix}walks/{w["id"]}/'
    alt = f'{"" if zh else "zh/"}walks/{w["id"]}/'
    img = f'{SITE}img/walks/{w["cover"]}.jpg'
    if zh:
        title = f'{T("title")}｜新加坡免费自助语音导览（{len(stops)} 站）'
        desc = f'{T("blurb")} 全程约 {dist:.1f} 公里，{len(stops)} 站，{T("start")}。'
        facts = f'<span>{len(stops)} 站</span><span>约 {dist:.1f} 公里</span><span>免费</span><span>{H(T("start"))}</span>'
    else:
        title = f'{T("title")}: free self-guided audio walk in Singapore ({len(stops)} stops)'
        desc = f'{T("blurb")} About {dist:.1f} km, {len(stops)} stops. {T("start")}.'
        facts = f'<span>{len(stops)} stops</span><span>About {dist:.1f} km</span><span>Free</span><span>{H(T("start"))}</span>'
    items = "".join(
        f'<li id="stop-{s["id"]}"><b>{H(s["nameZh"] if zh else s["name"])}</b>'
        f'{" · " + H(s["name"]) if zh else ""}<br>{H(first_sentences(s["textZh"] if zh else s["text"], zh))} '
        f'<a href="{gmaps_place(s["name"], s["lat"], s["lon"])}" rel="noopener">{"地图" if zh else "Map"}</a></li>' for s in stops)
    others = [x for x in walks if x["id"] != w["id"]]
    cards = "".join(
        f'<a class="card" href="../{x["id"]}/"><img src="../../{"../" if zh else ""}img/walks/{x["cover"]}.jpg" alt="" loading="lazy">'
        f'<div><b>{H(x["titleZh"] if zh else x["title"])}</b><small>{len(x["stops"])} {"站" if zh else "stops"} · {walk_km(x):.1f} km</small></div></a>'
        for x in others[:4])
    if zh:
        how = ('<h2>怎么用</h2><p>戴上耳机，打开 GoSG Guide 里的这条路线，走到每一站时讲解会自动播放（用 GPS 判断，约 35 米内）。'
               '也可以在家先听，或者按下面的路线自己走。路线、站名和坐标来自新加坡国家文物局、旅游局和 OpenStreetMap 的公开数据。</p>')
        lst = "<h2>沿途各站</h2>"
        route = "在 Google 地图看步行路线"
    else:
        how = ('<h2>How it works</h2><p>Put your earphones in, open this walk in GoSG Guide, and each stop plays by itself when you arrive '
               '(GPS, within about 35 metres). You can also listen at home first, or just follow the stops below. '
               'Stops and coordinates come from public data from the National Heritage Board, the Singapore Tourism Board and OpenStreetMap.</p>')
        lst = "<h2>The stops</h2>"
        route = "Walking route on Google Maps"
    body = f"""<p class="muted">{"GoSG Guide 免费语音步行" if zh else "GoSG Guide free audio walk"} {i + 1}/{len(walks)}</p>
<h1>{H(T("title"))}</h1>
<p class="lead">{H(T("blurb"))}</p>
<img class="hero" src="../../{"../" if zh else ""}img/walks/{w["cover"]}.jpg" alt="{H(T("title"))}">
<div class="facts">{facts}</div>
<a class="btn" href="{STORE}?ct=web-walk-{w["id"]}">{"用 App 听讲解" if zh else "Listen in the app"}</a><a class="btn alt" href="{gmaps_route(w)}" rel="noopener">{route}</a>
{how}
{lst}<ol class="stops">{items}</ol>
{tryit(zh, "整条路线的完整讲解，走到哪站播哪站。" if zh else "The full narration for every stop on this walk, played as you arrive.")}
<h2>{"更多步行路线" if zh else "More walks"}</h2><div class="cards">{cards}</div>
{credit_line(w["cover"], zh)}"""
    ld = {"@context": "https://schema.org", "@type": "TouristTrip", "name": T("title"), "description": T("blurb"), "url": SITE + path,
          "image": img, "inLanguage": "zh-Hans" if zh else "en",
          "itinerary": {"@type": "ItemList", "itemListElement": [
              {"@type": "ListItem", "position": s["id"], "item": {"@type": "TouristAttraction", "name": s["nameZh"] if zh else s["name"],
                                                                  "geo": {"@type": "GeoCoordinates", "latitude": s["lat"], "longitude": s["lon"]}}}
              for s in stops]},
          "provider": {"@type": "Organization", "name": "Best Apps Club", "url": "https://gosgapps.com/"}}
    return path, page(path, "zh-Hans" if zh else "en", title, desc, body, alt, img, ld, depth=3 if zh else 2)


def walks_index(zh):
    prefix = "zh/" if zh else ""
    path = f"{prefix}walks/"
    total = sum(len(w["stops"]) for w in walks)
    cards = "".join(
        f'<a class="card" href="{w["id"]}/"><img src="../{"../" if zh else ""}img/walks/{w["cover"]}.jpg" alt="" loading="lazy">'
        f'<div><b>{H(w["titleZh"] if zh else w["title"])}</b><small>{len(w["stops"])} {"站" if zh else "stops"} · {walk_km(w):.1f} km</small>'
        f'<br><small>{H(w["blurbZh"] if zh else w["blurb"])}</small></div></a>' for w in walks)
    if zh:
        title = f"新加坡免费自助步行导览：{len(walks)} 条语音路线"
        desc = f"牛车水、甘榜格南、小印度、市政区、滨海湾夜景、福康宁、中峇鲁、加东：{len(walks)} 条免费语音步行路线，共 {total} 站，走到哪站播哪站。"
        body = (f'<h1>{title}</h1><p class="lead">{desc}</p><p>每条路线从地铁出口出发，1 到 2.5 公里，适合一个上午或傍晚。'
                f'下面每页列出各站和步行路线；完整讲解在免费的 GoSG Guide App 里。</p><div class="cards">{cards}</div>'
                + tryit(True, f"{len(walks)} 条路线的完整讲解，"))
    else:
        title = f"Free self-guided walking tours in Singapore: {len(walks)} audio walks"
        desc = (f"Chinatown, Kampong Glam, Little India, the Civic District, Marina Bay at night, Fort Canning, Tiong Bahru and Katong: "
                f"{len(walks)} free audio walks with {total} stops that play as you arrive.")
        body = (f'<h1>{title}</h1><p class="lead">{desc}</p><p>Each walk starts at an MRT exit and runs 1 to 2.5 km, so it fits a morning '
                f'or an evening. Each page lists the stops and the walking route; the full narration is in the free GoSG Guide app.</p>'
                f'<div class="cards">{cards}</div>' + tryit(False, f"The full narration for all {len(walks)} walks."))
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": title, "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": f'{SITE}{path}{w["id"]}/', "name": w["titleZh"] if zh else w["title"]} for i, w in enumerate(walks)]}
    return path, page(path, "zh-Hans" if zh else "en", title, desc, body, f'{"" if zh else "zh/"}walks/',
                      f'{SITE}img/walks/{walks[0]["cover"]}.jpg', ld, depth=2 if zh else 1)


STATIONS = {}
for name, _exit, lat, lon in data["exits"]:
    STATIONS.setdefault(name, (lat, lon))


def nearest_station(lat, lon):
    name, (slat, slon) = min(STATIONS.items(), key=lambda kv: km((lat, lon), kv[1]))
    return name, km((lat, lon), (slat, slon))


CUISINE_ZH = {"chinese": "中餐", "indian": "印度菜", "japanese": "日料", "western": "西餐", "italian": "意大利菜", "burger": "汉堡",
              "pizza": "披萨", "thai": "泰国菜", "korean": "韩国菜", "vegetarian": "素食", "vegan": "纯素", "cafe": "咖啡",
              "coffee_shop": "咖啡", "asian": "亚洲菜", "salad": "沙拉", "ice_cream": "冰淇淋", "ice cream": "冰淇淋",
              "noodle": "面食", "dessert": "甜品", "malay": "马来菜", "south_indian": "南印度菜", "north_indian": "北印度菜",
              "regional": "地方菜", "mexican": "墨西哥菜", "bubble_tea": "奶茶", "local": "本地菜"}


def vegan_page(zh):
    prefix = "zh/" if zh else ""
    path = f"{prefix}vegan/"
    rows = []
    for name, lat, lon, level, cuisine, hours, addr in data["vegan"]:
        st, d = nearest_station(lat, lon)
        rows.append(dict(name=name, lat=lat, lon=lon, level=level, cuisine=cuisine, hours=hours, addr=addr, st=st, d=d))
    counts = {lv: sum(r["level"] == lv for r in rows) for lv in (2, 1, 0)}
    groups = [(2, "全素餐厅", "All vegan"), (1, "有纯素选择", "Vegan options"), (0, "素食（蛋奶请先问）", "Vegetarian (ask about egg and dairy)")]

    def cuis(c):
        parts = [p.strip().replace("_", " ") for p in c.split(";") if p.strip()]
        return "、".join(CUISINE_ZH.get(p, CUISINE_ZH.get(p.replace(" ", "_"), p)) for p in parts) if zh else ", ".join(parts)

    def li(r):
        near = (f'{r["st"].replace(" MRT", "")} 地铁站 {int(r["d"] * 1000 // 50 * 50 + 50)} 米内' if zh
                else f'{int(r["d"] * 1000 // 50 * 50 + 50)} m from {r["st"]}') if r["d"] < 1.5 else ""
        bits = [b for b in (cuis(r["cuisine"]), near, r["addr"]) if b]
        hours = f'<br><span class="src">{"营业时间（OSM，可能有变）" if zh else "Hours (OSM, may change)"}: {H(r["hours"])}</span>' if r["hours"] else ""
        return (f'<li><b>{H(r["name"])}</b> <a href="{gmaps_place(r["name"], r["lat"], r["lon"])}" rel="noopener">{"地图" if zh else "Map"}</a>'
                f'<br><span class="tag">{H(" · ".join(bits))}</span>{hours}</li>')

    sections = ""
    for lv, tz, te in groups:
        rs = sorted((r for r in rows if r["level"] == lv), key=lambda r: (r["st"], r["name"].lower()))
        sections += f'<h2 id="level-{lv}">{tz if zh else te} ({len(rs)})</h2><ul class="veg">{"".join(li(r) for r in rs)}</ul>'
    by_station = {}
    for r in rows:
        if r["d"] < 1.0:
            by_station[r["st"]] = by_station.get(r["st"], 0) + 1
    top = sorted(by_station.items(), key=lambda kv: -kv[1])[:8]
    top_tbl = "".join(f'<tr><td>{H(s.replace(" MRT", "") + " 地铁站" if zh else s)}</td><td>{n}</td></tr>' for s, n in top)
    total = len(rows)
    if zh:
        title = f"新加坡素食和纯素餐厅地图：{total} 家，按地铁站找"
        desc = f"新加坡 {total} 家素食餐厅和有纯素选择的餐馆：{counts[2]} 家全素、{counts[1]} 家有纯素选择、{counts[0]} 家素食，附最近地铁站和地图链接。"
        intro = (f'<p>数据来自 OpenStreetMap 上标了 diet:vegan 或 diet:vegetarian 的地方（{UPDATED} 更新）。很多华人素食店用蛋或奶，'
                 f'吃纯素的话点餐前先问一句。营业时间是志愿者录入的，出发前最好再确认。</p>'
                 f'<h2>素食店最多的地铁站</h2><table><tr><th>地铁站（1 公里内）</th><th>家数</th></tr>{top_tbl}</table>')
        app = tryit(True, "在地图上看身边的素食店，和厕所、地铁出口、步行路线放在一起。", vegan=True)
    else:
        title = f"Vegan and vegetarian food in Singapore: {total} places by MRT station"
        desc = (f"{total} vegan and vegetarian places in Singapore: {counts[2]} fully vegan, {counts[1]} with vegan options and "
                f"{counts[0]} vegetarian, each with the nearest MRT station and a map link.")
        intro = (f'<p>The list comes from places tagged diet:vegan or diet:vegetarian on OpenStreetMap (updated {UPDATED}). '
                 f'Many Chinese vegetarian stalls use egg or dairy, so if you eat vegan, ask before you order. '
                 f'Opening hours are entered by volunteers, so check before you go.</p>'
                 f'<h2>MRT stations with the most vegetarian food</h2><table><tr><th>Station (within 1 km)</th><th>Places</th></tr>{top_tbl}</table>')
        app = tryit(False, "See the vegan places near you on a map, together with toilets, MRT exits and audio walks.", vegan=True)
    body = (f'<h1>{title}</h1><p class="lead">{desc}</p>{intro}{app}{sections}'
            f'<p class="src">© OpenStreetMap contributors (ODbL). MRT exits: LTA via data.gov.sg (Singapore Open Data Licence). '
            f'{"发现错误？可以直接在 openstreetmap.org 上修改。" if zh else "Spotted a mistake? You can fix it on openstreetmap.org."}</p>')
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": title, "numberOfItems": total, "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "item": {"@type": "Restaurant", "name": r["name"], "servesCuisine": r["cuisine"] or None,
                                                          "address": r["addr"] or None,
                                                          "geo": {"@type": "GeoCoordinates", "latitude": r["lat"], "longitude": r["lon"]}}}
        for i, r in enumerate(x for x in rows if x["level"] >= 1)]}
    return path, page(path, "zh-Hans" if zh else "en", title, desc, body, f'{"" if zh else "zh/"}vegan/', None, ld, depth=2 if zh else 1)


def main():
    copy_covers()
    pages = []
    for zh in (False, True):
        pages.append(walks_index(zh))
        pages += [walk_page(w, i, zh) for i, w in enumerate(walks)]
        pages.append(vegan_page(zh))
    for path, text in pages:
        f = ROOT / "guide" / path / "index.html"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text)
    sm = ROOT / "sitemap.xml"
    s = sm.read_text()
    new = "".join(f'  <url><loc>{SITE}{p}</loc><lastmod>{UPDATED}</lastmod><priority>0.7</priority></url>\n'
                  for p, _ in pages if f"<loc>{SITE}{p}</loc>" not in s)
    if new:
        sm.write_text(s.replace("</urlset>", new + "</urlset>"))
    print("built", len(pages), "pages;", new.count("<url>"), "added to sitemap")


if __name__ == "__main__":
    main()
